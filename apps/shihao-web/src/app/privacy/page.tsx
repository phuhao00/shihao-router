import { SiteHeader } from "@/components/SiteHeader";
import { VStack } from "@astryxdesign/core/VStack";
import { Heading, Text } from "@astryxdesign/core/Text";
import { Center } from "@astryxdesign/core/Center";

export default function PrivacyPage() {
  return (
    <VStack gap={0} minHeight="100dvh" style={{ background: "var(--color-background-body)" }}>
      <SiteHeader />
      <Center axis="horizontal" padding={6}>
        <VStack gap={4} width="100%" style={{ maxWidth: 720 }} paddingBlock={8}>
          <Heading level={1}>隐私政策</Heading>
          <Text color="secondary">
            Shihao Router 会保存账号邮箱、加密后的 API 凭证、对话历史，以及运营消费产品所需的 Stripe 客户标识。正式上线前请替换为法务审核通过的隐私政策。
          </Text>
        </VStack>
      </Center>
    </VStack>
  );
}
