"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Theme } from "@astryxdesign/core/theme";
import { LinkProvider } from "@astryxdesign/core/Link";
import { shihaoTheme } from "../themes/shihao/shihao.js";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <Theme theme={shihaoTheme}>
      <LinkProvider component={Link}>{children}</LinkProvider>
    </Theme>
  );
}
