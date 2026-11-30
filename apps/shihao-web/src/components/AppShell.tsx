"use client";

import { usePathname } from "next/navigation";
import { AppShell as AstryxAppShell } from "@astryxdesign/core/AppShell";
import { SideNav, SideNavHeading, SideNavItem } from "@astryxdesign/core/SideNav";
import { Button } from "@astryxdesign/core/Button";
import { BrandMark } from "@/components/BrandMark";

const links = [
  { href: "/app", label: "对话", icon: "search" as const },
  { href: "/app/account", label: "账号", icon: "wrench" as const },
  { href: "/app/keys", label: "API 密钥", icon: "copy" as const },
  { href: "/app/usage", label: "用量", icon: "viewColumns" as const },
  { href: "/app/billing", label: "账单", icon: "calendar" as const },
];

export function AppShell({
  children,
  email,
}: {
  children: React.ReactNode;
  email?: string;
}) {
  const pathname = usePathname();
  const isChat = pathname === "/app";

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    localStorage.removeItem("shihao_virtual_key");
    window.location.href = "/";
  }

  if (isChat) {
    return <>{children}</>;
  }

  return (
    <AstryxAppShell
      height="fill"
      variant="wash"
      contentPadding={0}
      sideNav={
        <SideNav
          collapsible
          header={
            <SideNavHeading
              heading="Shihao"
              subheading={email}
              headingHref="/app"
              icon={<BrandMark size={32} />}
            />
          }
          footer={
            <Button label="退出登录" variant="ghost" size="sm" onClick={() => void logout()} width="100%" />
          }
        >
          {links.map((link) => {
            const isSelected =
              pathname === link.href || (link.href !== "/app" && pathname.startsWith(link.href));
            return (
              <SideNavItem
                key={link.href}
                label={link.label}
                href={link.href}
                icon={link.icon}
                isSelected={isSelected}
              />
            );
          })}
        </SideNav>
      }
    >
      {children}
    </AstryxAppShell>
  );
}
