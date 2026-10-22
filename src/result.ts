export type ToolText = { text: string; isError: boolean };

export function toolJson(body: unknown, isError = false): ToolText {
  return { text: JSON.stringify(body, null, 2), isError };
}
