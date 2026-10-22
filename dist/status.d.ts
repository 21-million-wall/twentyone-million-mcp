import type { FetchLike } from "./paid-fetch.ts";
import { type ToolText } from "./result.ts";
export declare function wallStatus(env: NodeJS.ProcessEnv, fetchImpl: FetchLike): Promise<ToolText>;
