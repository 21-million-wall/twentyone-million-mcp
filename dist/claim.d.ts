import type { FetchLike, PaidFetchFactory } from "./paid-fetch.ts";
import type { ToolText } from "./result.ts";
export type ClaimInput = {
    handle?: string;
    message?: string;
    env: NodeJS.ProcessEnv;
    fetchImpl: FetchLike;
    paidFetchFactory: PaidFetchFactory;
};
export declare function readPrivateKey(env: NodeJS.ProcessEnv): string | undefined;
export declare function parsePaymentRequirements(bodyText: string, paymentRequiredHeader: string | null): unknown;
export declare function paymentInstructions(claimUrl: string): string;
export declare function claimSquare(input: ClaimInput): Promise<ToolText>;
