"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppShell as AstryxAppShell } from "@astryxdesign/core/AppShell";
import {
  ChatLayout,
  ChatMessage,
  ChatMessageBubble,
  ChatMessageList,
} from "@astryxdesign/core/Chat";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading, Text } from "@astryxdesign/core/Text";
import { HStack } from "@astryxdesign/core/HStack";
import { IconButton } from "@astryxdesign/core/IconButton";
import { SideNav, SideNavHeading, SideNavItem, SideNavSection } from "@astryxdesign/core/SideNav";
import { Spinner } from "@astryxdesign/core/Spinner";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import {
  ChartBarIcon,
  CreditCardIcon,
  KeyIcon,
  PlusIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import { BrandMark } from "@/components/BrandMark";
import { ChatComposer } from "@/components/chat/ChatComposer";
import { MarkdownContent } from "@/components/chat/MarkdownContent";
import { ActionButton, MessageActions } from "@/components/chat/MessageActions";
import { ReplyTimeline } from "@/components/chat/ReplyTimeline";
import { streamChatCompletion, type HistoryMessage } from "@/lib/clientChat";
import {
  DEFAULT_CONVERSATION_TITLE,
  displayConversationTitle,
  isPlaceholderTitle,
} from "@/lib/conversationTitle";
import {
  DEFAULT_DEEPSEEK_OPTIONS,
  isDeepSeekModel,
  type DeepSeekAssistantExtras,
  type DeepSeekChatOptions,
  type DeepSeekCitation,
  type DeepSeekToolStep,
} from "@/lib/deepseek";
import { getPublicProxyUrl } from "@/lib/publicEnv";
import { toShihaoError } from "@/lib/shihaoError";

type ConversationSummary = {
  id: string;
  title: string;
  model: string;
  updatedAt: string;
};

type StoredMessage = {
  id: string;
  role: "system" | "user" | "assistant";
  content: string;
  reasoning?: string | null;
  extras?: DeepSeekAssistantExtras | null;
};

type MeResponse = {
  virtualKey?: string;
  usage?: { models: string[] };
  error?: string;
  account?: {
    email?: string;
    displayName?: string | null;
    plan?: string;
  };
};

function isPersistedConversationId(id: string | null): id is string {
  return Boolean(id && !id.startsWith("pending-"));
}

type SessionGroup = {
  key: string;
  label: string;
  sessions: ConversationSummary[];
};

const DAY = 86_400_000;

function startOfDay(time: number): number {
  return new Date(time).setHours(0, 0, 0, 0);
}

function groupSessions(sessions: ConversationSummary[], now: number): SessionGroup[] {
  const groups: SessionGroup[] = [];
  for (const session of sessions) {
    const diff = Math.floor((now - startOfDay(new Date(session.updatedAt).getTime())) / DAY);
    const key =
      diff <= 0
        ? "today"
        : diff <= 1
          ? "yesterday"
          : diff < 7
            ? "7days"
            : diff < 30
              ? "30days"
              : null;
    const label =
      key === "today"
        ? "今天"
        : key === "yesterday"
          ? "昨天"
          : key === "7days"
            ? "7 天内"
            : key === "30days"
              ? "30 天内"
              : new Date(session.updatedAt).toLocaleString("zh-CN", { year: "numeric", month: "long" });
    const groupKey = key ?? label;
    const last = groups.at(-1);
    if (last?.key === groupKey) {
      last.sessions.push(session);
    } else {
      groups.push({ key: groupKey, label, sessions: [session] });
    }
  }
  return groups;
}

export default function ChatPage() {
  const proxyUrl = useMemo(() => getPublicProxyUrl(), []);
  const [virtualKey, setVirtualKey] = useState("");
  const [models, setModels] = useState<string[]>(["deepseek-flash", "gpt-5.5"]);
  const [model, setModel] = useState("deepseek-flash");
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<StoredMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [booting, setBooting] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [siderCollapsed, setSiderCollapsed] = useState(false);
  const [deepseekOptions, setDeepseekOptions] = useState<DeepSeekChatOptions>(DEFAULT_DEEPSEEK_OPTIONS);
  const [liveTools, setLiveTools] = useState<DeepSeekToolStep[]>([]);
  const [liveCitations, setLiveCitations] = useState<DeepSeekCitation[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [composerNonce, setComposerNonce] = useState(0);
  const [accountEmail, setAccountEmail] = useState("");
  const [accountName, setAccountName] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const activeIdRef = useRef<string | null>(null);
  const deepseekMode = isDeepSeekModel(model);
  const groups = useMemo(() => groupSessions(conversations, now), [conversations, now]);
  const activeTitle = displayConversationTitle(
    conversations.find((c) => c.id === activeId)?.title || titleDraft || DEFAULT_CONVERSATION_TITLE,
  );
  const showWelcome = !activeId;
  activeIdRef.current = activeId;

  const loadConversations = useCallback(async () => {
    const response = await fetch("/api/conversations");
    const data = (await response.json()) as { conversations?: ConversationSummary[] };
    setConversations(data.conversations ?? []);
  }, []);

  useEffect(() => {
    async function boot() {
      const me = await fetch("/api/me");
      const meData = (await me.json()) as MeResponse;
      if (!me.ok) {
        window.location.href = "/login";
        return;
      }
      const key = meData.virtualKey || localStorage.getItem("shihao_virtual_key") || "";
      if (key) {
        localStorage.setItem("shihao_virtual_key", key);
        setVirtualKey(key);
      }
      if (meData.account?.email) setAccountEmail(meData.account.email);
      if (meData.account?.displayName) setAccountName(meData.account.displayName);
      if (meData.usage?.models?.length) {
        const usable = meData.usage.models.filter((m) => !m.endsWith("/*"));
        const next = usable.length ? usable : meData.usage.models;
        setModels(next);
        setModel(next.find((item) => isDeepSeekModel(item)) ?? next[0]!);
      }
      await loadConversations();
      setBooting(false);
    }
    void boot();
  }, [loadConversations]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      window.speechSynthesis?.cancel();
    };
  }, []);

  useEffect(() => {
    const midnight = new Date().setHours(24, 0, 0, 0);
    const timer = window.setTimeout(() => setNow(Date.now()), midnight - Date.now());
    return () => window.clearTimeout(timer);
  }, [now]);

  function stopGeneration() {
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
  }

  async function openConversation(id: string) {
    stopGeneration();
    window.speechSynthesis?.cancel();
    setSpeakingId(null);
    setActiveId(id);
    setError(null);
    setEditingId(null);
    setLiveTools([]);
    setLiveCitations([]);
    const response = await fetch(`/api/conversations/${id}`);
    const data = (await response.json()) as {
      conversation?: { model: string; title: string; messages: StoredMessage[] };
    };
    if (activeIdRef.current !== id) return;
    if (data.conversation) {
      setModel(data.conversation.model);
      setMessages(data.conversation.messages);
      setTitleDraft(data.conversation.title);
    }
  }

  async function createConversation(selectedModel: string) {
    const response = await fetch("/api/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: selectedModel }),
    });
    const data = (await response.json()) as { conversation?: ConversationSummary };
    if (!data.conversation) throw new Error("无法创建会话");
    await loadConversations();
    setActiveId(data.conversation.id);
    setTitleDraft(data.conversation.title);
    setLiveTools([]);
    setLiveCitations([]);
    return data.conversation.id;
  }

  function startNewChat() {
    stopGeneration();
    window.speechSynthesis?.cancel();
    setSpeakingId(null);
    setActiveId(null);
    setMessages([]);
    setInput("");
    setError(null);
    setEditingId(null);
    setRenaming(false);
    setLiveTools([]);
    setLiveCitations([]);
    setTitleDraft(DEFAULT_CONVERSATION_TITLE);
    setComposerNonce((value) => value + 1);
  }

  async function deleteConversation(id: string) {
    if (!window.confirm("删除这个对话？")) return;
    const response = await fetch(`/api/conversations/${id}`, { method: "DELETE" });
    if (!response.ok) return;
    if (activeId === id) startNewChat();
    await loadConversations();
  }

  async function renameConversation() {
    if (!isPersistedConversationId(activeId) || !titleDraft.trim()) return;
    await fetch(`/api/conversations/${activeId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: titleDraft.trim() }),
    });
    setRenaming(false);
    await loadConversations();
  }

  async function persistMessage(
    conversationId: string,
    role: "user" | "assistant",
    content: string,
    extra?: {
      reasoning?: string;
      extras?: DeepSeekAssistantExtras | null;
      title?: string | null;
      truncateFromMessageId?: string;
    },
  ) {
    await fetch(`/api/conversations/${conversationId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        ...(extra?.title ? { title: extra.title } : {}),
        ...(extra?.truncateFromMessageId ? { truncateFromMessageId: extra.truncateFromMessageId } : {}),
        message: {
          role,
          content,
          reasoning: extra?.reasoning ?? null,
          extras: extra?.extras ?? null,
        },
      }),
    });
  }

  async function truncateFrom(messageId: string, conversationId = activeId) {
    if (!isPersistedConversationId(conversationId)) return;
    await fetch(`/api/conversations/${conversationId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ truncateFromMessageId: messageId }),
    });
  }

  function speak(messageId: string, text: string) {
    if (!window.speechSynthesis) {
      setError("当前浏览器不支持朗读");
      return;
    }
    window.speechSynthesis.cancel();
    if (speakingId === messageId) {
      setSpeakingId(null);
      return;
    }
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = /[\u4e00-\u9fff]/.test(text) ? "zh-CN" : "en-US";
    utter.onend = () => setSpeakingId(null);
    setSpeakingId(messageId);
    window.speechSynthesis.speak(utter);
  }

  async function runAssistant(options: {
    conversationId: string;
    history: HistoryMessage[];
    seedAssistant?: StoredMessage;
    continueGeneration?: boolean;
  }) {
    if (!virtualKey) {
      setError("缺少 virtual key，请重新登录");
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setError(null);
    setLiveTools([]);
    setLiveCitations([]);

    const assistantId = options.seedAssistant?.id ?? `local-assistant-${Date.now()}`;
    const prefixText = options.continueGeneration ? options.seedAssistant?.content ?? "" : "";
    const prefixReasoning = options.continueGeneration ? options.seedAssistant?.reasoning ?? "" : "";

    if (!options.seedAssistant) {
      setMessages((prev) => [...prev, { id: assistantId, role: "assistant", content: "", reasoning: "" }]);
    } else if (!options.continueGeneration) {
      setMessages((prev) => {
        const copy = [...prev];
        const idx = copy.findIndex((m) => m.id === assistantId);
        if (idx >= 0) copy[idx] = { ...copy[idx]!, content: "", reasoning: "", extras: null };
        return copy;
      });
    }

    try {
      const result = await streamChatCompletion({
        proxyUrl,
        virtualKey,
        model,
        messages: options.history,
        deepseek: deepseekMode ? deepseekOptions : undefined,
        continueGeneration: options.continueGeneration,
        signal: controller.signal,
        onDelta: (text) => {
          if (activeIdRef.current !== options.conversationId) return;
          const next = prefixText + text;
          setMessages((prev) => {
            const copy = [...prev];
            const idx = copy.findIndex((m) => m.id === assistantId);
            if (idx >= 0) copy[idx] = { ...copy[idx]!, content: next };
            return copy;
          });
        },
        onReasoning: (text) => {
          if (activeIdRef.current !== options.conversationId) return;
          const next = prefixReasoning ? `${prefixReasoning}\n\n${text}` : text;
          setMessages((prev) => {
            const copy = [...prev];
            const idx = copy.findIndex((m) => m.id === assistantId);
            if (idx >= 0) copy[idx] = { ...copy[idx]!, reasoning: next };
            return copy;
          });
        },
        onTitle: (title) => {
          if (isPlaceholderTitle(title) || activeIdRef.current !== options.conversationId) return;
          setTitleDraft(title);
          setConversations((prev) =>
            prev.map((item) => (item.id === options.conversationId ? { ...item, title } : item)),
          );
        },
        onToolSteps: (steps) => {
          if (activeIdRef.current === options.conversationId) setLiveTools(steps);
        },
        onCitations: (citations) => {
          if (activeIdRef.current === options.conversationId) setLiveCitations(citations);
        },
        onRefusal: () => {
          if (activeIdRef.current === options.conversationId) setError("内容安全审核拒绝了本轮回答");
        },
      });

      const finalText = prefixText + result.text;
      const finalReasoning = prefixReasoning
        ? `${prefixReasoning}${result.reasoning ? `\n\n${result.reasoning}` : ""}`
        : result.reasoning;

      if (activeIdRef.current === options.conversationId) {
        setMessages((prev) => {
          const copy = [...prev];
          const idx = copy.findIndex((m) => m.id === assistantId);
          if (idx >= 0) {
            copy[idx] = {
              ...copy[idx]!,
              content: finalText || copy[idx]!.content,
              reasoning: finalReasoning || copy[idx]!.reasoning,
              extras: result.extras,
            };
          }
          return copy;
        });
      }

      if (options.continueGeneration && options.seedAssistant && !options.seedAssistant.id.startsWith("local-")) {
        await truncateFrom(options.seedAssistant.id, options.conversationId);
      } else if (options.seedAssistant && !options.continueGeneration && !options.seedAssistant.id.startsWith("local-")) {
        await truncateFrom(options.seedAssistant.id, options.conversationId);
      }

      await persistMessage(options.conversationId, "assistant", finalText || " ", {
        reasoning: finalReasoning || undefined,
        extras: result.extras,
        title: result.title && !isPlaceholderTitle(result.title) ? result.title : undefined,
      });
      await loadConversations();
      if (activeIdRef.current === options.conversationId) {
        const refreshed = await fetch(`/api/conversations/${options.conversationId}`);
        const data = (await refreshed.json()) as { conversation?: { messages: StoredMessage[] } };
        if (data.conversation && activeIdRef.current === options.conversationId) {
          setMessages(data.conversation.messages);
        }
      }
    } catch (err) {
      if (controller.signal.aborted) {
        setError(null);
      } else if (activeIdRef.current === options.conversationId) {
        setError(toShihaoError(err, "Shihao Router 对话失败，请稍后重试。"));
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      if (activeIdRef.current === options.conversationId) setBusy(false);
    }
  }

  async function sendMessage(raw: string) {
    if (!raw.trim() || busy) return;
    const userText = raw.trim();
    setInput("");
    setError(null);
    setBusy(true);

    const history: HistoryMessage[] = [
      ...messages.map((m) => ({
        role: m.role,
        content: m.content,
        reasoning: m.reasoning,
        extras: m.extras,
      })),
      { role: "user", content: userText },
    ];
    const userMsg: StoredMessage = {
      id: `local-user-${Date.now()}`,
      role: "user",
      content: userText,
    };

    const startingFresh = !activeId;
    if (startingFresh) {
      setActiveId(`pending-${Date.now()}`);
      setTitleDraft(DEFAULT_CONVERSATION_TITLE);
      setMessages([userMsg]);
    } else {
      setMessages((prev) => [...prev, userMsg]);
    }

    let conversationId = startingFresh ? null : activeId;
    try {
      if (!conversationId) {
        conversationId = await createConversation(model);
      }
    } catch (err) {
      if (startingFresh) {
        setActiveId(null);
        setMessages([]);
      } else {
        setMessages((prev) => prev.filter((message) => message.id !== userMsg.id));
      }
      setBusy(false);
      setError(toShihaoError(err, "无法创建会话，请稍后重试。"));
      return;
    }

    await persistMessage(conversationId, "user", userText);
    await runAssistant({ conversationId, history });
  }

  async function regenerate(assistant: StoredMessage) {
    if (!isPersistedConversationId(activeId) || busy) return;
    const idx = messages.findIndex((m) => m.id === assistant.id);
    if (idx < 0) return;
    const history = messages.slice(0, idx).map((m) => ({
      role: m.role,
      content: m.content,
      reasoning: m.reasoning,
      extras: m.extras,
    }));
    setMessages((prev) => prev.slice(0, idx + 1));
    await runAssistant({
      conversationId: activeId,
      history,
      seedAssistant: assistant,
    });
  }

  async function continueLast(assistant: StoredMessage) {
    if (!isPersistedConversationId(activeId) || busy || !deepseekMode) return;
    const history = messages.map((m) => ({
      role: m.role,
      content: m.content,
      reasoning: m.reasoning,
      extras: m.extras,
    }));
    await runAssistant({
      conversationId: activeId,
      history,
      seedAssistant: assistant,
      continueGeneration: true,
    });
  }

  async function submitEdit(userMessage: StoredMessage) {
    if (!isPersistedConversationId(activeId) || busy || !editDraft.trim()) return;
    const idx = messages.findIndex((m) => m.id === userMessage.id);
    if (idx < 0) return;
    const nextContent = editDraft.trim();
    setEditingId(null);
    setMessages((prev) => prev.slice(0, idx));
    await truncateFrom(userMessage.id);
    const history: HistoryMessage[] = [
      ...messages.slice(0, idx).map((m) => ({
        role: m.role,
        content: m.content,
        reasoning: m.reasoning,
        extras: m.extras,
      })),
      { role: "user", content: nextContent },
    ];
    setMessages((prev) => [...prev.slice(0, idx), { id: `local-user-${Date.now()}`, role: "user", content: nextContent }]);
    await persistMessage(activeId, "user", nextContent);
    await runAssistant({ conversationId: activeId, history });
  }

  const suggestions = [
    { title: "解释概念", prompt: "用通俗的话解释一下大模型的上下文窗口是什么。" },
    { title: "写一段文案", prompt: "帮我写一段简短的产品介绍，突出安全与易用。" },
    { title: "排查问题", prompt: "我的 API 请求超时了，帮我列出常见原因和排查步骤。" },
    { title: "总结要点", prompt: "请把下面这段话整理成三条要点：" },
  ] as const;

  const composer = (
    <ChatComposer
      key={showWelcome ? `welcome-${composerNonce}` : `session-${activeId}`}
      value={input}
      onChange={setInput}
      onSubmit={(text) => void sendMessage(text)}
      onStop={stopGeneration}
      busy={busy}
      deepseekMode={deepseekMode}
      options={deepseekOptions}
      onOptionsChange={setDeepseekOptions}
      placeholder={showWelcome ? "给 Shihao 发送消息" : "请输入消息"}
      home={showWelcome}
      model={model}
      models={models}
      onModelChange={setModel}
      autoFocus={showWelcome}
      status={error && !showWelcome ? { type: "error", message: error } : undefined}
    />
  );

  const sessionSideNav = (
    <SideNav
      collapsible={{
        isCollapsed: siderCollapsed,
        onCollapsedChange: setSiderCollapsed,
      }}
      header={
        <SideNavHeading
          heading="Shihao"
          subheading={accountName || accountEmail || "账号与密钥"}
          headingHref="/app"
          icon={<BrandMark size={32} />}
        />
      }
      topContent={
        <Button
          label="开启新对话"
          icon={<PlusIcon width={16} height={16} />}
          variant="secondary"
          width="100%"
          onClick={startNewChat}
        />
      }
      footer={
        <VStack gap={0}>
          <SideNavItem label="密钥" href="/app/keys" icon={<KeyIcon width={16} height={16} />} />
          <SideNavItem label="用量" href="/app/usage" icon={<ChartBarIcon width={16} height={16} />} />
          <SideNavItem
            label="账单"
            href="/app/billing"
            icon={<CreditCardIcon width={16} height={16} />}
          />
          <SideNavItem label="设置" href="/app/account" icon="wrench" />
          <Button
            label="退出登录"
            variant="ghost"
            size="sm"
            width="100%"
            onClick={() => {
              void (async () => {
                await fetch("/api/auth/logout", { method: "POST" });
                localStorage.removeItem("shihao_virtual_key");
                window.location.href = "/";
              })();
            }}
          />
        </VStack>
      }
    >
      {booting ? (
        <SideNavSection title="加载中">
          <Text color="secondary" size="sm">
            加载中…
          </Text>
        </SideNavSection>
      ) : null}
      {!booting && groups.length === 0 ? (
        <SideNavSection title="对话">
          <Text color="secondary" size="sm">
            还没有对话
          </Text>
        </SideNavSection>
      ) : null}
      {groups.map((group) => (
        <SideNavSection key={group.key} title={group.label}>
          {group.sessions.map((session) => (
            <SideNavItem
              key={session.id}
              label={displayConversationTitle(session.title)}
              isSelected={activeId === session.id}
              onClick={() => void openConversation(session.id)}
              actions={
                <IconButton
                  label="删除对话"
                  icon={<TrashIcon width={14} height={14} />}
                  size="sm"
                  variant="ghost"
                  onClick={(event) => {
                    event.stopPropagation();
                    void deleteConversation(session.id);
                  }}
                />
              }
            />
          ))}
        </SideNavSection>
      ))}
    </SideNav>
  );

  const welcomeEmpty = (
    <VStack gap={0} height="100%" width="100%" vAlign="end" hAlign="center" padding={5} paddingBlockEnd={6}>
      <VStack gap={4} hAlign="center" width="100%" maxWidth={720} paddingBlockEnd={4}>
        <Heading level={1} justify="center">
          今天有什么可以帮到你？
        </Heading>
        {error ? <Banner status="error" title={error} /> : null}
        <HStack gap={2} hAlign="center" wrap="wrap">
          {suggestions.map((item) => (
            <Button
              key={item.title}
              label={item.title}
              variant="secondary"
              size="sm"
              isDisabled={busy}
              onClick={() => void sendMessage(item.prompt)}
            />
          ))}
        </HStack>
      </VStack>
    </VStack>
  );

  const dockedComposer = (
    <VStack gap={2} hAlign="stretch" width="100%" maxWidth={720} className="shihao-chat-column">
      {composer}
      <Text size="sm" color="secondary" justify="center">
        内容由 AI 生成，请仔细甄别
      </Text>
    </VStack>
  );

  const messageRows = messages.map((message, index) => {
    const isUser = message.role === "user";
    const isLast = index === messages.length - 1;
    const isStreamingTail = busy && !isUser && isLast;
    const citations = message.extras?.citations?.length
      ? message.extras.citations
      : isStreamingTail
        ? liveCitations
        : [];
    const toolSteps = message.extras?.toolSteps?.length
      ? message.extras.toolSteps
      : isStreamingTail
        ? liveTools
        : [];
    const canContinue =
      deepseekMode &&
      isLast &&
      !busy &&
      !isUser &&
      Boolean(message.content.trim()) &&
      message.extras?.stopReason !== "refusal";

    if (isUser && editingId === message.id) {
      return (
        <ChatMessage key={message.id} sender="user">
          <ChatMessageBubble width="100%" variant="filled" group={index === 0 ? "first" : undefined}>
            <VStack gap={2}>
              <TextArea
                label="编辑消息"
                isLabelHidden
                value={editDraft}
                onChange={setEditDraft}
                rows={4}
                hasAutoFocus
              />
              <HStack gap={2} hAlign="end">
                <Button label="取消" variant="ghost" size="sm" onClick={() => setEditingId(null)} />
                <Button
                  label="发送"
                  variant="primary"
                  size="sm"
                  isDisabled={!editDraft.trim() || busy}
                  onClick={() => void submitEdit(message)}
                />
              </HStack>
            </VStack>
          </ChatMessageBubble>
        </ChatMessage>
      );
    }

    if (isUser) {
      return (
        <ChatMessage key={message.id} sender="user">
          <ChatMessageBubble
            variant="filled"
            metadata={
              !busy ? (
                <MessageActions alwaysShow={isLast}>
                  <ActionButton label="复制" onClick={() => void navigator.clipboard.writeText(message.content)} />
                  <ActionButton
                    label="编辑"
                    disabled={busy}
                    onClick={() => {
                      setEditingId(message.id);
                      setEditDraft(message.content);
                    }}
                  />
                </MessageActions>
              ) : null
            }
          >
            {message.content}
          </ChatMessageBubble>
        </ChatMessage>
      );
    }

    return (
      <ChatMessage key={message.id} sender="assistant">
        <ChatMessageBubble
          variant="ghost"
          width="100%"
          metadata={
            !busy ? (
              <MessageActions alwaysShow={isLast}>
                {message.content ? (
                  <ActionButton label="复制" onClick={() => void navigator.clipboard.writeText(message.content)} />
                ) : null}
                {message.content ? (
                  <ActionButton
                    label={speakingId === message.id ? "停止朗读" : "朗读"}
                    onClick={() => speak(message.id, message.content)}
                  />
                ) : null}
                <ActionButton label="重新生成" disabled={busy} onClick={() => void regenerate(message)} />
                {canContinue ? (
                  <ActionButton
                    label="继续生成"
                    primary
                    disabled={busy}
                    onClick={() => void continueLast(message)}
                  />
                ) : null}
              </MessageActions>
            ) : null
          }
        >
          {message.extras?.stopReason === "refusal" ? (
            <Text>本轮回答被安全审核拒绝。</Text>
          ) : (
            <VStack gap={2}>
              <ReplyTimeline
                reasoning={message.reasoning}
                toolSteps={toolSteps}
                citations={citations}
                streaming={isStreamingTail}
                hasAnswer={Boolean(message.content.trim())}
              />
              {message.content.trim() ? <MarkdownContent content={message.content} /> : null}
              {isStreamingTail && !message.content && !message.reasoning ? (
                <HStack gap={2} vAlign="center">
                  <Spinner size="sm" />
                  <Text size="sm" color="secondary">
                    正在生成…
                  </Text>
                </HStack>
              ) : null}
            </VStack>
          )}
        </ChatMessageBubble>
      </ChatMessage>
    );
  });

  const chatMain = (
    <VStack gap={0} height="100%" minHeight={0}>
      {!showWelcome ? (
        <HStack padding={3} paddingInline={4} vAlign="center" hAlign="center" className="shihao-chat-header">
          {renaming ? (
            <TextInput
              label="对话标题"
              isLabelHidden
              value={titleDraft}
              onChange={setTitleDraft}
              width="100%"
              hasAutoFocus
              onKeyDown={(event) => {
                if (event.key === "Enter") void renameConversation();
                if (event.key === "Escape") setRenaming(false);
              }}
              onBlur={() => void renameConversation()}
            />
          ) : (
            <Button
              label={activeTitle}
              variant="ghost"
              onClick={() => {
                setTitleDraft(activeTitle);
                setRenaming(true);
              }}
            />
          )}
        </HStack>
      ) : null}
      <VStack gap={0} height="100%" minHeight={0}>
        <ChatLayout
          density="balanced"
          emptyState={showWelcome ? welcomeEmpty : undefined}
          composer={dockedComposer}
        >
          {showWelcome ? null : (
            <ChatMessageList isStreaming={busy} align="bottom" density="balanced" gap={3}>
              {messageRows}
            </ChatMessageList>
          )}
        </ChatLayout>
      </VStack>
    </VStack>
  );

  return (
    <AstryxAppShell height="fill" variant="wash" contentPadding={0} sideNav={sessionSideNav}>
      {chatMain}
    </AstryxAppShell>
  );
}