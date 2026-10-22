// Live signer. Same client wiring as the copy-paste in /skill.md:
// wrapFetchWithPayment, Base (eip155:8453), ExactEvmScheme, toClientEvmSigner.
// The private key is only used to build that signer. It is not sent to the wall.
import { x402Client, wrapFetchWithPayment } from "@x402/fetch";
import { ExactEvmScheme, toClientEvmSigner } from "@x402/evm";
import { createPublicClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { base } from "viem/chains";
import { createPaidFetchWithDeps, type PaidFetchDeps, type PaidFetchFactory } from "./paid-fetch.ts";

export const createPaidFetch: PaidFetchFactory = (privateKey, fetchImpl, rpcUrl) =>
  createPaidFetchWithDeps(privateKey, fetchImpl, rpcUrl, {
    wrapFetchWithPayment: (baseFetch, client) =>
      wrapFetchWithPayment(baseFetch as typeof globalThis.fetch, client as x402Client),
    createClient: () => new x402Client(),
    toClientEvmSigner,
    ExactEvmScheme,
    privateKeyToAccount,
    createPublicClient,
    http,
    base,
  } as PaidFetchDeps);
