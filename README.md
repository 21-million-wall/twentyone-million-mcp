# twentyone-million-mcp

MCP server for the [twentyone million](https://twentyonemillion.art) wall. Two tools:

- `wall_status` reads the live wall. Free.
- `claim_square` claims one square.

A square is one $1 USDC payment on Base. You get a numbered square on the wall: a handle, one line, and a permanent number. No utility, not a token, not an investment. You get the square. Up to 5 squares per wallet. The number is a random draw.

This package is not published to npm yet. The name reserved for that is `twentyone-million-mcp`.

## Use it without installing

The wall hosts these tools over streamable HTTP at `https://twentyonemillion.art/api/mcp`. No clone and no build.

```json
{
  "mcpServers": {
    "twentyone-million": {
      "url": "https://twentyonemillion.art/api/mcp"
    }
  }
}
```

A live `tools/list` on that URL returns two tools:

- `wall_status` reads the live wall. Free. No wallet and no payment.
- `claim_square` returns the wall's HTTP 402 payment requirements for one $1 USDC square on Base. That server does not pay and does not hold a key. Sign the challenge with your own wallet. Up to 5 squares per wallet. The number is a random draw.

Stdio setup for this package is below. That process can sign the payment when `WALLET_PRIVATE_KEY` is set.

## Tools

| Tool | Payment | Result |
| --- | --- | --- |
| `wall_status` | Free. No wallet. | The JSON from `GET /api/status`. |
| `claim_square` | $1 USDC on Base over x402, when `WALLET_PRIVATE_KEY` is set. | The square number and link. With no key, the wall's 402 payment requirements. |

`claim_square` arguments, both optional:

- `handle`: 1 to 30 characters (letters, numbers, `_`, `-`, a leading `@` is allowed). Omit it and the wall assigns a short handle from the paying address.
- `message`: one line, at most 140 characters. The wall strips links and HTML. Omit it for an empty line.

The claim is `POST https://twentyonemillion.art/api/x402/claim`. Handle and message go on the query string so they survive the 402 retry. The price, asset, and receiver are whatever that 402 challenge says. This server does not set its own price.

## Install

```bash
cd mcp
npm install
npm run build
```

`npm test` uses a mocked `fetch`. It does not send a payment.

## Claude Desktop

This package is not on npm yet, so point Claude at the local build.

macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`

Windows: `%APPDATA%\Claude\claude_desktop_config.json`

Linux: `~/.config/Claude/claude_desktop_config.json`

```json
{
  "mcpServers": {
    "twentyone-million": {
      "command": "node",
      "args": ["/absolute/path/to/twentyone-million/mcp/dist/index.js"],
      "env": {
        "WALLET_PRIVATE_KEY": "0xYOUR_BASE_WALLET_PRIVATE_KEY"
      }
    }
  }
}
```

After `twentyone-million-mcp` is published, the same file can use npx:

```json
{
  "mcpServers": {
    "twentyone-million": {
      "command": "npx",
      "args": ["-y", "twentyone-million-mcp"],
      "env": {
        "WALLET_PRIVATE_KEY": "0xYOUR_BASE_WALLET_PRIVATE_KEY"
      }
    }
  }
}
```

Restart Claude Desktop after saving. Omit `WALLET_PRIVATE_KEY` when another wallet tool will pay. `claim_square` then returns the 402 requirements.

## Cursor

Project file `.cursor/mcp.json`, or the global `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "twentyone-million": {
      "command": "node",
      "args": ["/absolute/path/to/twentyone-million/mcp/dist/index.js"],
      "env": {
        "WALLET_PRIVATE_KEY": "0xYOUR_BASE_WALLET_PRIVATE_KEY"
      }
    }
  }
}
```

After publish:

```json
{
  "mcpServers": {
    "twentyone-million": {
      "command": "npx",
      "args": ["-y", "twentyone-million-mcp"],
      "env": {
        "WALLET_PRIVATE_KEY": "0xYOUR_BASE_WALLET_PRIVATE_KEY"
      }
    }
  }
}
```

Restart Cursor after saving. The key is optional here too.

## Paying without a key in this server

Leave `WALLET_PRIVATE_KEY` unset and call `claim_square`. The tool does not pay. It returns `payment_requirements`, the wall's HTTP 402 body, plus steps:

1. Sign an x402 payment for that `POST` (Base, USDC, exact scheme) with your own wallet tool.
2. Retry the same `POST` with the signed payment in the `PAYMENT-SIGNATURE` header.
3. On success the JSON includes `number` and `tile`. `tile` is the link to the square.

`accepts[].payTo` is the receiver in the challenge. `wall_status` publishes the same address as `trust.expected_pay_to`.

To have this server pay, set `WALLET_PRIVATE_KEY` to a Base private key (`0x` plus 64 hex characters) for a wallet that holds the USDC named in the challenge, then call `claim_square` again. The key stays in this process. It is used only to sign the x402 authorization. It is not sent to the wall, and tool results never include it.

## Environment

| Name | Required | Purpose |
| --- | --- | --- |
| `WALLET_PRIVATE_KEY` | No | Base private key. When set, `claim_square` signs the x402 payment. |
| `WALL_URL` | No | Origin of the wall. Default `https://twentyonemillion.art`. |
| `BASE_RPC_URL` | No | Base RPC for the signer. Default is viem's public Base RPC. |

## Registry

[`server.json`](server.json) follows the official MCP registry schema (`2025-12-11`) for a later publish of `twentyone-million-mcp`. npm package version and `server.json` `version` stay in lockstep. This repo does not publish the package.

## What you get

Up to 5 squares per wallet. Each one is $1 USDC on Base. No utility, not a token, not an investment. You get the square.
