import { expect, it, vi, afterEach } from "vitest";
import { createConfiguredModelProvider } from "../src/modules/ecosystem/llm/provider-config.js";

afterEach(() => { vi.unstubAllGlobals(); });

async function replay(sse: string) {
  vi.stubGlobal("fetch", async () => new Response(sse));
  const provider = createConfiguredModelProvider({
    enabled: true, providerType: "openai", modelId: "mock", baseUrl: "http://127.0.0.1/v1",
  });
  const result = [];
  for await (const chunk of provider.stream({
    turnId: "t", attemptId: "a", step: 1,
    context: { turnId: "t", sessionId: "s", messages: [{ role: "user", content: "test" }] },
  })) result.push(chunk);
  return result;
}

it("configured provider handles split JSON, terminal usage, and redacts upstream errors", async () => {
  const result = await replay('data: {"choices":[{"delta":\r\ndata: {"content":"你好"},"finish_reason":"stop"}]}\r\n\r\ndata: {"choices":[],"usage":{"total_tokens":9}}\n\ndata: [DONE]\n\n');
  expect(result.map(c => c.text)).toEqual(["你好", "", ""]);
  expect(result[1]?.stopReason).toBe("stop");
  expect(result[2]?.usage?.totalTokens).toBe(9);
  await expect(replay('data: {"error":{"message":"private"}}\n\n')).rejects.toThrow("upstream_stream_error");
});

it("does not dispatch a tool when its arguments or finish marker are missing", async () => {
  const frame = (args: string, finish_reason: string | null) => "data: " + JSON.stringify({
    choices: [{ delta: { tool_calls: [{ index: 0, id: "x", function: { name: "ask", arguments: args } }] }, finish_reason }],
  }) + "\n\ndata: [DONE]\n\n";
  expect(await replay(frame("{}", null))).toEqual([{ text: "", isFinal: true, stopReason: "incomplete" }]);
  expect(await replay(frame("{", "tool_calls"))).toEqual([{ text: "", isFinal: true, stopReason: "invalid_tool_arguments" }]);
});
