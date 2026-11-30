"use client";

import { useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Grid } from "@astryxdesign/core/Grid";
import { Card } from "@astryxdesign/core/Card";
import { Heading, Text } from "@astryxdesign/core/Text";
import { Button } from "@astryxdesign/core/Button";
import { Banner } from "@astryxdesign/core/Banner";
import { Badge } from "@astryxdesign/core/Badge";
import { Center } from "@astryxdesign/core/Center";
import { PLANS, type PlanId } from "@/lib/plans";

export default function PricingPage() {
  const [loading, setLoading] = useState<PlanId | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function startCheckout(plan: "pro" | "team") {
    setLoading(plan);
    setError(null);
    try {
      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) {
        if (response.status === 401) {
          window.location.href = `/login?next=/pricing`;
          return;
        }
        throw new Error(data.error ?? "Checkout failed");
      }
      window.location.href = data.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed");
      setLoading(null);
    }
  }

  return (
    <VStack gap={0} minHeight="100dvh" style={{ background: "var(--color-background-body)" }}>
      <SiteHeader />
      <Center axis="horizontal" padding={6}>
        <VStack gap={8} width="100%" style={{ maxWidth: 1100 }} paddingBlock={8}>
          <VStack gap={2} hAlign="center">
            <Heading level={1}>定价</Heading>
            <Text color="secondary" justify="center">
              免费起步，需要更多模型与额度时再升级。
            </Text>
          </VStack>

          {error ? <Banner status="error" title={error} /> : null}

          <Grid columns={{ minWidth: 280, max: 3 }} gap={5}>
            {(Object.keys(PLANS) as PlanId[]).map((id) => {
              const plan = PLANS[id];
              const featured = id === "pro";
              return (
                <Card
                  key={id}
                  padding={6}
                  elevation={featured ? "med" : "low"}
                  style={
                    featured
                      ? {
                          background:
                            "linear-gradient(165deg, color-mix(in oklab, var(--color-accent) 88%, #1e3a8a), color-mix(in oklab, var(--color-accent) 55%, #0f172a))",
                          color: "#fff",
                          border: "none",
                          transform: "translateY(-4px)",
                        }
                      : undefined
                  }
                >
                  <VStack gap={4} height="100%" justify="between">
                    <VStack gap={3}>
                      <HStack gap={2} vAlign="center">
                        <Heading level={2} style={featured ? { color: "#fff" } : undefined}>
                          {plan.name}
                        </Heading>
                        {featured ? <Badge label="热门" variant="blue" /> : null}
                      </HStack>
                      <Heading level={1} style={featured ? { color: "#fff" } : undefined}>
                        {plan.priceLabel}
                      </Heading>
                      <Text color={featured ? "inherit" : "secondary"} style={featured ? { opacity: 0.85 } : undefined}>
                        {plan.description}
                      </Text>
                      <VStack gap={2} as="ul" style={{ listStyle: "none", padding: 0, margin: 0 }}>
                        {plan.features.map((feature) => (
                          <HStack key={feature} gap={2} vAlign="start" as="li">
                            <Text color={featured ? "inherit" : "accent"} weight="bold">
                              ✓
                            </Text>
                            <Text color={featured ? "inherit" : "primary"} style={featured ? { opacity: 0.92 } : undefined}>
                              {feature}
                            </Text>
                          </HStack>
                        ))}
                      </VStack>
                    </VStack>
                    {id === "free" ? (
                      <Button label="免费开始" variant={featured ? "primary" : "secondary"} href="/signup" width="100%" />
                    ) : (
                      <Button
                        label={loading === id ? "跳转中…" : `升级到 ${plan.name}`}
                        variant="primary"
                        width="100%"
                        isLoading={loading === id}
                        onClick={() => void startCheckout(id)}
                      />
                    )}
                  </VStack>
                </Card>
              );
            })}
          </Grid>
        </VStack>
      </Center>
    </VStack>
  );
}
