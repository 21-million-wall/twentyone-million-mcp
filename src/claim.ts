import { SQUARE_LINE, USER_AGENT } from "./copy.ts";
import type { FetchLike, PaidFetchFactory } from "./paid-fetch.ts";
import type { ToolText } from "./result.ts";
import { buildClaimUrl, resolveOrigin } from "./url.ts";

const KEY_RE = /^0x[0-9a-fA-F]{64}$/;

export type ClaimInput = {
  handle?: string;
  message?: string;
  env: NodeJS.ProcessEnv;
  fetchImpl: FetchLike;
  paidFetchFactory: PaidFetchFactory;
};

type JsonRecord = Record<string, unknown>;

export function readPrivateKey(env: NodeJS.ProcessEnv): string | undefined {
  const raw = env.WALLET_PRIVATE_KEY;
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  return trimmed.length === 0 ? undefined : trimmed;
}

function parseJson(text: string): unknown | undefined {
  if (text.trim().length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function asRecord(value: unknown): JsonRecord | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  return value as JsonRecord;
}

function isEnvelope(value: unknown): boolean {
  const rec = asRecord(value);
  if (!rec) return false;
  return "accepts" in rec || "x402Version" in rec;
}

// Prefer the JSON body. Fall back to the base64 PAYMENT-REQUIRED header, which
// is the same envelope. Return the object unchanged.
export function parsePaymentRequirements(bodyText: string, paymentRequiredHeader: string | null): unknown {
  const body = parseJson(bodyText);
  if (isEnvelope(body)) return body;
  if (paymentRequiredHeader) {
    try {
      const decoded = Buffer.from(paymentRequiredHeader, "base64").toString("utf8");
      const headerJson = parseJson(decoded);
      if (headerJson !== undefined) return headerJson;
    } catch {
      // header was not base64
    }
  }
  if (body !== undefined) return body;
  return { raw: bodyText };
}

export function paymentInstructions(claimUrl: string): string {
  return [
    "This server did not pay. WALLET_PRIVATE_KEY is not set.",
    SQUARE_LINE,
    "payment_requirements is the wall's HTTP 402 challenge, unchanged.",
    "To pay with your own wallet tool:",
    `1. Sign an x402 payment for POST ${claimUrl} using payment_requirements (Base, USDC, exact scheme).`,
    "2. Retry that same POST with the signed payment in the PAYMENT-SIGNATURE header.",
    "3. On success the JSON includes number and tile. tile is the link to the square.",
    "You can compare each accepts payTo with trust.expected_pay_to from wall_status before paying.",
    "To have this server pay on the next call, set WALLET_PRIVATE_KEY to a Base private key (0x plus 64 hex characters) for a wallet that holds the USDC named in the challenge, then call claim_square again. The key stays in this process and is used only to sign the x402 authorization. It is not sent to the wall.",
  ].join("\n");
}

function redact(text: string, secret: string | undefined): string {
  if (!secret) return text;
  let out = text.split(secret).join("[redacted]");
  const bare = secret.startsWith("0x") || secret.startsWith("0X") ? secret.slice(2) : secret;
  if (bare.length >= 8) out = out.split(bare).join("[redacted]");
  return out;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

function postInit(): RequestInit {
  return {
    method: "POST",
    headers: {
      accept: "application/json",
      "cache-control": "no-cache",
      "user-agent": USER_AGENT,
    },
  };
}

function squareFromWall(body: unknown, origin: string): { number: number; tile: string } | undefined {
  const rec = asRecord(body);
  if (!rec) return undefined;
  const raw = rec.number;
  const number = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : Number.NaN;
  if (!Number.isInteger(number)) return undefined;
  let tile = typeof rec.tile === "string" ? rec.tile : "";
  if (!tile) tile = new URL(`/tile/${number}`, origin).toString();
  else if (tile.startsWith("/")) tile = new URL(tile, origin).toString();
  return { number, tile };
}

function wallMessage(body: unknown, status: number): string {
  const rec = asRecord(body);
  const err = rec?.error;
  if (typeof err === "string" && err.trim()) return `The wall returned HTTP ${status}: ${err}`;
  return `The wall returned HTTP ${status}.`;
}

function pack(body: JsonRecord, isError: boolean, secret?: string): ToolText {
  return { text: redact(JSON.stringify(body, null, 2), secret), isError };
}

export async function claimSquare(input: ClaimInput): Promise<ToolText> {
  const key = readPrivateKey(input.env);
  try {
    return await runClaim(input, key);
  } catch (error) {
    const message = redact(errorMessage(error), key);
    return pack({ summary: message, status: "error", paid: false, error: message }, true, key);
  }
}

async function runClaim(input: ClaimInput, key: string | undefined): Promise<ToolText> {
  const originResult = resolveOrigin(input.env);
  if (!originResult.ok) {
    return pack(
      { summary: originResult.error, status: "error", paid: false, error: originResult.error },
      true,
      key,
    );
  }
  const claimUrl = buildClaimUrl(originResult.origin, {
    handle: input.handle,
    message: input.message,
  });

  if (key && !KEY_RE.test(key)) {
    const message =
      "WALLET_PRIVATE_KEY is set but it is not a Base private key (0x plus 64 hex characters). This server did not pay. Fix the key, or unset it to receive the 402 payment requirements for your own wallet tool.";
    return pack(
      { summary: message, status: "error", paid: false, error: message, claim_url: claimUrl },
      true,
      key,
    );
  }

  const rpcRaw = input.env.BASE_RPC_URL;
  const rpcUrl = typeof rpcRaw === "string" && rpcRaw.trim() ? rpcRaw.trim() : undefined;
  // Query parameters stay on the URL across the x402 client's 402 retry.
  const fetchImpl = key ? input.paidFetchFactory(key, input.fetchImpl, rpcUrl) : input.fetchImpl;
  const response = await fetchImpl(claimUrl, postInit());
  const bodyText = await response.text();
  const header = response.headers.get("payment-required");
  const json = parseJson(bodyText);

  if (response.status === 402) {
    const requirements = parsePaymentRequirements(bodyText, header);
    if (!key) {
      const summary = paymentInstructions(claimUrl);
      return pack(
        {
          summary,
          status: "payment_required",
          paid: false,
          claim_url: claimUrl,
          http_status: 402,
          instructions: summary,
          payment_requirements: requirements,
        },
        false,
        key,
      );
    }
    const summary =
      "The paid request still received HTTP 402. The payment was not accepted. payment_requirements is the challenge the wall returned.";
    return pack(
      {
        summary,
        status: "payment_failed",
        paid: false,
        claim_url: claimUrl,
        http_status: 402,
        error: summary,
        payment_requirements: requirements,
      },
      true,
      key,
    );
  }

  if (response.ok) {
    const square = squareFromWall(json, originResult.origin);
    if (!square) {
      const message = "The wall returned success but no square number.";
      return pack(
        {
          summary: message,
          status: "error",
          paid: Boolean(key),
          claim_url: claimUrl,
          http_status: response.status,
          error: message,
          wall: json ?? bodyText,
        },
        true,
        key,
      );
    }
    const wall = asRecord(json) ?? {};
    const share = typeof wall.share === "string" ? wall.share : null;
    const handle = typeof wall.handle === "string" ? wall.handle : null;
    const lines = [`Claimed square #${square.number}.`, square.tile, "", SQUARE_LINE];
    if (share) lines.push("", share);
    return pack(
      {
        summary: lines.join("\n"),
        status: "claimed",
        paid: Boolean(key),
        number: square.number,
        tile: square.tile,
        handle,
        share,
        claim_url: claimUrl,
        http_status: response.status,
        wall: json,
      },
      false,
      key,
    );
  }

  const message = wallMessage(json, response.status);
  return pack(
    {
      summary: message,
      status: "error",
      paid: false,
      claim_url: claimUrl,
      http_status: response.status,
      error: message,
      wall: json ?? bodyText,
    },
    true,
    key,
  );
}
