import { STATUS_PATH, USER_AGENT } from "./copy.ts";
import type { FetchLike } from "./paid-fetch.ts";
import { resolveOrigin } from "./url.ts";
import { toolJson, type ToolText } from "./result.ts";

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

export async function wallStatus(env: NodeJS.ProcessEnv, fetchImpl: FetchLike): Promise<ToolText> {
  const origin = resolveOrigin(env);
  if (!origin.ok) {
    return toolJson({ status: "error", error: origin.error }, true);
  }
  const url = new URL(STATUS_PATH, origin.origin).toString();
  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: "GET",
      headers: {
        accept: "application/json",
        "cache-control": "no-cache",
        "user-agent": USER_AGENT,
      },
    });
  } catch (error) {
    return toolJson(
      { status: "error", error: `Could not reach ${url}: ${errorMessage(error)}` },
      true,
    );
  }
  const text = await response.text();
  if (!response.ok) {
    return toolJson(
      {
        status: "error",
        error: `GET ${url} returned HTTP ${response.status}.`,
        http_status: response.status,
        body: text.slice(0, 500),
      },
      true,
    );
  }
  try {
    return { text: JSON.stringify(JSON.parse(text), null, 2), isError: false };
  } catch {
    return toolJson({ status: "error", error: `GET ${url} did not return JSON.` }, true);
  }
}
