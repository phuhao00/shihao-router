const BRAND = "Shihao Router";

function extractMessage(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const json = JSON.parse(trimmed) as {
      error?: { message?: string; type?: string; code?: string | number };
      message?: string;
      detail?: string;
    };
    if (typeof json.error?.message === "string" && json.error.message.trim()) {
      return json.error.message.trim();
    }
    if (typeof json.message === "string" && json.message.trim()) return json.message.trim();
    if (typeof json.detail === "string" && json.detail.trim()) return json.detail.trim();
  } catch {
    // plain text
  }
  return trimmed;
}

function classify(message: string): string | null {
  const lower = message.toLowerCase();
  if (
    lower.includes("openai_api_key") ||
    lower.includes("api_key client option must be set") ||
    (lower.includes("authenticationerror") && lower.includes("openai"))
  ) {
    return `${BRAND} 尚未配置该模型的上游密钥。请改用 DeepSeek / 通义千问，或在服务端设置对应 API Key。`;
  }
  if (lower.includes("dashscope_api_key") || (lower.includes("dashscope") && lower.includes("api key"))) {
    return `${BRAND} 尚未配置通义千问（DashScope）密钥。请联系管理员配置 DASHSCOPE_API_KEY。`;
  }
  if (lower.includes("deepseek_api_key") || (lower.includes("deepseek") && lower.includes("api key"))) {
    return `${BRAND} 尚未配置 DeepSeek 密钥。请联系管理员配置 DEEPSEEK_API_KEY。`;
  }
  if (lower.includes("anthropic_api_key")) {
    return `${BRAND} 尚未配置 Anthropic 密钥。请联系管理员配置 ANTHROPIC_API_KEY。`;
  }
  if (lower.includes("authenticationerror") || lower.includes("invalid api key") || lower.includes("incorrect api key")) {
    return `${BRAND} 鉴权失败。请检查 API Key 是否有效，或重新登录后再试。`;
  }
  if (lower.includes("budget") && (lower.includes("exceed") || lower.includes("limit"))) {
    return `${BRAND} 本月预算已用尽。请升级套餐或稍后再试。`;
  }
  if (lower.includes("rate limit") || lower.includes("ratelimit")) {
    return `${BRAND} 请求过于频繁，请稍后再试。`;
  }
  if (lower.includes("context length") || lower.includes("maximum context")) {
    return `${BRAND} 上下文过长，请新开对话或缩短内容后再试。`;
  }
  if (lower.includes("model") && (lower.includes("not found") || lower.includes("does not exist") || lower.includes("not available"))) {
    return `${BRAND} 当前账号无法使用该模型，请换一个模型再试。`;
  }
  return null;
}

function stripVendorNoise(message: string): string {
  return message
    .replace(/\blitellm\.[A-Za-z]+Error:\s*/gi, "")
    .replace(/\bLiteLLM:\s*/gi, "")
    .replace(/\bOpenAIException\s*-\s*/gi, "")
    .replace(/\bAnthropicException\s*-\s*/gi, "")
    .replace(/\bno fallback was attempted\.?/gi, "")
    .replace(/\n+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function toShihaoError(raw: unknown, fallback = `${BRAND} 请求失败，请稍后重试。`): string {
  const source =
    typeof raw === "string"
      ? raw
      : raw instanceof Error
        ? raw.message
        : fallback;
  const extracted = extractMessage(source);
  const classified = classify(extracted);
  if (classified) return classified;

  const cleaned = stripVendorNoise(extracted)
    .replace(/\blitellm\b/gi, BRAND)
    .replace(/\bopenai\b/gi, "上游模型")
    .trim();

  if (!cleaned) return fallback;
  if (cleaned.length > 280) return `${cleaned.slice(0, 277)}…`;
  return cleaned;
}
