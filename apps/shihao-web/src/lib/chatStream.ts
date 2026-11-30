export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type OpenAIStreamPiece =
  | { kind: "content"; text: string }
  | { kind: "reasoning"; text: string };

export async function* parseOpenAIStream(
  stream: ReadableStream<Uint8Array>,
): AsyncGenerator<OpenAIStreamPiece> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split("\n");
    buffer = parts.pop() ?? "";
    for (const line of parts) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const data = trimmed.slice(5).trim();
      if (data === "[DONE]") return;
      try {
        const json = JSON.parse(data) as {
          choices?: Array<{
            delta?: { content?: string | null; reasoning_content?: string | null };
          }>;
        };
        const delta = json.choices?.[0]?.delta;
        if (delta?.reasoning_content) {
          yield { kind: "reasoning", text: delta.reasoning_content };
        }
        if (delta?.content) {
          yield { kind: "content", text: delta.content };
        }
      } catch {
        // ignore partial JSON
      }
    }
  }
}

export function extractAssistantText(chunks: Array<string | OpenAIStreamPiece>): string {
  return chunks
    .map((chunk) => (typeof chunk === "string" ? chunk : chunk.kind === "content" ? chunk.text : ""))
    .join("");
}
