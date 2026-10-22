import { CLAIM_PATH, DEFAULT_ORIGIN } from "./copy.js";
export function resolveOrigin(env) {
    const raw = typeof env.WALL_URL === "string" ? env.WALL_URL.trim() : "";
    const candidate = raw.length === 0 ? DEFAULT_ORIGIN : raw;
    let url;
    try {
        url = new URL(candidate);
    }
    catch {
        return { ok: false, error: `WALL_URL is not a valid URL: ${candidate}` };
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
        return { ok: false, error: "WALL_URL must use http or https." };
    }
    return { ok: true, origin: url.origin };
}
export function buildClaimUrl(origin, input) {
    const url = new URL(CLAIM_PATH, origin);
    const handle = input.handle?.trim();
    const message = input.message?.trim();
    if (handle)
        url.searchParams.set("handle", handle);
    if (message)
        url.searchParams.set("message", message);
    return url.toString();
}
//# sourceMappingURL=url.js.map