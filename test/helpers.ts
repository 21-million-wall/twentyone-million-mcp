export const DUMMY_KEY = `0x${"11".repeat(32)}`;

export const CHALLENGE = {
  x402Version: 2,
  error: "Payment required",
  resource: {
    url: "https://twentyonemillion.art/api/x402/claim",
    description: "Claim one permanent square. $1 USDC on Base.",
    mimeType: "application/json",
  },
  accepts: [
    {
      scheme: "exact",
      network: "eip155:8453",
      amount: "1000000",
      asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
      payTo: "0xF47E84caF47bB85E16c08d6140435882815502eE",
      maxTimeoutSeconds: 300,
      extra: { name: "USD Coin", version: "2" },
      custom_marker: true,
    },
  ],
};

export function jsonResponse(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

export function blockRealFetch(t: { after: (fn: () => void) => void }): void {
  const original = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error("unexpected real fetch");
  };
  t.after(() => {
    globalThis.fetch = original;
  });
}
