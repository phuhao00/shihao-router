export const DEFAULT_CONVERSATION_TITLE = "新对话";

const PLACEHOLDER_TITLES = new Set(["New chat", "新对话", "new chat", "Untitled", "untitled"]);

export function isPlaceholderTitle(title: string | null | undefined): boolean {
  const trimmed = title?.trim() ?? "";
  if (!trimmed || PLACEHOLDER_TITLES.has(trimmed)) return true;
  return trimmed.length < 2 || /^[\d\s\p{P}\p{S}]+$/u.test(trimmed);
}

export function displayConversationTitle(title: string | null | undefined): string {
  if (isPlaceholderTitle(title)) return DEFAULT_CONVERSATION_TITLE;
  return title!.trim();
}

export function titleFromUserMessage(content: string): string | null {
  const firstLine = content
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[。！？!?\.])\s+/)[0]
    ?.trim();
  if (!firstLine) return null;
  if (firstLine.length < 2) return null;
  if (/^[\d\s\p{P}\p{S}]+$/u.test(firstLine)) return null;
  return firstLine.length > 36 ? `${firstLine.slice(0, 36).trimEnd()}…` : firstLine;
}
