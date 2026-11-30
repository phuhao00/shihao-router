"use client";

import { useEffect, useState } from "react";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import { MarkdownContent } from "@/components/chat/MarkdownContent";
import type { DeepSeekCitation, DeepSeekToolStep } from "@/lib/deepseek";

export function ReplyTimeline({
  reasoning,
  toolSteps,
  citations,
  streaming,
  hasAnswer,
}: {
  reasoning?: string | null;
  toolSteps: DeepSeekToolStep[];
  citations: DeepSeekCitation[];
  streaming: boolean;
  hasAnswer: boolean;
}) {
  const [open, setOpen] = useState(true);
  const [userToggled, setUserToggled] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const thinkingActive = streaming && Boolean(reasoning) && !hasAnswer;
  const hasTimeline = Boolean(reasoning?.trim()) || toolSteps.length > 0;

  useEffect(() => {
    if (!thinkingActive) return;
    const started = Date.now();
    const timer = window.setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [thinkingActive]);

  useEffect(() => {
    if (userToggled) return;
    if (streaming && !hasAnswer) {
      setOpen(true);
      return;
    }
    if (hasAnswer) setOpen(false);
  }, [streaming, hasAnswer, userToggled]);

  if (!hasTimeline) return null;

  const title = (() => {
    if (streaming && !hasAnswer) {
      const last = toolSteps[toolSteps.length - 1];
      if (last?.name === "deepseek_read_url") return "正在阅读网页…";
      if (last) return "搜索中...";
      if (reasoning) return `正在思考…${elapsed > 0 ? ` ${elapsed}s` : ""}`;
      return "正在准备…";
    }
    if (reasoning) return "已深度思考";
    const pages = toolSteps.reduce((n, s) => n + s.results.length, 0) || toolSteps.length;
    if (toolSteps.length) return pages === 1 ? "已阅读 1 个网页" : `已阅读 ${pages} 个网页`;
    return "过程";
  })();

  return (
    <Collapsible
      isOpen={open}
      onOpenChange={(next) => {
        setUserToggled(true);
        setOpen(next);
      }}
      trigger={
        <Text weight="semibold" size="sm">
          {title}
        </Text>
      }
    >
      <VStack gap={3} padding={2}>
        {reasoning?.trim() ? (
          <VStack gap={1}>
            <Text size="sm" color="secondary">
              推理
            </Text>
            <MarkdownContent content={reasoning} />
          </VStack>
        ) : null}

        {toolSteps.map((step) => (
          <VStack key={step.id || `${step.name}-${step.action}`} gap={2}>
            <Text size="sm" color="secondary">
              {step.name === "deepseek_read_url" ? "阅读链接" : "联网搜索"}
              {step.kind ? ` · ${step.kind}` : ""}
              {step.queries.length > 0 ? ` · ${step.queries.join(" / ")}` : ""}
            </Text>
            {step.url ? (
              <Token label={step.url} href={step.url} size="sm" />
            ) : null}
            {step.results.length > 0 ? (
              <HStack gap={2} wrap="wrap">
                {step.results.slice(0, 6).map((hit) => (
                  <Token
                    key={hit.url}
                    label={hit.title || hit.siteName || hit.url}
                    href={hit.url}
                    size="sm"
                    description={hit.siteName || hit.url}
                  />
                ))}
              </HStack>
            ) : null}
          </VStack>
        ))}

        {citations.length > 0 ? (
          <HStack gap={2} wrap="wrap">
            {citations.map((citation, index) => (
              <Token
                key={`${citation.url}-${index}`}
                label={`[${index + 1}] ${citation.title || citation.url}`}
                href={citation.url}
                size="sm"
              />
            ))}
          </HStack>
        ) : null}
      </VStack>
    </Collapsible>
  );
}
