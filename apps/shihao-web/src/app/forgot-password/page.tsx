"use client";

import { useState } from "react";
import { AuthShell } from "@/components/AuthShell";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Button } from "@astryxdesign/core/Button";
import { Banner } from "@astryxdesign/core/Banner";
import { VStack } from "@astryxdesign/core/VStack";
import { Text } from "@astryxdesign/core/Text";
import { Link } from "@astryxdesign/core/Link";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "发送失败");
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "发送失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="忘记密码"
      subtitle="输入注册邮箱，我们会发送重置链接。"
      heroTitle="找回你的账号"
      heroCopy="用邮箱重置密码，几分钟就能回到 Shihao。"
    >
      {done ? (
        <VStack gap={4} hAlign="stretch">
          <Banner
            status="success"
            title="如果该邮箱已注册，我们已发送重置邮件。请检查收件箱与垃圾箱。"
          />
          <Button label="返回登录" variant="primary" href="/login" width="100%" />
        </VStack>
      ) : (
        <VStack gap={4} hAlign="stretch">
          <TextInput
            label="邮箱"
            type="email"
            value={email}
            onChange={setEmail}
            autoComplete="email"
            size="lg"
            width="100%"
            onEnter={() => void onSubmit()}
          />
          {error ? <Banner status="error" title={error} /> : null}
          <Button
            label={loading ? "发送中…" : "发送重置邮件"}
            variant="primary"
            size="lg"
            width="100%"
            isLoading={loading}
            onClick={() => void onSubmit()}
          />
          <Text size="sm" color="secondary" style={{ textAlign: "center" }}>
            <Link href="/login">返回登录</Link>
          </Text>
        </VStack>
      )}
    </AuthShell>
  );
}
