"use client";

import { useEffect, useState } from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Card } from "@astryxdesign/core/Card";
import { Heading, Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Button } from "@astryxdesign/core/Button";
import { Banner } from "@astryxdesign/core/Banner";
import { Badge } from "@astryxdesign/core/Badge";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Center } from "@astryxdesign/core/Center";

type AccountPayload = {
  id: string;
  email: string;
  displayName: string | null;
  plan: string;
  planDetails?: { name: string; priceLabel: string; description: string };
  emailVerified: boolean;
  createdAt?: string;
};

export default function AccountPage() {
  const [account, setAccount] = useState<AccountPayload | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [resending, setResending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const response = await fetch("/api/account");
      if (response.status === 401) {
        window.location.href = "/login";
        return;
      }
      const data = (await response.json()) as { account?: AccountPayload; error?: string };
      if (!response.ok || !data.account) {
        setError(data.error ?? "加载失败");
        setLoading(false);
        return;
      }
      setAccount(data.account);
      setDisplayName(data.account.displayName ?? "");
      setLoading(false);
    }
    void load();
  }, []);

  async function saveProfile() {
    setSavingProfile(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: displayName.trim() || null }),
      });
      const data = (await response.json()) as { error?: string; account?: AccountPayload };
      if (!response.ok) throw new Error(data.error ?? "保存失败");
      if (data.account) setAccount((prev) => (prev ? { ...prev, ...data.account } : data.account!));
      setMessage("资料已更新");
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSavingProfile(false);
    }
  }

  async function changePassword() {
    if (newPassword !== confirmPassword) {
      setError("两次输入的新密码不一致");
      return;
    }
    setSavingPassword(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "修改失败");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setMessage("密码已更新");
    } catch (err) {
      setError(err instanceof Error ? err.message : "修改失败");
    } finally {
      setSavingPassword(false);
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    localStorage.removeItem("shihao_virtual_key");
    window.location.href = "/";
  }

  async function resendVerification() {
    if (!account?.email) return;
    setResending(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: account.email }),
      });
      const data = (await response.json()) as { error?: string; alreadyVerified?: boolean };
      if (!response.ok) throw new Error(data.error ?? "发送失败");
      if (data.alreadyVerified) {
        setAccount((prev) => (prev ? { ...prev, emailVerified: true } : prev));
        setMessage("邮箱已验证");
      } else {
        setMessage("验证邮件已发送，请检查收件箱");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "发送失败");
    } finally {
      setResending(false);
    }
  }

  if (loading) {
    return (
      <Center axis="both" minHeight="60vh">
        <HStack gap={2} vAlign="center">
          <Spinner />
          <Text color="secondary">加载账号…</Text>
        </HStack>
      </Center>
    );
  }

  return (
    <VStack gap={5} padding={6} maxWidth={720} style={{ marginInline: "auto", width: "100%" }}>
      <VStack gap={1}>
        <Heading level={1}>账号</Heading>
        <Text color="secondary">管理资料、密码与订阅入口。</Text>
      </VStack>

      {error ? <Banner status="error" title={error} /> : null}
      {message ? <Banner status="success" title={message} /> : null}

      <Card padding={5}>
        <VStack gap={4}>
          <Heading level={3}>账号信息</Heading>
          <VStack gap={1}>
            <Text size="sm" color="secondary">
              邮箱
            </Text>
            <Text weight="medium">{account?.email}</Text>
            <HStack gap={2} vAlign="center">
              <Badge
                label={account?.emailVerified ? "邮箱已验证" : "邮箱未验证"}
                variant={account?.emailVerified ? "green" : "orange"}
              />
              {!account?.emailVerified ? (
                <Button
                  label={resending ? "发送中…" : "重发验证邮件"}
                  variant="ghost"
                  size="sm"
                  isLoading={resending}
                  onClick={() => void resendVerification()}
                />
              ) : null}
            </HStack>
          </VStack>
          <VStack gap={1}>
            <Text size="sm" color="secondary">
              套餐
            </Text>
            <Text weight="medium">
              {account?.planDetails?.name ?? account?.plan} · {account?.planDetails?.priceLabel}
            </Text>
            {account?.planDetails?.description ? (
              <Text size="sm" color="secondary">
                {account.planDetails.description}
              </Text>
            ) : null}
          </VStack>
        </VStack>
      </Card>

      <Card padding={5}>
        <VStack gap={4}>
          <Heading level={3}>显示名称</Heading>
          <TextInput label="显示名称" value={displayName} onChange={setDisplayName} placeholder="怎么称呼你" />
          <Button
            label={savingProfile ? "保存中…" : "保存资料"}
            variant="primary"
            isLoading={savingProfile}
            onClick={() => void saveProfile()}
          />
        </VStack>
      </Card>

      <Card padding={5}>
        <VStack gap={4}>
          <Heading level={3}>修改密码</Heading>
          <TextInput
            label="当前密码"
            type="password"
            value={currentPassword}
            onChange={setCurrentPassword}
            autoComplete="current-password"
            isRequired
          />
          <TextInput
            label="新密码"
            type="password"
            value={newPassword}
            onChange={setNewPassword}
            autoComplete="new-password"
            description="至少 8 位"
            isRequired
          />
          <TextInput
            label="确认新密码"
            type="password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            autoComplete="new-password"
            isRequired
          />
          <Button
            label={savingPassword ? "更新中…" : "更新密码"}
            variant="secondary"
            isLoading={savingPassword}
            onClick={() => void changePassword()}
          />
        </VStack>
      </Card>

      <Card padding={5}>
        <VStack gap={3}>
          <Heading level={3}>快捷入口</Heading>
          <HStack gap={2} wrap="wrap">
            <Button label="API 密钥" variant="secondary" href="/app/keys" />
            <Button label="用量" variant="secondary" href="/app/usage" />
            <Button label="账单" variant="secondary" href="/app/billing" />
            <Button label="返回对话" variant="secondary" href="/app" />
          </HStack>
        </VStack>
      </Card>

      <Button label="退出登录" variant="destructive" onClick={() => void logout()} />
    </VStack>
  );
}
