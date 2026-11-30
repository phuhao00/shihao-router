import { Center } from "@astryxdesign/core/Center";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";

export function BrandMark({ size = 40 }: { size?: number }) {
  return (
    <Center
      aria-hidden
      axis="both"
      width={size}
      height={size}
      style={{
        borderRadius: Math.round(size * 0.28),
        background: "var(--color-accent)",
        color: "var(--color-on-accent, #fff)",
        fontWeight: 700,
        fontSize: Math.max(11, Math.round(size * 0.3)),
        letterSpacing: "-0.02em",
        flexShrink: 0,
        overflow: "hidden",
      }}
    >
      SR
    </Center>
  );
}

export function BrandLockup({ light = false }: { light?: boolean }) {
  return (
    <HStack gap={3} vAlign="center">
      <BrandMark size={36} />
      <Text
        type="body"
        weight="semibold"
        size="lg"
        color={light ? "inherit" : "primary"}
        style={light ? { color: "#fff" } : undefined}
      >
        Shihao Router
      </Text>
    </HStack>
  );
}
