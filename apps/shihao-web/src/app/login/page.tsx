"use client";

import { useState } from "react";
import { AuthShell } from "@/components/AuthShell";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Button } from "@astryxdesign/core/Button";
import { Banner } from "@astryxdesign/core/Banner";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await response.json()) as {
        error?: string;
        code?: string;
        virtualKey?: string;
        email?: string;
      };
      if (response.status === 403 && data.code === "email_unverified") {
        const target = data.email || email;
        window.location.href = `/verify-email?email=${encodeURIComponent(target)}`;
        return;
      }
      if (!response.ok) throw new Error(data.error ?? "登录失败");
      if (data.virtualKey) localStorage.setItem("shihao_virtual_key", data.virtualKey);
      const next = new URLSearchParams(window.location.search).get("next") ?? "/app";
      window.location.href = next;
    } catch (err) {
      setError(err instanceof Error ? err.message : "登录失败");
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="登录"
      subtitle={
        <>
          还没有账号？ <Link href="/signup">注册</Link>
        </>
      }
      heroTitle="欢迎回来"
      heroCopy="继续你的对话、用量与账单，都在同一个 Shihao 账号里。"
      heroFoot="AI Gateway"
    >
      <VStack gap={4} hAlign="stretch">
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
            autoComplete="current-password"
            size="lg"
            width="100%"
            onEnter={() => void onSubmit()}
          />
          <HStack justify="end">
            <Link href="/forgot-password" size="sm">
              忘记密码？
            </Link>
          </HStack>
        </VStack>
        {error ? <Banner status="error" title={error} /> : null}
        <Button
          label={loading ? "登录中…" : "登录"}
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
