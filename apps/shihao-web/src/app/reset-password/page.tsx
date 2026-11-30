"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Button } from "@astryxdesign/core/Button";
import { Banner } from "@astryxdesign/core/Banner";
import { VStack } from "@astryxdesign/core/VStack";
import { Skeleton } from "@astryxdesign/core/Skeleton";

function ResetPasswordForm() {
  const search = useSearchParams();
  const token = search.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const canSubmit = useMemo(
    () => Boolean(token) && password.length >= 8 && password === confirm,
    [token, password, confirm],
  );

  async function onSubmit() {
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "重置失败");
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "重置失败");
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <VStack gap={4} hAlign="stretch">
        <Banner status="warning" title="缺少重置令牌。请从邮件中的链接打开，或重新申请。" />
        <Button label="重新申请" variant="primary" href="/forgot-password" width="100%" />
      </VStack>
    );
  }

  if (done) {
    return (
      <VStack gap={4} hAlign="stretch">
        <Banner status="success" title="密码已更新，请使用新密码登录。" />
        <Button label="去登录" variant="primary" href="/login" width="100%" />
      </VStack>
    );
  }

  return (
    <VStack gap={4} hAlign="stretch">
      <TextInput
        label="新密码"
        type="password"
        value={password}
        onChange={setPassword}
        autoComplete="new-password"
        size="lg"
        width="100%"
        description="至少 8 位"
      />
      <TextInput
        label="确认新密码"
        type="password"
        value={confirm}
        onChange={setConfirm}
        autoComplete="new-password"
        size="lg"
        width="100%"
        onEnter={() => void onSubmit()}
        status={
          password && confirm && password !== confirm
            ? { type: "error", message: "两次输入的密码不一致" }
            : undefined
        }
      />
      {error ? <Banner status="error" title={error} /> : null}
      <Button
        label={loading ? "保存中…" : "更新密码"}
        variant="primary"
        size="lg"
        width="100%"
        isLoading={loading}
        isDisabled={!canSubmit}
        onClick={() => void onSubmit()}
      />
    </VStack>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell
      title="重置密码"
      subtitle="设置一个至少 8 位的新密码。"
      heroTitle="设置新密码"
      heroCopy="完成后即可用新密码登录 Shihao。"
    >
      <Suspense fallback={<Skeleton height={160} width="100%" />}>
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
