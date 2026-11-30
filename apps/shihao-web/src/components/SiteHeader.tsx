"use client";

import { usePathname } from "next/navigation";
import { TopNav } from "@astryxdesign/core/TopNav";
import { Button } from "@astryxdesign/core/Button";
import { Link } from "@astryxdesign/core/Link";
import { HStack } from "@astryxdesign/core/HStack";
import { BrandLockup } from "@/components/BrandMark";

export function SiteHeader({ transparent = false }: { transparent?: boolean }) {
  const pathname = usePathname();

  return (
    <TopNav
      label="站点导航"
      heading={
        <Link href="/" color="inherit">
          <BrandLockup light={transparent} />
        </Link>
      }
      endContent={
        <HStack gap={2} vAlign="center">
          <Button
            label="定价"
            variant="ghost"
            size="sm"
            href="/pricing"
            style={
              pathname === "/pricing"
                ? { fontWeight: 600 }
                : transparent
                  ? { color: "rgba(255,255,255,0.85)" }
                  : undefined
            }
          />
          <Button
            label="登录"
            variant="ghost"
            size="sm"
            href="/login"
            style={transparent ? { color: "rgba(255,255,255,0.85)" } : undefined}
          />
          <Button label="开始使用" variant="primary" size="sm" href="/signup" />
        </HStack>
      }
      style={
        transparent
          ? { background: "transparent", borderBottom: "none", position: "sticky", top: 0, zIndex: 40 }
          : {
              position: "sticky",
              top: 0,
              zIndex: 40,
              backdropFilter: "blur(10px)",
              background: "color-mix(in oklab, var(--color-background-surface) 88%, transparent)",
            }
      }
    />
  );
}
