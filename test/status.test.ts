import assert from "node:assert/strict";
import test from "node:test";
import type { FetchLike } from "../src/paid-fetch.ts";
import { wallStatus } from "../src/status.ts";
import { blockRealFetch, jsonResponse } from "./helpers.ts";

test("wall_status GETs /api/status and returns the body unchanged", async (t) => {
  blockRealFetch(t);
  const live = { edition: "genesis", claimed: 12, remaining: 20988, lanes: { random: { price_usdc: 1 } } };
  const calls: Array<{ url: string; method: string }> = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({ url: String(input), method: init?.method ?? "" });
    return jsonResponse(200, live);
  };
  const result = await wallStatus({ WALL_URL: "https://twentyonemillion.art" }, fetchImpl);
  assert.equal(result.isError, false);
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.method, "GET");
  assert.equal(calls[0]?.url, "https://twentyonemillion.art/api/status");
  assert.deepEqual(JSON.parse(result.text), live);
});

test("wall_status reports a non-200 without inventing counts", async () => {
  const result = await wallStatus({}, async () => jsonResponse(503, { error: "down" }));
  assert.equal(result.isError, true);
  const body = JSON.parse(result.text) as { status: string; http_status: number };
  assert.equal(body.status, "error");
  assert.equal(body.http_status, 503);
  assert.equal("claimed" in body, false);
});
