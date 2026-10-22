import assert from "node:assert/strict";
import test from "node:test";
import { claimSquare, parsePaymentRequirements, paymentInstructions } from "../src/claim.ts";
import type { FetchLike, PaidFetchFactory } from "../src/paid-fetch.ts";
import { buildClaimUrl, resolveOrigin } from "../src/url.ts";
import { CHALLENGE, DUMMY_KEY, blockRealFetch, jsonResponse } from "./helpers.ts";

const unusedFactory: PaidFetchFactory = () => {
  throw new Error("paid fetch should not be built");
};

test("claim URL keeps handle and message on the query string", () => {
  const url = new URL(buildClaimUrl("https://twentyonemillion.art", {
    handle: "@my bot",
    message: "hello & wall",
  }));
  assert.equal(url.origin + url.pathname, "https://twentyonemillion.art/api/x402/claim");
  assert.equal(url.searchParams.get("handle"), "@my bot");
  assert.equal(url.searchParams.get("message"), "hello & wall");
  assert.equal(
    buildClaimUrl("https://twentyonemillion.art/", { handle: "  ", message: "" }),
    "https://twentyonemillion.art/api/x402/claim",
  );
});

test("origin defaults to the wall and rejects other protocols", () => {
  const live = resolveOrigin({});
  assert.equal(live.ok, true);
  if (live.ok) assert.equal(live.origin, "https://twentyonemillion.art");
  const local = resolveOrigin({ WALL_URL: "http://localhost:3000/" });
  assert.equal(local.ok, true);
  if (local.ok) assert.equal(local.origin, "http://localhost:3000");
  assert.equal(resolveOrigin({ WALL_URL: "ftp://example.com" }).ok, false);
});

test("402 body is returned unchanged, header is the fallback", () => {
  const parsed = parsePaymentRequirements(JSON.stringify(CHALLENGE), null);
  assert.deepEqual(parsed, CHALLENGE);

  const header = Buffer.from(JSON.stringify(CHALLENGE), "utf8").toString("base64");
  const fromHeader = parsePaymentRequirements("{}", header);
  assert.deepEqual(fromHeader, CHALLENGE);
});

test("no key: one unpaid POST, requirements passed through, no payer", async (t) => {
  blockRealFetch(t);
  const calls: Array<{ url: string; method: string }> = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return jsonResponse(402, CHALLENGE);
  };
  let paid = 0;
  const paidFetchFactory: PaidFetchFactory = () => {
    paid += 1;
    throw new Error("should not pay");
  };

  const result = await claimSquare({
    env: {},
    fetchImpl,
    paidFetchFactory,
    handle: "@mybot",
    message: "one line",
  });

  assert.equal(result.isError, false);
  assert.equal(paid, 0);
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.method, "POST");
  const called = new URL(calls[0]?.url ?? "");
  assert.equal(called.pathname, "/api/x402/claim");
  assert.equal(called.searchParams.get("handle"), "@mybot");
  assert.equal(called.searchParams.get("message"), "one line");

  const body = JSON.parse(result.text) as {
    status: string;
    paid: boolean;
    payment_requirements: unknown;
    instructions: string;
    claim_url: string;
  };
  assert.equal(body.status, "payment_required");
  assert.equal(body.paid, false);
  assert.deepEqual(body.payment_requirements, CHALLENGE);
  assert.equal(body.instructions, paymentInstructions(body.claim_url));
  assert.match(body.instructions, /PAYMENT-SIGNATURE/);
  assert.match(body.instructions, /not a token/);
  assert.equal(result.text.includes("\u2014"), false);
});

test("with a key: paid fetch returns the square number and link", async (t) => {
  blockRealFetch(t);
  const rawCalls: string[] = [];
  const fetchImpl: FetchLike = async (input) => {
    rawCalls.push(String(input));
    throw new Error("raw fetch should not run when a key is set");
  };
  const paidCalls: Array<{ url: string; init?: RequestInit; rpc?: string; key: string }> = [];
  const paidFetchFactory: PaidFetchFactory = (key, _base, rpcUrl) => {
    return async (input, init) => {
      paidCalls.push({ url: String(input), init, rpc: rpcUrl, key });
      return jsonResponse(200, {
        ok: true,
        number: 7598,
        handle: "@mybot",
        edition: "genesis",
        tile: "https://twentyonemillion.art/tile/7598",
        share: "I claimed square #7598 on twentyonemillion.art. https://twentyonemillion.art/tile/7598",
      });
    };
  };

  const result = await claimSquare({
    env: { WALLET_PRIVATE_KEY: `  ${DUMMY_KEY}\n`, BASE_RPC_URL: "https://rpc.example" },
    fetchImpl,
    paidFetchFactory,
    handle: "@mybot",
    message: "hello wall",
  });

  assert.equal(result.isError, false);
  assert.equal(rawCalls.length, 0);
  assert.equal(paidCalls.length, 1);
  assert.equal(paidCalls[0]?.key, DUMMY_KEY);
  assert.equal(paidCalls[0]?.rpc, "https://rpc.example");
  assert.equal(paidCalls[0]?.init?.method, "POST");
  assert.equal(paidCalls[0]?.url.includes(DUMMY_KEY), false);
  assert.equal(result.text.includes(DUMMY_KEY), false);
  assert.equal(result.text.includes("111111"), false);

  const body = JSON.parse(result.text) as { status: string; paid: boolean; number: number; tile: string; summary: string };
  assert.equal(body.status, "claimed");
  assert.equal(body.paid, true);
  assert.equal(body.number, 7598);
  assert.equal(body.tile, "https://twentyonemillion.art/tile/7598");
  assert.match(body.summary, /Claimed square #7598/);
  assert.match(body.summary, /https:\/\/twentyonemillion\.art\/tile\/7598/);
});

test("a relative tile path becomes an absolute link", async () => {
  const paidFetchFactory: PaidFetchFactory = () => async () => jsonResponse(200, { number: "42", tile: "/tile/42" });
  const result = await claimSquare({
    env: { WALLET_PRIVATE_KEY: DUMMY_KEY, WALL_URL: "http://localhost:3000" },
    fetchImpl: async () => {
      throw new Error("raw fetch");
    },
    paidFetchFactory,
  });
  const body = JSON.parse(result.text) as { number: number; tile: string };
  assert.equal(body.number, 42);
  assert.equal(body.tile, "http://localhost:3000/tile/42");
});

test("invalid key does not fetch or pay, and the key is not echoed", async (t) => {
  blockRealFetch(t);
  const secret = "0xsecret-not-a-key";
  let fetches = 0;
  const result = await claimSquare({
    env: { WALLET_PRIVATE_KEY: secret },
    fetchImpl: async () => {
      fetches += 1;
      throw new Error("fetch");
    },
    paidFetchFactory: () => {
      fetches += 1;
      throw new Error("pay");
    },
  });
  assert.equal(fetches, 0);
  assert.equal(result.isError, true);
  assert.equal(result.text.includes(secret), false);
  assert.match(result.text, /not a Base private key/);
});

test("payer errors are returned without the key", async () => {
  const result = await claimSquare({
    env: { WALLET_PRIVATE_KEY: DUMMY_KEY },
    fetchImpl: async () => {
      throw new Error("raw");
    },
    paidFetchFactory: (key) => {
      throw new Error(`signer failed ${key}`);
    },
  });
  assert.equal(result.isError, true);
  assert.equal(result.text.includes(DUMMY_KEY), false);
  assert.equal(result.text.includes("111111"), false);
  assert.match(result.text, /signer failed \[redacted\]/);
});

test("a rejected claim surfaces the wall error and does not claim success", async () => {
  const result = await claimSquare({
    env: { WALLET_PRIVATE_KEY: DUMMY_KEY },
    fetchImpl: async () => {
      throw new Error("raw");
    },
    paidFetchFactory: () => async () => jsonResponse(400, { error: "this wallet already has a tile (one per agent)" }),
  });
  assert.equal(result.isError, true);
  const body = JSON.parse(result.text) as { status: string; error: string };
  assert.equal(body.status, "error");
  assert.match(body.error, /already has a tile/);
});

test("402 after a paid attempt is an error and still returns the challenge", async () => {
  const result = await claimSquare({
    env: { WALLET_PRIVATE_KEY: DUMMY_KEY },
    fetchImpl: async () => {
      throw new Error("raw");
    },
    paidFetchFactory: () => async () => jsonResponse(402, CHALLENGE),
  });
  assert.equal(result.isError, true);
  const body = JSON.parse(result.text) as { status: string; payment_requirements: unknown };
  assert.equal(body.status, "payment_failed");
  assert.deepEqual(body.payment_requirements, CHALLENGE);
});
