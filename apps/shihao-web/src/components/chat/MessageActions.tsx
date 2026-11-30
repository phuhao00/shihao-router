"use client";

import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";

export function MessageActions({
  alwaysShow,
  children,
}: {
  alwaysShow?: boolean;
  children: React.ReactNode;
}) {
  return (
    <HStack
      gap={1}
      vAlign="center"
      wrap="wrap"
      className="shihao-message-actions"
      data-dimmed={alwaysShow ? undefined : "true"}
    >
      {children}
    </HStack>
  );
}

export function ActionButton({
  label,
  onClick,
  disabled,
  primary,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <Button
      label={label}
      size="sm"
      variant={primary ? "primary" : "ghost"}
      onClick={onClick}
      isDisabled={disabled}
    />
  );
}
