"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Card } from "@astryxdesign/core/Card";
import { Heading, Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Button } from "@astryxdesign/core/Button";
import { Banner } from "@astryxdesign/core/Banner";
import { Badge } from "@astryxdesign/core/Badge";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { toShihaoError } from "@/lib/shihaoError";

type KeyRow = {
  token: string;
  keyName: string;
  keyAlias: string | null;
  spend: number;
  maxBudget: number | null;
  models: string[];
  blocked: boolean;
  createdAt: string | null;
  lastActive: string | null;
  expires: string | null;
  isChatKey?: boolean;
};

type CreatedKey = {
  key: string;
  keyName: string;
  keyAlias: string | null;
  proxyUrl: string;
};

const EXPIRY_PRESETS = [
  { value: "", label: "永久有效" },
  { value: "7d", label: "7 天" },
  { value: "30d", label: "30 天" },
  { value: "90d", label: "90 天" },
] as const;

function formatDate(value: string | null): string {
  if (!value) return "暂无";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "暂无";
  return date.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function relativeActive(value: string | null): string {
  if (!value) return "还没用过";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "还没用过";
  const minutes = Math.max(0, Math.round((Date.now() - date.getTime()) / 60000));
  if (minutes < 1) return "刚刚用过";
  if (minutes < 60) return `${minutes} 分钟前用过`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} 小时前用过`;
  return `${Math.round(hours / 24)} 天前用过`;
}

export default function KeysPage() {
  const [keys, setKeys] = useState<KeyRow[]>([]);
  const [proxyUrl, setProxyUrl] = useState("http://127.0.0.1:4000");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [alias, setAlias] = useState("");
  const [duration, setDuration] = useState("");
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<CreatedKey | null>(null);
  const [busyToken, setBusyToken] = useState<string | null>(null);
  const [revealedChatKey, setRevealedChatKey] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showExample, setShowExample] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<{ token: string; name: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/keys");
      const data = (await response.json()) as {
        keys?: KeyRow[];
        proxyUrl?: string;
        error?: string;
      };
      if (!response.ok) throw new Error(data.error ?? "加载失败");
      setKeys(data.keys ?? []);
      if (data.proxyUrl) setProxyUrl(data.proxyUrl);
    } catch (err) {
      setError(toShihaoError(err, "无法加载密钥列表"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const chatKeys = useMemo(() => keys.filter((key) => key.isChatKey), [keys]);
  const appKeys = useMemo(() => keys.filter((key) => !key.isChatKey), [keys]);

  const curlExample = useMemo(() => {
    const sampleKey = created?.key ?? revealedChatKey ?? "sk-你的密钥";
    return `curl ${proxyUrl}/v1/chat/completions \\
  -H "Authorization: Bearer ${sampleKey}" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"qwen-turbo","messages":[{"role":"user","content":"你好"}]}'`;
  }, [created, revealedChatKey, proxyUrl]);

  async function copyText(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      window.setTimeout(() => setCopied((curr) => (curr === label ? null : curr)), 1500);
    } catch {
      setError("复制失败，请手动选中复制");
    }
  }

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    if (!alias.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const response = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alias: alias.trim(),
          duration: duration.trim() || null,
        }),
      });
      const data = (await response.json()) as CreatedKey & { error?: string };
      if (!response.ok) throw new Error(data.error ?? "创建失败");
      setCreated({
        key: data.key,
        keyName: data.keyName,
        keyAlias: data.keyAlias,
        proxyUrl: data.proxyUrl,
      });
      setAlias("");
      setDuration("");
      setShowCreate(false);
      await load();
    } catch (err) {
      setError(toShihaoError(err, "创建密钥失败"));
    } finally {
      setCreating(false);
    }
  }

  async function revoke(token: string) {
    setBusyToken(token);
    setError(null);
    try {
      const response = await fetch("/api/keys", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = (await response.json()) as {
        error?: string;
        chatKeyRotated?: boolean;
        rotatedChatKey?: string | null;
      };
      if (!response.ok) throw new Error(data.error ?? "删除失败");
      if (data.chatKeyRotated && data.rotatedChatKey) {
        localStorage.setItem("shihao_virtual_key", data.rotatedChatKey);
        setRevealedChatKey(data.rotatedChatKey);
        setCreated({
          key: data.rotatedChatKey,
          keyName: `sk-...${data.rotatedChatKey.slice(-4)}`,
          keyAlias: "网页对话密钥（已轮换）",
          proxyUrl,
        });
      }
      if (revealedChatKey) setRevealedChatKey(null);
      await load();
    } catch (err) {
      setError(toShihaoError(err, "删除密钥失败"));
    } finally {
      setBusyToken(null);
      setRevokeTarget(null);
    }
  }

  async function toggleBlock(key: KeyRow) {
    setBusyToken(key.token);
    setError(null);
    try {
      const response = await fetch("/api/keys", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: key.token, blocked: !key.blocked }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "更新失败");
      await load();
    } catch (err) {
      setError(toShihaoError(err, "更新密钥状态失败"));
    } finally {
      setBusyToken(null);
    }
  }

  async function revealChatKey() {
    setError(null);
    try {
      const response = await fetch("/api/keys/reveal", { method: "POST" });
      const data = (await response.json()) as { key?: string; error?: string };
      if (!response.ok || !data.key) throw new Error(data.error ?? "显示失败");
      setRevealedChatKey(data.key);
      localStorage.setItem("shihao_virtual_key", data.key);
    } catch (err) {
      setError(toShihaoError(err, "无法显示对话密钥"));
    }
  }

  function keyTitle(key: KeyRow): string {
    if (key.isChatKey) return "网页对话专用";
    return key.keyAlias || key.keyName || "未命名密钥";
  }

  return (
    <VStack gap={5} padding={6} maxWidth={720} style={{ marginInline: "auto", width: "100%" }}>
      <HStack justify="between" vAlign="start" wrap="wrap" gap={4}>
        <VStack gap={1}>
          <Heading level={1}>API 密钥</Heading>
          <Text color="secondary">给应用开一把钥匙即可调用 Shihao 网关。完整密钥只显示一次，请立刻保存。</Text>
        </VStack>
        <Button label="新建密钥" variant="primary" onClick={() => setShowCreate(true)} />
      </HStack>

      {error ? <Banner status="error" title={error} /> : null}

      {created ? (
        <Card padding={5}>
          <VStack gap={3}>
            <HStack justify="between" vAlign="start" wrap="wrap" gap={3}>
              <VStack gap={1}>
                <Heading level={3}>
                  {created.keyAlias ?? "新密钥"} 已创建
                </Heading>
                <Text color="secondary" size="sm">
                  关闭后就看不到完整内容了，建议先复制到密码管理器。
                </Text>
              </VStack>
              <Button label="我已保存" variant="ghost" onClick={() => setCreated(null)} />
            </HStack>
            <HStack gap={2} vAlign="center" wrap="wrap">
              <CodeBlock code={created.key} hasCopyButton={false} width="100%" />
              <Button
                label={copied === "created" ? "已复制" : "复制密钥"}
                variant="primary"
                onClick={() => void copyText("created", created.key)}
              />
            </HStack>
          </VStack>
        </Card>
      ) : null}

      {showCreate ? (
        <form onSubmit={onCreate}>
          <Card padding={5}>
            <VStack gap={4}>
            <HStack justify="between" vAlign="start" wrap="wrap" gap={3}>
              <VStack gap={1}>
                <Heading level={3}>新建一把密钥</Heading>
                <Text color="secondary" size="sm">
                  起个好认的名字，比如「后台服务」「本地调试」。
                </Text>
              </VStack>
              <Button label="取消" variant="ghost" type="button" onClick={() => setShowCreate(false)} />
            </HStack>
            <TextInput
              label="名称"
              placeholder="例如：后台服务"
              value={alias}
              onChange={(value) => setAlias(value.slice(0, 80))}
              isRequired
              hasAutoFocus
            />
            <VStack gap={2}>
              <Text size="sm" color="secondary">
                有效期
              </Text>
              <HStack gap={2} wrap="wrap">
                {EXPIRY_PRESETS.map((preset) => (
                  <Button
                    key={preset.label}
                    label={preset.label}
                    type="button"
                    variant={duration === preset.value ? "primary" : "secondary"}
                    size="sm"
                    onClick={() => setDuration(preset.value)}
                  />
                ))}
              </HStack>
            </VStack>
            <HStack gap={2} wrap="wrap">
              <Button
                label={creating ? "创建中…" : "创建并显示密钥"}
                variant="primary"
                type="submit"
                isLoading={creating}
                isDisabled={creating || !alias.trim()}
              />
              <Button label="先不建了" variant="secondary" type="button" onClick={() => setShowCreate(false)} />
            </HStack>
            </VStack>
          </Card>
        </form>
      ) : null}

      <Card padding={5}>
        <VStack gap={4}>
          <HStack justify="between" vAlign="start" wrap="wrap" gap={3}>
            <VStack gap={1}>
              <Heading level={3}>网页对话密钥</Heading>
              <Text color="secondary" size="sm">
                网页聊天自动使用，一般不用管。
              </Text>
            </VStack>
            <Button label="刷新" variant="ghost" onClick={() => void load()} isDisabled={loading} />
          </HStack>
          {loading ? (
            <Skeleton height={72} width="100%" />
          ) : chatKeys.length === 0 ? (
            <Text color="secondary" size="sm">
              还没有对话密钥，登录后会自动准备好。
            </Text>
          ) : (
            <VStack gap={3}>
              {chatKeys.map((key) => (
                <VStack key={key.token} gap={3}>
                  <HStack justify="between" vAlign="start" wrap="wrap" gap={3}>
                    <VStack gap={2}>
                      <HStack gap={2} vAlign="center" wrap="wrap">
                        <Text weight="semibold">{keyTitle(key)}</Text>
                        <Badge label="自动托管" variant="blue" />
                        {key.blocked ? <Badge label="已暂停" variant="orange" /> : null}
                      </HStack>
                      <Text color="secondary" size="sm">
                        {key.keyName} · {relativeActive(key.lastActive)} · 花费 ${key.spend.toFixed(4)}
                      </Text>
                    </VStack>
                    <HStack gap={2} wrap="wrap">
                      <Button
                        label={revealedChatKey ? "重新显示" : "显示密钥"}
                        variant="secondary"
                        onClick={() => void revealChatKey()}
                      />
                      <Button
                        label={key.blocked ? "恢复使用" : "暂时停用"}
                        variant="secondary"
                        isLoading={busyToken === key.token}
                        isDisabled={busyToken === key.token}
                        onClick={() => void toggleBlock(key)}
                      />
                    </HStack>
                  </HStack>
                  {revealedChatKey ? (
                    <HStack gap={2} vAlign="center" wrap="wrap">
                      <CodeBlock code={revealedChatKey} hasCopyButton={false} width="100%" />
                      <Button
                        label={copied === "chat" ? "已复制" : "复制"}
                        variant="primary"
                        onClick={() => void copyText("chat", revealedChatKey)}
                      />
                    </HStack>
                  ) : null}
                </VStack>
              ))}
            </VStack>
          )}
        </VStack>
      </Card>

      <Card padding={5}>
        <VStack gap={4}>
          <HStack justify="between" vAlign="start" wrap="wrap" gap={3}>
            <VStack gap={1}>
              <Heading level={3}>应用密钥</Heading>
              <Text color="secondary" size="sm">
                放进后端、脚本或第三方工具里用。
              </Text>
            </VStack>
            {!showCreate ? (
              <Button label="再建一把" variant="secondary" onClick={() => setShowCreate(true)} />
            ) : null}
          </HStack>

          {loading ? (
            <VStack gap={2}>
              <Skeleton height={72} width="100%" />
              <Skeleton height={72} width="100%" />
            </VStack>
          ) : appKeys.length === 0 ? (
            <EmptyState
              title="还没有应用密钥"
              description="点下方按钮，一分钟就能接到你的项目里。"
              actions={
                <Button label="创建第一把密钥" variant="primary" onClick={() => setShowCreate(true)} />
              }
            />
          ) : (
            <VStack gap={3}>
              {appKeys.map((key) => (
                <VStack key={key.token} gap={2}>
                  <HStack justify="between" vAlign="start" wrap="wrap" gap={3}>
                    <VStack gap={2}>
                      <HStack gap={2} vAlign="center" wrap="wrap">
                        <Text weight="semibold">{keyTitle(key)}</Text>
                        <Badge label={key.keyName} variant="neutral" />
                        {key.blocked ? (
                          <Badge label="已暂停" variant="orange" />
                        ) : (
                          <Badge label="可用" variant="green" />
                        )}
                      </HStack>
                      <Text color="secondary" size="sm">
                        创建于 {formatDate(key.createdAt)} · {relativeActive(key.lastActive)}
                      </Text>
                      <Text color="secondary" size="sm">
                        花费 ${key.spend.toFixed(4)}
                        {key.maxBudget != null ? ` / 上限 $${key.maxBudget.toFixed(2)}` : ""}
                        {key.expires ? ` · ${formatDate(key.expires)} 到期` : " · 永久有效"}
                      </Text>
                    </VStack>
                    <HStack gap={2} wrap="wrap">
                      <Button
                        label={key.blocked ? "恢复使用" : "暂时停用"}
                        variant="secondary"
                        isLoading={busyToken === key.token}
                        isDisabled={busyToken === key.token}
                        onClick={() => void toggleBlock(key)}
                      />
                      <Button
                        label="删除"
                        variant="destructive"
                        isDisabled={busyToken === key.token}
                        onClick={() => setRevokeTarget({ token: key.token, name: keyTitle(key) })}
                      />
                    </HStack>
                  </HStack>
                </VStack>
              ))}
            </VStack>
          )}
        </VStack>
      </Card>

      <Card padding={5}>
        <VStack gap={4}>
          <HStack justify="between" vAlign="start" wrap="wrap" gap={3}>
            <VStack gap={1}>
              <Heading level={3}>怎么接到我的项目？</Heading>
              <Text color="secondary" size="sm">
                网关地址{" "}
                <Text type="code" as="span">
                  {proxyUrl}
                </Text>
              </Text>
            </VStack>
            <Button
              label={showExample ? "收起" : "展开示例"}
              variant="ghost"
              size="sm"
              onClick={() => setShowExample((v) => !v)}
            />
          </HStack>
          {showExample ? (
            <VStack gap={3}>
              <CodeBlock code={curlExample} language="shell" hasCopyButton={false} width="100%" />
              <HStack gap={2} wrap="wrap">
                <Button
                  label={copied === "curl" ? "已复制" : "复制示例命令"}
                  variant="secondary"
                  onClick={() => void copyText("curl", curlExample)}
                />
                <Button
                  label={copied === "base" ? "已复制" : "只复制网关地址"}
                  variant="ghost"
                  onClick={() => void copyText("base", proxyUrl)}
                />
              </HStack>
            </VStack>
          ) : null}
        </VStack>
      </Card>

      <AlertDialog
        isOpen={revokeTarget !== null}
        onOpenChange={(open) => {
          if (!open && busyToken === null) setRevokeTarget(null);
        }}
        title={revokeTarget ? `确定删除「${revokeTarget.name}」？` : ""}
        description="使用这把密钥的应用会立刻失效。"
        actionLabel="删除"
        cancelLabel="取消"
        onAction={() => {
          if (revokeTarget) void revoke(revokeTarget.token);
        }}
        isActionLoading={revokeTarget !== null && busyToken === revokeTarget.token}
      />
    </VStack>
  );
}