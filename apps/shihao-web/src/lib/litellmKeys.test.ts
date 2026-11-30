import { describe, expect, it } from "vitest";
import { mapLiteLLMKey } from "@/lib/litellm";

describe("mapLiteLLMKey", () => {
  it("maps a LiteLLM key list row into the consumer summary shape", () => {
    const mapped = mapLiteLLMKey({
      token: "abc123",
      key_name: "sk-...Z4w",
      key_alias: "production-backend",
      spend: 1.25,
      max_budget: 100,
      models: ["qwen-turbo", "gpt-5.5"],
      blocked: false,
      created_at: "2026-11-27T00:00:00Z",
      last_active: null,
      expires: null,
      metadata: { source: "shihao-web" },
    });

    expect(mapped).toEqual({
      token: "abc123",
      keyName: "sk-...Z4w",
      keyAlias: "production-backend",
      spend: 1.25,
      maxBudget: 100,
      models: ["qwen-turbo", "gpt-5.5"],
      blocked: false,
      createdAt: "2026-11-27T00:00:00Z",
      lastActive: null,
      expires: null,
      metadata: { source: "shihao-web" },
    });
  });

  it("normalizes missing alias and budget fields without inventing values", () => {
    const mapped = mapLiteLLMKey({
      token: "tok",
      key_name: "sk-...abcd",
      key_alias: "",
      spend: "0",
      models: null,
      blocked: 1,
      metadata: "nope",
    });

    expect(mapped.keyAlias).toBeNull();
    expect(mapped.maxBudget).toBeNull();
    expect(mapped.models).toEqual([]);
    expect(mapped.blocked).toBe(true);
    expect(mapped.metadata).toEqual({});
  });
});
