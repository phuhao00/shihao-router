"use client";

import { useMemo, useState } from "react";
import { AuthShell } from "@/components/AuthShell";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Button } from "@astryxdesign/core/Button";
import { Banner } from "@astryxdesign/core/Banner";
import { VStack } from "@astryxdesign/core/VStack";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";

export default function SignupPage() {
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const strength = useMemo(() => {
    if (password.length >= 12) return { label: "强度高", value: 100, variant: "success" as const };
    if (password.length >= 8) return { label: "可以用", value: 66, variant: "accent" as const };
    if (password.length > 0) return { label: "至少 8 位", value: 33, variant: "error" as const };
    return { label: "至少 8 位字符", value: 0, variant: "neutral" as const };
  }, [password]);

  async function onSubmit() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          displayName: displayName.trim() || undefined,
        }),
      });
      const data = (await response.json()) as { error?: string; emailError?: string };
      if (!response.ok) throw new Error(data.error ?? "注册失败");
      const params = new URLSearchParams({ email });
      if (data.emailError) params.set("mailError", data.emailError);
      window.location.href = `/verify-email?${params.toString()}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : "注册失败");
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="注册"
      subtitle={
        <>
          已有账号？ <Link href="/login">登录</Link>
        </>
      }
      heroTitle="建好你的 Shihao 工作台"
      heroCopy="免费起步，对话与路由开箱即用"
      heroFoot="无需绑卡"
    >
      <VStack gap={4} hAlign="stretch">
        <TextInput
          label="显示名称（可选）"
          value={displayName}
          onChange={setDisplayName}
          autoComplete="nickname"
          size="lg"
          width="100%"
        />
        <TextInput
          label="邮箱"
          type="email"
          value={email}
          onChange={setEmail}
          autoComplete="email"
          size="lg"
          width="100%"
        />
        <VStack gap={2} hAlign="stretch">
          <TextInput
            label="密码"
            type="password"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            size="lg"
            width="100%"
            onEnter={() => void onSubmit()}
          />
          {password.length > 0 ? (
            <VStack gap={1} hAlign="stretch">
              <ProgressBar value={strength.value} label={strength.label} variant={strength.variant} isLabelHidden />
              <Text size="sm" color="secondary">
                {strength.label}
              </Text>
            </VStack>
          ) : (
            <Text size="sm" color="secondary">
              至少 8 位字符
            </Text>
          )}
        </VStack>
        {error ? <Banner status="error" title={error} /> : null}
        <Button
          label={loading ? "创建中…" : "创建账号"}
          variant="primary"
          size="lg"
          width="100%"
          isLoading={loading}
          onClick={() => void onSubmit()}
        />
      </VStack>
    </AuthShell>
  );
}
