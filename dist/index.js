#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createPaidFetch } from "./paid-fetch-live.js";
import { createMcpServer } from "./server.js";
const server = createMcpServer({
    env: process.env,
    fetchImpl: globalThis.fetch,
    paidFetchFactory: createPaidFetch,
});
await server.connect(new StdioServerTransport());
console.error("twentyone-million MCP server ready");
//# sourceMappingURL=index.js.map