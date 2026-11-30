"use client";

import { useEffect, useRef } from "react";
import {
  ChatComposer as AstryxChatComposer,
  ChatComposerInput,
  type ChatComposerInputHandle,
} from "@astryxdesign/core/Chat";
import { HStack } from "@astryxdesign/core/HStack";
import { Selector } from "@astryxdesign/core/Selector";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import type { DeepSeekChatOptions } from "@/lib/deepseek";

export function ChatComposer({
  value,
  onChange,
  onSubmit,
  onStop,
  busy,
  deepseekMode,
  options,
  onOptionsChange,
  placeholder,
  model,
  models,
  onModelChange,
  autoFocus = false,
  status,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  onStop: () => void;
  busy: boolean;
  deepseekMode: boolean;
  options: DeepSeekChatOptions;
  onOptionsChange: (next: DeepSeekChatOptions) => void;
  placeholder: string;
  home?: boolean;
  model: string;
  models: string[];
  onModelChange: (model: string) => void;
  autoFocus?: boolean;
  status?: { type: "error" | "warning"; message?: string };
}) {
  const inputRef = useRef<ChatComposerInputHandle>(null);
  const selectableModels = models.filter((m) => !m.endsWith("/*"));

  useEffect(() => {
    if (!autoFocus) return;
    inputRef.current?.focus();
  }, [autoFocus]);

  return (
    <AstryxChatComposer
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      onSubmit={onSubmit}
      onStop={onStop}
      isStopShown={busy}
      isDisabled={false}
      density="balanced"
      elevation="low"
      status={status}
      input={<ChatComposerInput handleRef={inputRef} maxRows={6} />}
      footerActions={
        <HStack gap={2} vAlign="center" wrap="wrap">
          {deepseekMode ? (
            <>
              <ToggleButton
                label="深度思考"
                size="sm"
                isPressed={options.thinking}
                isDisabled={busy}
                onPressedChange={(pressed) =>
                  onOptionsChange({ ...options, thinking: pressed })
                }
              />
              <ToggleButton
                label="智能搜索"
                size="sm"
                icon={<MagnifyingGlassIcon width={14} height={14} />}
                isPressed={options.webTools}
                isDisabled={busy}
                onPressedChange={(pressed) =>
                  onOptionsChange({ ...options, webTools: pressed })
                }
              />
            </>
          ) : null}
          {selectableModels.length > 1 ? (
            <Selector
              label="模型"
              isLabelHidden
              variant="ghost"
              size="sm"
              value={model}
              options={selectableModels}
              onChange={(next) => {
                if (next) onModelChange(next);
              }}
              isDisabled={busy}
            />
          ) : null}
        </HStack>
      }
    />
  );
}
