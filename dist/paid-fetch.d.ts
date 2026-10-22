export declare const BASE_NETWORK = "eip155:8453";
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
export type PaidFetchFactory = (privateKey: string, fetchImpl: FetchLike, rpcUrl: string | undefined) => FetchLike;
type RegisteredClient = {
    register: (network: string, scheme: unknown) => RegisteredClient;
};
export type PaidFetchDeps = {
    wrapFetchWithPayment: (fetchImpl: FetchLike, client: RegisteredClient) => FetchLike;
    createClient: () => RegisteredClient;
    toClientEvmSigner: (account: unknown, publicClient: unknown) => unknown;
    ExactEvmScheme: new (signer: unknown) => unknown;
    privateKeyToAccount: (key: `0x${string}`) => unknown;
    createPublicClient: (args: {
        chain: unknown;
        transport: unknown;
    }) => unknown;
    http: (url?: string) => unknown;
    base: unknown;
};
export declare function createPaidFetchWithDeps(privateKey: string, fetchImpl: FetchLike, rpcUrl: string | undefined, deps: PaidFetchDeps): FetchLike;
export {};
