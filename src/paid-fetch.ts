// Builds the @x402/fetch wrapper. Callers inject the library pieces so tests can
// prove the wiring (Base, exact scheme, signer) without signing or paying.

export const BASE_NETWORK = "eip155:8453";

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export type PaidFetchFactory = (
  privateKey: string,
  fetchImpl: FetchLike,
  rpcUrl: string | undefined,
) => FetchLike;

type RegisteredClient = {
  register: (network: string, scheme: unknown) => RegisteredClient;
};

export type PaidFetchDeps = {
  wrapFetchWithPayment: (fetchImpl: FetchLike, client: RegisteredClient) => FetchLike;
  createClient: () => RegisteredClient;
  toClientEvmSigner: (account: unknown, publicClient: unknown) => unknown;
  ExactEvmScheme: new (signer: unknown) => unknown;
  privateKeyToAccount: (key: `0x${string}`) => unknown;
  createPublicClient: (args: { chain: unknown; transport: unknown }) => unknown;
  http: (url?: string) => unknown;
  base: unknown;
};

export function createPaidFetchWithDeps(
  privateKey: string,
  fetchImpl: FetchLike,
  rpcUrl: string | undefined,
  deps: PaidFetchDeps,
): FetchLike {
  const account = deps.privateKeyToAccount(privateKey as `0x${string}`);
  const publicClient = deps.createPublicClient({
    chain: deps.base,
    transport: rpcUrl ? deps.http(rpcUrl) : deps.http(),
  });
  const signer = deps.toClientEvmSigner(account, publicClient);
  const scheme = new deps.ExactEvmScheme(signer);
  const client = deps.createClient().register(BASE_NETWORK, scheme);
  return deps.wrapFetchWithPayment(fetchImpl, client);
}
