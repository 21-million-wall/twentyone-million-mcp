export declare function resolveOrigin(env: NodeJS.ProcessEnv): {
    ok: true;
    origin: string;
} | {
    ok: false;
    error: string;
};
export declare function buildClaimUrl(origin: string, input: {
    handle?: string;
    message?: string;
}): string;
