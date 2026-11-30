"use client";

import type { ReactNode } from "react";
import { Center } from "@astryxdesign/core/Center";
import { Card } from "@astryxdesign/core/Card";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Heading, Text } from "@astryxdesign/core/Text";
import { Link } from "@astryxdesign/core/Link";
import { BrandMark } from "@/components/BrandMark";

export function AuthShell({
  title,
  subtitle,
  heroTitle,
  heroCopy,
  heroFoot,
  children,
}: {
  title: string;
  subtitle: ReactNode;
  heroTitle: string;
  heroCopy: string;
  heroFoot?: string;
  children: ReactNode;
}) {
  return (
    <Center
      role="main"
      axis="both"
      padding={6}
      minHeight="100dvh"
      style={{
        background:
          "radial-gradient(900px 480px at 12% -8%, color-mix(in oklab, var(--color-accent) 16%, transparent), transparent 62%), var(--color-background-body)",
      }}
    >
      <HStack
        gap={6}
        vAlign="stretch"
        hAlign="center"
        width="100%"
        wrap="wrap"
        style={{ maxWidth: 920 }}
      >
        <VStack
          gap={5}
          padding={6}
          justify="between"
          style={{
            flex: "1 1 280px",
            minWidth: 260,
            maxWidth: 400,
            borderRadius: "var(--radius-container, 16px)",
            background:
              "linear-gradient(160deg, color-mix(in oklab, var(--color-accent) 88%, #1e3a8a), color-mix(in oklab, var(--color-accent) 55%, #0f172a))",
            color: "#fff",
          }}
        >
          <Link href="/" color="inherit">
            <HStack gap={2} vAlign="center">
              <BrandMark size={36} />
              <Text weight="semibold" color="inherit">
                Shihao
              </Text>
            </HStack>
          </Link>
          <VStack gap={3} style={{ paddingInline: 2 }}>
            <Heading level={2} style={{ color: "#fff", margin: 0 }}>
              {heroTitle}
            </Heading>
            <Text color="inherit" style={{ opacity: 0.9, lineHeight: 1.65 }}>
              {heroCopy}
            </Text>
          </VStack>
          <Text size="sm" color="inherit" style={{ opacity: 0.72 }}>
            {heroFoot ?? "Shihao Router"}
          </Text>
        </VStack>

        <Card padding={6} elevation="low" style={{ flex: "1 1 300px", minWidth: 280, maxWidth: 440 }}>
          <VStack gap={5} hAlign="stretch">
            <VStack gap={1}>
              <Heading level={1}>{title}</Heading>
              <Text type="body" color="secondary" size="sm">
                {subtitle}
              </Text>
            </VStack>
            {children}
          </VStack>
        </Card>
      </HStack>
    </Center>
  );
}
