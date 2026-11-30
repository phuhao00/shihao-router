import { describe, expect, it } from "vitest";
import {
  consumeDeepSeekMessageStream,
  historyForDeepSeekMessages,
  isDeepSeekModel,
} from "@/lib/deepseek";

function streamFrom(text: string): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(text));
      controller.close();
    },
  });
}

describe("isDeepSeekModel", () => {
  it("detects deepseek aliases and prefixed ids", () => {
    expect(isDeepSeekModel("deepseek-flash")).toBe(true);
    expect(isDeepSeekModel("deepseek/deepseek-v4-pro")).toBe(true);
    expect(isDeepSeekModel("qwen-turbo")).toBe(false);
  });
});

describe("consumeDeepSeekMessageStream", () => {
  it("assembles thinking, search steps, answer text, citations and title", async () => {
    const payload = [
      'data: {"type":"content_block_start","index":0,"content_block":{"type":"thinking","thinking":"","signature":""}}',
      'data: {"type":"content_block_delta","index":0,"delta":{"type":"thinking_delta","thinking":"plan"}}',
      'data: {"type":"content_block_stop","index":0}',
      'data: {"type":"content_block_start","index":1,"content_block":{"type":"server_tool_use","id":"srv1","name":"deepseek_web_search","input":{"action":"search","queries":["news"]},"kind":"deep_search"}}',
      'data: {"type":"content_block_stop","index":1}',
      'data: {"type":"content_block_start","index":2,"content_block":{"type":"web_search_tool_result","tool_use_id":"srv1","content":[{"type":"web_search_result","title":"T","url":"https://example.com","snippet":"S","site_name":"Ex","site_icon":null}],"kind":"deep_search"}}',
      'data: {"type":"content_block_stop","index":2}',
      'data: {"type":"content_block_start","index":3,"content_block":{"type":"text","text":""}}',
      'data: {"type":"content_block_delta","index":3,"delta":{"type":"text_delta","text":"Hello"}}',
      'data: {"type":"content_block_delta","index":3,"delta":{"type":"citations_delta","citation":{"type":"web_search_result_location","url":"https://example.com","title":"T","cited_text":"Hello"}}}',
      'data: {"type":"content_block_stop","index":3}',
      'data: {"type":"message_delta","delta":{"stop_reason":"end_turn","title":"DeepSeek news"}}',
      'data: {"type":"message_stop"}',
      "",
    ].join("\n");

    const texts: string[] = [];
    const reasonings: string[] = [];
    const titles: string[] = [];
    const result = await consumeDeepSeekMessageStream(streamFrom(payload), {
      onText: (text) => texts.push(text),
      onReasoning: (text) => reasonings.push(text),
      onTitle: (title) => titles.push(title),
    });

    expect(result.reasoning).toBe("plan");
    expect(result.text).toBe("Hello");
    expect(result.title).toBe("DeepSeek news");
    expect(result.extras.toolSteps[0]?.queries).toEqual(["news"]);
    expect(result.extras.toolSteps[0]?.results[0]?.url).toBe("https://example.com");
    expect(result.extras.citations[0]?.url).toBe("https://example.com");
    expect(texts.at(-1)).toBe("Hello");
    expect(reasonings.at(-1)).toBe("plan");
    expect(titles).toEqual(["DeepSeek news"]);
  });
});

describe("historyForDeepSeekMessages", () => {
  it("replays assistant blocks for multi-turn主对话", () => {
    const history = historyForDeepSeekMessages([
      { role: "user", content: "hi" },
      {
        role: "assistant",
        content: "hello",
        reasoning: "think",
        extras: {
          citations: [],
          toolSteps: [],
          stopReason: "end_turn",
          blocks: [
            { type: "thinking", thinking: "think", signature: "sig" },
            { type: "text", text: "hello" },
          ],
        },
      },
    ]);
    expect(history).toEqual([
      { role: "user", content: "hi" },
      {
        role: "assistant",
        content: [
          { type: "thinking", thinking: "think", signature: "sig" },
          { type: "text", text: "hello" },
        ],
      },
    ]);
  });
});
