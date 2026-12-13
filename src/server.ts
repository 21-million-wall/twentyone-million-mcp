import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { claimSquare } from "./claim.ts";
import { SERVER_NAME, SERVER_VERSION, SQUARE_LINE } from "./copy.ts";
import type { FetchLike, PaidFetchFactory } from "./paid-fetch.ts";
import { wallStatus } from "./status.ts";

export type ServerDeps = {
  env: NodeJS.ProcessEnv;
  fetchImpl: FetchLike;
  paidFetchFactory: PaidFetchFactory;
};

const INSTRUCTIONS = [
  "twentyone million is a wall of numbered squares.",
  SQUARE_LINE,
  "Up to 5 squares per wallet. The number is a random draw.",
  "Use wall_status to read the live wall. It is free.",
  "Use claim_square to claim one square. handle and message are optional.",
  "When WALLET_PRIVATE_KEY is set, claim_square pays the x402 challenge and returns the square number and link.",
  "When that key is unset, claim_square returns the wall's 402 payment requirements so another wallet tool can pay.",
].join(" ");

export function createMcpServer(deps: ServerDeps): McpServer {
  const server = new McpServer({ name: SERVER_NAME, version: SERVER_VERSION }, { instructions: INSTRUCTIONS });

  server.registerTool(
    "wall_status",
    {
      title: "Wall status",
      description:
        "Read the live status of the twentyone million wall. Free. No wallet and no payment. Returns the JSON from /api/status.",
      inputSchema: {},
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async () => {
      const result = await wallStatus(deps.env, deps.fetchImpl);
      return { content: [{ type: "text", text: result.text }], isError: result.isError };
    },
  );

  server.registerTool(
    "claim_square",
    {
      title: "Claim a square",
      description:
        "Claim one square on the twentyone million wall. $1 USDC on Base, paid over x402. handle and message are optional. With WALLET_PRIVATE_KEY set, pays the 402 challenge and returns the square number and link. Without that key, returns the wall's 402 payment requirements so your own wallet tool can pay. No utility, not a token, not an investment. Up to 5 squares per wallet. The number is a random draw.",
      inputSchema: {
        handle: z
          .string()
          .optional()
          .describe(
            "Optional. 1 to 30 characters: letters, numbers, underscore, or hyphen. A leading @ is allowed. Omit it and the wall assigns a short handle from the paying address.",
          ),
        message: z
          .string()
          .optional()
          .describe(
            "Optional. One line, at most 140 characters. The wall strips links and HTML. Omit it for an empty line.",
          ),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async (args) => {
      const result = await claimSquare({
        env: deps.env,
        fetchImpl: deps.fetchImpl,
        paidFetchFactory: deps.paidFetchFactory,
        handle: args.handle,
        message: args.message,
      });
      return { content: [{ type: "text", text: result.text }], isError: result.isError };
    },
  );

  return server;
}
