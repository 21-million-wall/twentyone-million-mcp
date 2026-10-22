#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createPaidFetch } from "./paid-fetch-live.ts";
import { createMcpServer } from "./server.ts";

const server = createMcpServer({
  env: process.env,
  fetchImpl: globalThis.fetch,
  paidFetchFactory: createPaidFetch,
});

await server.connect(new StdioServerTransport());
console.error("twentyone-million MCP server ready");
