import { describe, expect, it } from "vitest";
import {
  DEFAULT_CONVERSATION_TITLE,
  displayConversationTitle,
  isPlaceholderTitle,
  titleFromUserMessage,
} from "./conversationTitle";

describe("conversationTitle", () => {
  it("treats English and Chinese defaults as placeholders", () => {
    expect(isPlaceholderTitle("New chat")).toBe(true);
    expect(isPlaceholderTitle("新对话")).toBe(true);
    expect(isPlaceholderTitle("1")).toBe(true);
    expect(displayConversationTitle("New chat")).toBe(DEFAULT_CONVERSATION_TITLE);
    expect(displayConversationTitle("1")).toBe(DEFAULT_CONVERSATION_TITLE);
  });

  it("derives a short readable title from the first user turn", () => {
    expect(titleFromUserMessage("用通俗的话解释一下上下文窗口")).toBe("用通俗的话解释一下上下文窗口");
    expect(titleFromUserMessage("hello world")).toBe("hello world");
  });

  it("ignores tiny or punctuation-only first turns so the sidebar stays clean", () => {
    expect(titleFromUserMessage("1")).toBeNull();
    expect(titleFromUserMessage("???")).toBeNull();
    expect(titleFromUserMessage("  ")).toBeNull();
  });

  it("truncates long first turns with an ellipsis", () => {
    const long = "请帮我写一份很长很长很长很长很长很长很长很长很长的产品介绍文案并且带上卖点";
    const title = titleFromUserMessage(long);
    expect(title?.endsWith("…")).toBe(true);
    expect(title && title.length <= 37).toBe(true);
  });
});
