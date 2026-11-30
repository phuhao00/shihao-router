import { SiteHeader } from "@/components/SiteHeader";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Heading, Text } from "@astryxdesign/core/Text";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Center } from "@astryxdesign/core/Center";
import { Badge } from "@astryxdesign/core/Badge";

export default function HomePage() {
  return (
    <VStack
      gap={0}
      minHeight="100dvh"
      style={{
        background:
          "radial-gradient(1000px 520px at 8% -10%, color-mix(in oklab, var(--color-accent) 28%, transparent), transparent 60%), radial-gradient(800px 420px at 100% 0%, color-mix(in oklab, var(--color-accent) 14%, transparent), transparent 55%), linear-gradient(165deg, color-mix(in oklab, var(--color-accent) 72%, #1e3a8a), color-mix(in oklab, var(--color-accent) 42%, #0f172a))",
        color: "#fff",
      }}
    >
      <SiteHeader transparent />
      <Center axis="both" padding={6} style={{ flex: 1, width: "100%" }}>
        <HStack
          gap={8}
          vAlign="center"
          wrap="wrap"
          width="100%"
          style={{ maxWidth: 1100, justifyContent: "space-between" }}
        >
          <VStack gap={5} style={{ flex: "1 1 320px", maxWidth: 560 }}>
            <Text size="sm" weight="medium" color="inherit" style={{ letterSpacing: "0.18em", opacity: 0.75 }}>
              AI GATEWAY
            </Text>
            <Heading level={1} style={{ color: "#fff", fontSize: "clamp(2.5rem, 6vw, 4.25rem)", lineHeight: 1.05 }}>
              Shihao Router
            </Heading>
            <Text size="lg" color="inherit" style={{ opacity: 0.88, maxWidth: 480, lineHeight: 1.65 }}>
              一个入口，对话 OpenAI、Claude、Qwen。账号、密钥与用量都在同一个安全网关里。
            </Text>
            <HStack gap={3} vAlign="center" wrap="wrap">
              <Button label="免费开始" variant="primary" size="lg" href="/signup" />
              <Button
                label="查看定价"
                variant="secondary"
                size="lg"
                href="/pricing"
                style={{
                  background: "rgba(255,255,255,0.14)",
                  color: "#fff",
                  border: "1px solid rgba(255,255,255,0.28)",
                }}
              />
            </HStack>
          </VStack>

          <Card
            padding={5}
            elevation="med"
            style={{
              flex: "1 1 280px",
              maxWidth: 420,
              minHeight: 220,
              overflow: "visible",
              background: "rgba(255,255,255,0.1)",
              border: "1px solid rgba(255,255,255,0.16)",
              color: "#fff",
              backdropFilter: "blur(12px)",
            }}
          >
            <VStack gap={4}>
              <HStack justify="between" vAlign="center">
                <Text size="sm" color="inherit" style={{ opacity: 0.75 }}>
                  Live chat
                </Text>
                <Badge label="qwen-turbo" variant="blue" />
              </HStack>
              <VStack gap={3} hAlign="stretch">
                <VStack
                  gap={0}
                  padding={3}
                  style={{
                    alignSelf: "flex-end",
                    maxWidth: "88%",
                    borderRadius: 14,
                    background: "var(--color-accent)",
                    color: "#fff",
                  }}
                >
                  <Text color="inherit" size="sm">
                    用一句话总结这个 PR。
                  </Text>
                </VStack>
                <VStack
                  gap={0}
                  padding={3}
                  style={{
                    alignSelf: "flex-start",
                    maxWidth: "92%",
                    borderRadius: 14,
                    background: "rgba(255,255,255,0.14)",
                    color: "#fff",
                  }}
                >
                  <Text color="inherit" size="sm">
                    它打通了统一网关，让每个模型都能用一把密钥调用。
                  </Text>
                </VStack>
              </VStack>
            </VStack>
          </Card>
        </HStack>
      </Center>
    </VStack>
  );
}
