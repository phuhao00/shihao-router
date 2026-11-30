import { SiteHeader } from "@/components/SiteHeader";
import { VStack } from "@astryxdesign/core/VStack";
import { Heading, Text } from "@astryxdesign/core/Text";
import { Center } from "@astryxdesign/core/Center";

export default function TermsPage() {
  return (
    <VStack gap={0} minHeight="100dvh" style={{ background: "var(--color-background-body)" }}>
      <SiteHeader />
      <Center axis="horizontal" padding={6}>
        <VStack gap={4} width="100%" style={{ maxWidth: 720 }} paddingBlock={8}>
          <Heading level={1}>服务条款</Heading>
          <Text color="secondary">
            这是 Shihao Router 消费端应用的占位条款。使用需遵守你所在组织的政策，以及套餐上配置的额度限制。正式上线前请替换为法务审核通过的版本。
          </Text>
        </VStack>
      </Center>
    </VStack>
  );
}
