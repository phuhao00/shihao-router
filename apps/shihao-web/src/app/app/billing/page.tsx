"use client";

import { useEffect, useState } from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Card } from "@astryxdesign/core/Card";
import { Heading, Text } from "@astryxdesign/core/Text";
import { Button } from "@astryxdesign/core/Button";
import { Banner } from "@astryxdesign/core/Banner";
import { Skeleton } from "@astryxdesign/core/Skeleton";

type MePayload = {
  account?: {
    plan: string;
    planDetails?: { name: string; priceLabel: string };
    stripeCustomerId?: string | null;
  };
};

export default function BillingPage() {
  const [data, setData] = useState<MePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    void fetch("/api/me")
      .then((r) => r.json())
      .then((json: MePayload) => setData(json))
      .finally(() => setBooting(false));
  }, []);

  async function openPortal() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/billing/portal", { method: "POST" });
      const json = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !json.url) throw new Error(json.error ?? "账单门户暂不可用");
      window.location.href = json.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "打开失败");
      setLoading(false);
    }
  }

  return (
    <VStack gap={5} padding={6} maxWidth={720} style={{ marginInline: "auto", width: "100%" }}>
      <VStack gap={1}>
        <Heading level={1}>账单</Heading>
        <Text color="secondary">管理 Shihao 订阅与支付信息。</Text>
      </VStack>

      <Card padding={5}>
        {booting ? (
          <VStack gap={3}>
            <Skeleton height={16} width={80} />
            <Skeleton height={36} width={140} />
            <Skeleton height={16} width={72} />
          </VStack>
        ) : (
          <VStack gap={4}>
            <VStack gap={1}>
              <Text size="sm" color="secondary">
                当前套餐
              </Text>
              <Heading level={1}>{data?.account?.planDetails?.name ?? "—"}</Heading>
              <Text color="secondary">{data?.account?.planDetails?.priceLabel}</Text>
            </VStack>
            {error ? <Banner status="error" title={error} /> : null}
            <HStack gap={2} wrap="wrap">
              <Button label="更换套餐" variant="primary" href="/pricing" />
              <Button
                label={loading ? "打开中…" : "打开 Stripe 账单门户"}
                variant="secondary"
                isLoading={loading}
                isDisabled={!data?.account?.stripeCustomerId}
                onClick={() => void openPortal()}
              />
            </HStack>
            {!data?.account?.stripeCustomerId ? (
              <Text size="sm" color="secondary">
                升级一次后会创建 Stripe 客户，即可使用账单门户。
              </Text>
            ) : null}
          </VStack>
        )}
      </Card>
    </VStack>
  );
}
