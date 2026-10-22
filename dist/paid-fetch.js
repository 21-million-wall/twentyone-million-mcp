// Builds the @x402/fetch wrapper. Callers inject the library pieces so tests can
// prove the wiring (Base, exact scheme, signer) without signing or paying.
export const BASE_NETWORK = "eip155:8453";
export function createPaidFetchWithDeps(privateKey, fetchImpl, rpcUrl, deps) {
    const account = deps.privateKeyToAccount(privateKey);
    const publicClient = deps.createPublicClient({
        chain: deps.base,
        transport: rpcUrl ? deps.http(rpcUrl) : deps.http(),
    });
    const signer = deps.toClientEvmSigner(account, publicClient);
    const scheme = new deps.ExactEvmScheme(signer);
    const client = deps.createClient().register(BASE_NETWORK, scheme);
    return deps.wrapFetchWithPayment(fetchImpl, client);
}
//# sourceMappingURL=paid-fetch.js.map