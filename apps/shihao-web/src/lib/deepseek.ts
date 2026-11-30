export const DEEPSEEK_DEFAULT_MODEL = "deepseek-flash";

export function isDeepSeekModel(model: string): boolean {
  const lower = model.toLowerCase();
  return lower.startsWith("deepseek") || lower.includes("/deepseek");
}

export type DeepSeekChatOptions = {
  thinking: boolean;
  webTools: boolean;
  safetyCheck: boolean;
  autoTitle: boolean;
};

export const DEFAULT_DEEPSEEK_OPTIONS: DeepSeekChatOptions = {
  thinking: true,
  webTools: true,
  safetyCheck: true,
  autoTitle: true,
};

export type DeepSeekCitation = {
  url: string;
  title: string | null;
  citedText: string;
};

export type DeepSeekSearchHit = {
  title: string;
  url: string;
  snippet: string;
  siteName: string | null;
  siteIcon: string | null;
};

export type DeepSeekToolStep = {
  id: string;
  name: string;
  kind: string;
  action: string;
  queries: string[];
  url: string | null;
  results: DeepSeekSearchHit[];
};

export type DeepSeekAssistantExtras = {
  citations: DeepSeekCitation[];
  toolSteps: DeepSeekToolStep[];
  blocks: unknown[];
  stopReason: string | null;
};

export type DeepSeekStreamHandlers = {
  onText: (text: string) => void;
  onReasoning: (text: string) => void;
  onTitle?: (title: string) => void;
  onToolSteps?: (steps: DeepSeekToolStep[]) => void;
  onCitations?: (citations: DeepSeekCitation[]) => void;
  onRefusal?: () => void;
};

type ContentBlock =
  | { type: "thinking"; thinking: string; signature: string }
  | { type: "text"; text: string; citations?: Array<Record<string, unknown>> }
  | {
      type: "server_tool_use";
      id: string;
      name: string;
      input: Record<string, unknown>;
      kind?: string;
    }
  | {
      type: "web_search_tool_result";
      tool_use_id: string;
      content: Array<Record<string, unknown>>;
      kind?: string;
    }
  | {
      type: "web_fetch_tool_result";
      tool_use_id: string;
      content: Record<string, unknown> | Array<Record<string, unknown>>;
      kind?: string;
      signature?: string;
    }
  | Record<string, unknown>;

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function toolStepFromUse(block: Record<string, unknown>): DeepSeekToolStep {
  const input = asRecord(block.input) ?? {};
  const queries = Array.isArray(input.queries)
    ? input.queries.map(String)
    : typeof input.query === "string"
      ? [input.query]
      : [];
  return {
    id: String(block.id ?? ""),
    name: String(block.name ?? ""),
    kind: String(block.kind ?? ""),
    action: String(input.action ?? ""),
    queries,
    url: typeof input.url === "string" ? input.url : null,
    results: [],
  };
}

function searchHits(content: unknown): DeepSeekSearchHit[] {
  if (!Array.isArray(content)) return [];
  return content
    .map((item) => asRecord(item))
    .filter((item): item is Record<string, unknown> => item?.type === "web_search_result")
    .map((item) => ({
      title: String(item.title ?? ""),
      url: String(item.url ?? ""),
      snippet: String(item.snippet ?? ""),
      siteName: item.site_name == null ? null : String(item.site_name),
      siteIcon: item.site_icon == null ? null : String(item.site_icon),
    }));
}

export async function* parseAnthropicMessagesStream(
  stream: ReadableStream<Uint8Array>,
): AsyncGenerator<Record<string, unknown>> {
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
      if (!data || data === "[DONE]") continue;
      try {
        const json = JSON.parse(data) as Record<string, unknown>;
        yield json;
      } catch {
        // ignore partial JSON
      }
    }
  }
}

export async function consumeDeepSeekMessageStream(
  stream: ReadableStream<Uint8Array>,
  handlers: DeepSeekStreamHandlers,
): Promise<{
  text: string;
  reasoning: string;
  title: string | null;
  extras: DeepSeekAssistantExtras;
}> {
  let text = "";
  let reasoning = "";
  let title: string | null = null;
  let stopReason: string | null = null;
  const blocks: ContentBlock[] = [];
  const toolSteps: DeepSeekToolStep[] = [];
  const citations: DeepSeekCitation[] = [];
  const openIndex = new Map<number, number>();

  for await (const event of parseAnthropicMessagesStream(stream)) {
    const type = String(event.type ?? "");
    if (type === "content_block_start") {
      const index = Number(event.index ?? -1);
      const block = asRecord(event.content_block);
      if (!block || index < 0) continue;
      openIndex.set(index, blocks.length);
      if (block.type === "server_tool_use") {
        const step = toolStepFromUse(block);
        toolSteps.push(step);
        handlers.onToolSteps?.([...toolSteps]);
      }
      blocks.push(block as ContentBlock);
      continue;
    }

    if (type === "content_block_delta") {
      const index = Number(event.index ?? -1);
      const delta = asRecord(event.delta);
      const blockPos = openIndex.get(index);
      if (!delta || blockPos == null) continue;
      const current = blocks[blockPos];
      if (!current || typeof current !== "object") continue;

      if (delta.type === "thinking_delta" && typeof delta.thinking === "string") {
        const nextThinking = `${"thinking" in current ? String(current.thinking ?? "") : ""}${delta.thinking}`;
        blocks[blockPos] = {
          ...current,
          type: "thinking",
          thinking: nextThinking,
          signature: String((current as { signature?: string }).signature ?? ""),
        };
        reasoning = blocks
          .map((b) => asRecord(b))
          .filter((b) => b?.type === "thinking")
          .map((b) => String(b?.thinking ?? ""))
          .filter(Boolean)
          .join("\n\n");
        handlers.onReasoning(reasoning);
      } else if (delta.type === "signature_delta" && typeof delta.signature === "string") {
        blocks[blockPos] = { ...current, signature: delta.signature } as ContentBlock;
      } else if (delta.type === "text_delta" && typeof delta.text === "string") {
        const nextText = `${"text" in current ? String(current.text ?? "") : ""}${delta.text}`;
        const existingCitations = "citations" in current && Array.isArray(current.citations) ? current.citations : [];
        blocks[blockPos] = { ...current, type: "text", text: nextText, citations: existingCitations };
        text = blocks
          .map((b) => asRecord(b))
          .filter((b) => b?.type === "text")
          .map((b) => String(b?.text ?? ""))
          .join("");
        handlers.onText(text);
      } else if (delta.type === "citations_delta") {
        const citation = asRecord(delta.citation);
        if (citation) {
          const existingCitations =
            "citations" in current && Array.isArray(current.citations) ? [...current.citations] : [];
          existingCitations.push(citation);
          blocks[blockPos] = { ...current, citations: existingCitations } as ContentBlock;
          citations.push({
            url: String(citation.url ?? ""),
            title: citation.title == null ? null : String(citation.title),
            citedText: String(citation.cited_text ?? ""),
          });
          handlers.onCitations?.([...citations]);
        }
      }
      continue;
    }

    if (type === "content_block_stop") {
      const index = Number(event.index ?? -1);
      const blockPos = openIndex.get(index);
      if (blockPos == null) continue;
      const block = asRecord(blocks[blockPos]);
      if (!block) continue;
      if (block.type === "web_search_tool_result") {
        const toolUseId = String(block.tool_use_id ?? "");
        const hits = searchHits(block.content);
        const nextSteps = toolSteps.map((step) =>
          step.id === toolUseId ? { ...step, results: hits } : step,
        );
        toolSteps.splice(0, toolSteps.length, ...nextSteps);
        handlers.onToolSteps?.([...toolSteps]);
      }
      continue;
    }

    if (type === "message_delta") {
      const delta = asRecord(event.delta);
      if (!delta) continue;
      if (typeof delta.title === "string" && delta.title.trim()) {
        title = delta.title.trim();
        handlers.onTitle?.(title);
      }
      if (typeof delta.stop_reason === "string") {
        stopReason = delta.stop_reason;
        if (stopReason === "refusal") handlers.onRefusal?.();
      }
    }
  }

  return {
    text,
    reasoning,
    title,
    extras: {
      citations,
      toolSteps,
      blocks,
      stopReason,
    },
  };
}

export function historyForDeepSeekMessages(
  messages: Array<{
    role: "system" | "user" | "assistant";
    content: string;
    reasoning?: string | null;
    extras?: DeepSeekAssistantExtras | null;
  }>,
): Array<Record<string, unknown>> {
  const out: Array<Record<string, unknown>> = [];
  for (const message of messages) {
    if (message.role === "system") continue;
    if (message.role === "user") {
      out.push({ role: "user", content: message.content });
      continue;
    }
    const blocks = message.extras?.blocks;
    if (Array.isArray(blocks) && blocks.length > 0) {
      const replay = blocks.filter((block) => {
        const type = asRecord(block)?.type;
        return (
          type === "text" ||
          type === "thinking" ||
          type === "server_tool_use" ||
          type === "web_fetch_tool_result"
        );
      });
      if (replay.length > 0) {
        out.push({ role: "assistant", content: replay });
        continue;
      }
    }
    const content: Array<Record<string, unknown>> = [];
    if (message.reasoning?.trim()) {
      content.push({ type: "thinking", thinking: message.reasoning, signature: "" });
    }
    content.push({ type: "text", text: message.content || " " });
    out.push({ role: "assistant", content });
  }
  return out;
}
