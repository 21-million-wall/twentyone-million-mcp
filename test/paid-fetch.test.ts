import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { BASE_NETWORK, createPaidFetchWithDeps, type FetchLike, type PaidFetchDeps } from "../src/paid-fetch.ts";
import { DUMMY_KEY } from "./helpers.ts";

test("paid fetch registers an exact Base signer with @x402/fetch", () => {
  const account = { address: "0xabc" };
  const publicClient = { readContract: true };
  const signer = { account, publicClient };
  const scheme = { scheme: "exact", signer };
  const wrapped: FetchLike = async () => new Response("paid");
  const seen: {
    key?: string;
    network?: string;
    scheme?: unknown;
    fetch?: FetchLike;
    client?: unknown;
    rpc?: string;
    httpCalls: Array<string | undefined>;
  } = { httpCalls: [] };

  const baseFetch: FetchLike = async () => new Response("base");
  const deps: PaidFetchDeps = {
    privateKeyToAccount: (key) => {
      seen.key = key;
      return account;
    },
    http: (url) => {
      seen.httpCalls.push(url);
      return { url };
    },
    createPublicClient: (args) => {
      assert.equal(args.chain, "base-chain");
      return publicClient;
    },
    toClientEvmSigner: (gotAccount, gotPublic) => {
      assert.equal(gotAccount, account);
      assert.equal(gotPublic, publicClient);
      return signer;
    },
    ExactEvmScheme: class {
      signer: unknown;
      constructor(got: unknown) {
        this.signer = got;
        assert.equal(got, signer);
        return scheme;
      }
    } as unknown as PaidFetchDeps["ExactEvmScheme"],
    createClient: () => ({
      register: (network, gotScheme) => {
        seen.network = network;
        seen.scheme = gotScheme;
        return { register: () => { throw new Error("second register"); } };
      },
    }),
    wrapFetchWithPayment: (fetchImpl, client) => {
      seen.fetch = fetchImpl;
      seen.client = client;
      return wrapped;
    },
    base: "base-chain",
  };

  const paid = createPaidFetchWithDeps(DUMMY_KEY, baseFetch, "https://rpc.example", deps);
  assert.equal(paid, wrapped);
  assert.equal(seen.key, DUMMY_KEY);
  assert.equal(seen.network, BASE_NETWORK);
  assert.equal(seen.network, "eip155:8453");
  assert.equal(seen.scheme, scheme);
  assert.equal(seen.fetch, baseFetch);
  assert.deepEqual(seen.httpCalls, ["https://rpc.example"]);
});

test("live wiring imports @x402/fetch and does not embed a key", () => {
  const path = fileURLToPath(new URL("../src/paid-fetch-live.ts", import.meta.url));
  const source = readFileSync(path, "utf8");
  assert.match(source, /from "@x402\/fetch"/);
  assert.match(source, /wrapFetchWithPayment/);
  assert.match(source, /from "@x402\/evm"/);
  assert.match(source, /ExactEvmScheme/);
  assert.match(source, /toClientEvmSigner/);
  assert.match(source, /privateKeyToAccount/);
  assert.doesNotMatch(source, /0x[0-9a-fA-F]{64}/);
});
