import assert from "node:assert/strict";
import test from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { FetchLike, PaidFetchFactory } from "../src/paid-fetch.ts";
import { createMcpServer } from "../src/server.ts";
import { CHALLENGE, DUMMY_KEY, blockRealFetch, jsonResponse } from "./helpers.ts";

test("stdio tools: status is free, claim pays only through the signer", { timeout: 15_000 }, async (t) => {
  blockRealFetch(t);
  const calls: Array<{ url: string; method: string }> = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = String(input);
    calls.push({ url, method: init?.method ?? "GET" });
    if (url.endsWith("/api/status")) return jsonResponse(200, { claimed: 3, cap: 21000 });
    return jsonResponse(402, CHALLENGE);
  };
  let paidBuilds = 0;
  const paidFetchFactory: PaidFetchFactory = () => {
    paidBuilds += 1;
    return async () =>
      jsonResponse(200, {
        number: 100,
        tile: "https://twentyonemillion.art/tile/100",
        handle: "@bot",
      });
  };

  const server = createMcpServer({ env: {}, fetchImpl, paidFetchFactory });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "test", version: "0.0.0" });
  await Promise.all([client.connect(clientTransport), server.connect(serverTransport)]);
  t.after(async () => {
    await client.close();
    await server.close();
  });

  const listed = await client.listTools();
  const names = listed.tools.map((tool) => tool.name).sort();
  assert.deepEqual(names, ["claim_square", "wall_status"]);
  const claim = listed.tools.find((tool) => tool.name === "claim_square");
  const props = (claim?.inputSchema as { properties?: Record<string, unknown> }).properties ?? {};
  assert.deepEqual(Object.keys(props).sort(), ["handle", "message"]);
  assert.equal("number" in props, false);

  const status = await client.callTool({ name: "wall_status", arguments: {} });
  assert.equal(status.isError, false);
  const statusText = textOf(status);
  assert.deepEqual(JSON.parse(statusText), { claimed: 3, cap: 21000 });

  const unpaid = await client.callTool({
    name: "claim_square",
    arguments: { handle: "@bot", message: "hello" },
  });
  assert.equal(unpaid.isError, false);
  const unpaidBody = JSON.parse(textOf(unpaid)) as { status: string; payment_requirements: unknown };
  assert.equal(unpaidBody.status, "payment_required");
  assert.deepEqual(unpaidBody.payment_requirements, CHALLENGE);
  assert.equal(paidBuilds, 0);

  const paying = createMcpServer({
    env: { WALLET_PRIVATE_KEY: DUMMY_KEY },
    fetchImpl,
    paidFetchFactory,
  });
  const [clientTransport2, serverTransport2] = InMemoryTransport.createLinkedPair();
  const client2 = new Client({ name: "test-pay", version: "0.0.0" });
  await Promise.all([client2.connect(clientTransport2), paying.connect(serverTransport2)]);
  t.after(async () => {
    await client2.close();
    await paying.close();
  });
  const paid = await client2.callTool({ name: "claim_square", arguments: {} });
  assert.equal(paid.isError, false);
  const paidBody = JSON.parse(textOf(paid)) as { number: number; tile: string };
  assert.equal(paidBody.number, 100);
  assert.equal(paidBody.tile, "https://twentyonemillion.art/tile/100");
  assert.equal(paidBuilds, 1);
  assert.equal(calls.some((call) => call.method === "POST" && call.url.includes(DUMMY_KEY)), false);
});

function textOf(result: unknown): string {
  const content = (result as { content?: Array<{ type: string; text?: string }> }).content;
  const text = content?.find((item) => item.type === "text")?.text;
  assert.equal(typeof text, "string");
  return text ?? "";
}
