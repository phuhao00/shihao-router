import {
  consumeDeepSeekMessageStream,
  historyForDeepSeekMessages,
  isDeepSeekModel,
  type DeepSeekAssistantExtras,
  type DeepSeekChatOptions,
  type DeepSeekCitation,
  type DeepSeekToolStep,
} from "@/lib/deepseek";
import { parseOpenAIStream, type ChatMessage } from "@/lib/chatStream";
import { toShihaoError } from "@/lib/shihaoError";

export type StreamChatResult = {
  text: string;
  reasoning: string;
  title: string | null;
  extras: DeepSeekAssistantExtras | null;
};

export type HistoryMessage = ChatMessage & {
  reasoning?: string | null;
  extras?: DeepSeekAssistantExtras | null;
};

export async function streamChatCompletion(input: {
  proxyUrl: string;
  virtualKey: string;
  model: string;
  messages: HistoryMessage[];
  deepseek?: DeepSeekChatOptions;
  continueGeneration?: boolean;
  onDelta: (text: string) => void;
  onReasoning?: (text: string) => void;
  onTitle?: (title: string) => void;
  onToolSteps?: (steps: DeepSeekToolStep[]) => void;
  onCitations?: (citations: DeepSeekCitation[]) => void;
  onRefusal?: () => void;
  signal?: AbortSignal;
}): Promise<StreamChatResult> {
  if (isDeepSeekModel(input.model)) {
    return streamDeepSeekConversation(input);
  }

  const body: Record<string, unknown> = {
    model: input.model,
    stream: true,
    messages: input.messages.map((message) => {
      if (message.role !== "assistant" || !message.reasoning) {
        return { role: message.role, content: message.content };
      }
      return {
        role: message.role,
        content: message.content,
        reasoning_content: message.reasoning,
      };
    }),
  };

  const response = await fetch(`${input.proxyUrl}/v1/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${input.virtualKey}`,
    },
    body: JSON.stringify(body),
    signal: input.signal,
  });
  if (!response.ok || !response.body) {
    const text = await response.text();
    throw new Error(toShihaoError(text || `Chat failed (${response.status})`));
  }

  let full = "";
  let reasoning = "";
  for await (const piece of parseOpenAIStream(response.body)) {
    if (piece.kind === "content") {
      full += piece.text;
      input.onDelta(full);
    } else if (piece.kind === "reasoning") {
      reasoning += piece.text;
      input.onReasoning?.(reasoning);
    }
  }
  return { text: full, reasoning, title: null, extras: null };
}

async function streamDeepSeekConversation(input: {
  proxyUrl: string;
  virtualKey: string;
  model: string;
  messages: HistoryMessage[];
  deepseek?: DeepSeekChatOptions;
  continueGeneration?: boolean;
  onDelta: (text: string) => void;
  onReasoning?: (text: string) => void;
  onTitle?: (title: string) => void;
  onToolSteps?: (steps: DeepSeekToolStep[]) => void;
  onCitations?: (citations: DeepSeekCitation[]) => void;
  onRefusal?: () => void;
  signal?: AbortSignal;
}): Promise<StreamChatResult> {
  const options = input.deepseek ?? {
    thinking: true,
    webTools: true,
    safetyCheck: true,
    autoTitle: true,
  };

  const tools = options.webTools
    ? [
        { type: "deepseek_web_search", name: "deepseek_web_search" },
        { type: "deepseek_read_url", name: "deepseek_read_url" },
      ]
    : [];

  const history = historyForDeepSeekMessages(input.messages);
  const body: Record<string, unknown> = {
    model: input.model,
    max_tokens: options.thinking ? 65536 : 8192,
    stream: true,
    thinking: { type: options.thinking ? "enabled" : "disabled" },
    // DeepSeek 主对话：历史以 assistant 结尾时自动继续生成
    messages: history,
  };
  if (tools.length) body.tools = tools;
  if (options.safetyCheck) body.safety_check = { level: "high" };
  if (options.autoTitle) body.title = { enabled: true };

  const response = await fetch(`${input.proxyUrl}/v1/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${input.virtualKey}`,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify(body),
    signal: input.signal,
  });
  if (!response.ok || !response.body) {
    const text = await response.text();
    throw new Error(toShihaoError(text || `DeepSeek chat failed (${response.status})`));
  }

  return consumeDeepSeekMessageStream(response.body, {
    onText: input.onDelta,
    onReasoning: (text) => input.onReasoning?.(text),
    onTitle: input.onTitle,
    onToolSteps: input.onToolSteps,
    onCitations: input.onCitations,
    onRefusal: input.onRefusal,
  });
}
