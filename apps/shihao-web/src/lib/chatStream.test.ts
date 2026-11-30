import { describe, expect, it } from "vitest";
import { extractAssistantText, parseOpenAIStream } from "@/lib/chatStream";

function streamFrom(text: string): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(text));
      controller.close();
    },
  });
}

describe("parseOpenAIStream", () => {
  it("yields delta content from SSE chunks", async () => {
    const payload = [
      'data: {"choices":[{"delta":{"content":"Hel"}}]}',
      'data: {"choices":[{"delta":{"content":"lo"}}]}',
      "data: [DONE]",
      "",
    ].join("\n");

    const chunks: string[] = [];
    for await (const piece of parseOpenAIStream(streamFrom(payload))) {
      if (piece.kind === "content") chunks.push(piece.text);
    }
    expect(extractAssistantText(chunks)).toBe("Hello");
  });

  it("yields reasoning_content separately from answer text", async () => {
    const payload = [
      'data: {"choices":[{"delta":{"reasoning_content":"think"}}]}',
      'data: {"choices":[{"delta":{"content":"answer"}}]}',
      "data: [DONE]",
      "",
    ].join("\n");

    const reasoning: string[] = [];
    const content: string[] = [];
    for await (const piece of parseOpenAIStream(streamFrom(payload))) {
      if (piece.kind === "reasoning") reasoning.push(piece.text);
      if (piece.kind === "content") content.push(piece.text);
    }
    expect(reasoning.join("")).toBe("think");
    expect(content.join("")).toBe("answer");
  });
});
