"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Button } from "@astryxdesign/core/Button";
import { Banner } from "@astryxdesign/core/Banner";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { Link } from "@astryxdesign/core/Link";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Spinner } from "@astryxdesign/core/Spinner";

function VerifyEmailInner() {
  const search = useSearchParams();
  const token = search.get("token");
  const emailParam = search.get("email") ?? "";
  const mailError = search.get("mailError");
  const [email, setEmail] = useState(emailParam);
  const [status, setStatus] = useState<"idle" | "verifying" | "ok" | "error">(
    token ? "verifying" : "idle",
  );
  const [message, setMessage] = useState<string | null>(mailError);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      if (!token) {
        try {
          const sync = await fetch("/api/auth/sync-session", { method: "POST" });
          if (sync.ok) {
            const data = (await sync.json()) as { emailVerified?: boolean; email?: string };
            if (data.email) setEmail(data.email);
            if (data.emailVerified) {
              if (!cancelled) {
                setStatus("ok");
                window.location.href = search.get("next") ?? "/app";
              }
              return;
            }
          }
        } catch {
          // stay on page for manual resend
        }
        return;
      }

      try {
        const response = await fetch("/api/auth/verify-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const data = (await response.json()) as { error?: string };
        if (cancelled) return;
        if (!response.ok) {
          setStatus("error");
          setMessage(data.error ?? "验证失败");
          return;
        }
        setStatus("ok");
        const next = search.get("next") ?? "/app";
        window.location.href = next;
      } catch (err) {
        if (cancelled) return;
        setStatus("error");
        setMessage(err instanceof Error ? err.message : "验证失败");
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [token, search]);

  async function resend() {
    if (!email.trim()) {
      setMessage("请填写邮箱");
      return;
    }
    setResending(true);
    setMessage(null);
    try {
      const response = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = (await response.json()) as { error?: string; alreadyVerified?: boolean };
      if (!response.ok) throw new Error(data.error ?? "发送失败");
      if (data.alreadyVerified) {
        window.location.href = "/login";
        return;
      }
      setMessage("验证邮件已发送，请检查收件箱。");
      setStatus("idle");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "发送失败");
      setStatus("error");
    } finally {
      setResending(false);
    }
  }

  return (
    <VStack gap={4} hAlign="stretch">
      {status === "verifying" ? (
        <HStack gap={2} vAlign="center">
          <Spinner size="sm" />
          <Text color="secondary">正在验证邮箱…</Text>
        </HStack>
      ) : null}
      {status === "ok" ? <Text>验证成功，正在跳转…</Text> : null}
      {status !== "verifying" && status !== "ok" ? (
        <>
          <Text color="secondary">
            我们已向你的邮箱发送验证链接。打开邮件中的链接即可继续使用 Shihao。
          </Text>
          <TextInput
            label="邮箱"
            type="email"
            value={email}
            onChange={setEmail}
            placeholder="you@example.com"
            size="lg"
          />
          {message ? (
            <Banner
              status={status === "error" || mailError ? "error" : "success"}
              title={message}
            />
          ) : null}
          <Button
            label={resending ? "发送中…" : "重新发送验证邮件"}
            variant="primary"
            size="lg"
            width="100%"
            isLoading={resending}
            onClick={() => void resend()}
          />
          <Text size="sm" color="secondary" style={{ textAlign: "center" }}>
            <Link href="/login">返回登录</Link>
          </Text>
        </>
      ) : null}
    </VStack>
  );
}

export default function VerifyEmailPage() {
  return (
    <AuthShell
      title="验证邮箱"
      subtitle="完成验证后即可进入对话与控制台。"
      heroTitle="验证你的邮箱"
      heroCopy="点开邮件里的链接，就能开始使用 Shihao。"
    >
      <Suspense fallback={<Skeleton height={160} width="100%" />}>
        <VerifyEmailInner />
      </Suspense>
    </AuthShell>
  );
}
