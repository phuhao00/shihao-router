import { describe, expect, it } from "vitest";
import { toShihaoError } from "@/lib/shihaoError";

describe("toShihaoError", () => {
  it("rewrites LiteLLM OpenAI missing-key errors into Shihao copy", () => {
    const raw = JSON.stringify({
      error: {
        message:
          "litellm.AuthenticationError: AuthenticationError: OpenAIException - The api_key client option must be set either by passing api_key to the client or by setting the OPENAI_API_KEY environment variable\n\nLiteLLM: model group 'gpt-5.5' failed with the error above. No fallback was attempted.",
        type: "internal_server_error",
        code: "500",
      },
    });
    const message = toShihaoError(raw);
    expect(message).toContain("Shihao Router");
    expect(message.toLowerCase()).not.toContain("litellm");
    expect(message.toLowerCase()).not.toContain("openaiexception");
  });

  it("rewrites DeepSeek missing-key errors", () => {
    const message = toShihaoError("Missing DeepSeek API key. Set DEEPSEEK_API_KEY");
    expect(message).toContain("DeepSeek");
    expect(message).toContain("Shihao Router");
  });
});
