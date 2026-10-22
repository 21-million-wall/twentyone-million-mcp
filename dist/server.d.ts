import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { FetchLike, PaidFetchFactory } from "./paid-fetch.ts";
export type ServerDeps = {
    env: NodeJS.ProcessEnv;
    fetchImpl: FetchLike;
    paidFetchFactory: PaidFetchFactory;
};
export declare function createMcpServer(deps: ServerDeps): McpServer;
