import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { NPM_NAME, SERVER_VERSION } from "../src/copy.ts";

const root = fileURLToPath(new URL("..", import.meta.url));

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === "dist") continue;
    const path = join(dir, name);
    const stat = statSync(path);
    if (stat.isDirectory()) out.push(...walk(path));
    else if (/\.(ts|md|json)$/.test(name) && name !== "package-lock.json") out.push(path);
  }
  return out;
}

test("copy has no em dashes", () => {
  const files = walk(root);
  assert.ok(files.length > 5);
  for (const path of files) {
    const text = readFileSync(path, "utf8");
    assert.equal(text.includes("\u2014"), false, path);
  }
});

test("versions match and server.json is a registry manifest", () => {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
    name: string;
    version: string;
    private?: boolean;
  };
  const manifest = JSON.parse(readFileSync(join(root, "server.json"), "utf8")) as {
    name: string;
    description: string;
    version: string;
    packages: Array<{
      registryType: string;
      identifier: string;
      version: string;
      transport: { type: string };
    }>;
  };
  assert.equal(pkg.name, NPM_NAME);
  assert.equal(pkg.version, SERVER_VERSION);
  assert.notEqual(pkg.private, true);
  assert.equal(manifest.version, SERVER_VERSION);
  assert.ok(manifest.description.length > 0 && manifest.description.length <= 100);
  assert.equal(manifest.packages[0]?.registryType, "npm");
  assert.equal(manifest.packages[0]?.identifier, NPM_NAME);
  assert.equal(manifest.packages[0]?.version, SERVER_VERSION);
  assert.equal(manifest.packages[0]?.transport.type, "stdio");
  assert.match(manifest.name, /^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/);

  const readme = readFileSync(join(root, "README.md"), "utf8");
  assert.match(readme, /Claude Desktop/);
  assert.match(readme, /Cursor/);
  assert.match(readme, /mcpServers/);
  assert.match(readme, /twentyone-million-mcp/);
  assert.match(readme, /server\.json/);
  assert.match(readme, /not a token/);
  assert.match(readme, /not an investment/);
});
