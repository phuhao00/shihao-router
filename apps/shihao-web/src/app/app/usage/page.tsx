"use client";

import { useEffect, useMemo, useState } from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Card } from "@astryxdesign/core/Card";
import { Heading, Text } from "@astryxdesign/core/Text";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Button } from "@astryxdesign/core/Button";
import { Badge } from "@astryxdesign/core/Badge";
import { Skeleton } from "@astryxdesign/core/Skeleton";

type MePayload = {
  account?: { plan: string; planDetails?: { name: string; maxBudget: number } };
  usage?: { spend: number; maxBudget: number; models: string[] };
};

export default function UsagePage() {
  const [data, setData] = useState<MePayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void fetch("/api/me")
      .then((r) => r.json())
      .then((json: MePayload) => setData(json))
      .finally(() => setLoading(false));
  }, []);

  const spend = data?.usage?.spend ?? 0;
  const maxBudget = data?.usage?.maxBudget ?? 0;
  const pct = maxBudget > 0 ? Math.min(100, Math.round((spend / maxBudget) * 100)) : 0;
  const models = useMemo(
    () => (data?.usage?.models ?? []).filter((m) => !m.endsWith("/*")),
    [data],
  );

  return (
    <VStack gap={5} padding={6} maxWidth={720} style={{ marginInline: "auto", width: "100%" }}>
      <VStack gap={1}>
        <Heading level={1}>用量</Heading>
        <Text color="secondary">查看当前套餐的花费与额度。</Text>
      </VStack>

      <Card padding={5}>
        {loading ? (
          <VStack gap={3}>
            <Skeleton height={28} width={120} />
            <Skeleton height={36} width={180} />
            <Skeleton height={8} width="100%" />
          </VStack>
        ) : (
          <VStack gap={4}>
            <HStack justify="between" vAlign="start" wrap="wrap" gap={4}>
              <VStack gap={1}>
                <Text size="sm" color="secondary">
                  当前套餐
                </Text>
                <Heading level={2}>{data?.account?.planDetails?.name ?? "—"}</Heading>
              </VStack>
              <VStack gap={1} hAlign="end">
                <Text size="sm" color="secondary">
                  本月花费
                </Text>
                <Heading level={2}>
                  ${spend.toFixed(4)}{" "}
                  <Text as="span" size="sm" color="secondary" weight="medium">
                    / ${maxBudget.toFixed(2)}
                  </Text>
                </Heading>
              </VStack>
            </HStack>
            <ProgressBar label={`已使用月额度的 ${pct}%`} value={pct} />
            <HStack justify="between" vAlign="center">
              <Text size="sm" color="secondary">
                已使用月额度的 {pct}%
              </Text>
              <Button label="管理套餐" variant="ghost" size="sm" href="/app/billing" />
            </HStack>
          </VStack>
        )}
      </Card>

      <Card padding={5}>
        <VStack gap={3}>
          <HStack justify="between" vAlign="center">
            <Heading level={3}>可用模型</Heading>
            <Text size="sm" color="secondary">
              {models.length} 个
            </Text>
          </HStack>
          {loading ? (
            <HStack gap={2} wrap="wrap">
              <Skeleton height={28} width={96} />
              <Skeleton height={28} width={112} />
              <Skeleton height={28} width={88} />
            </HStack>
          ) : models.length === 0 ? (
            <Text color="secondary">当前套餐可使用网关全部模型。</Text>
          ) : (
            <HStack gap={2} wrap="wrap">
              {models.map((model) => (
                <Badge key={model} label={model} variant="neutral" />
              ))}
            </HStack>
          )}
        </VStack>
      </Card>
    </VStack>
  );
}
