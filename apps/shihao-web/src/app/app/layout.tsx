import { AppShell } from "@/components/AppShell";
import { getSession } from "@/lib/session";

export default async function ConsumerAppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  return <AppShell email={session?.email}>{children}</AppShell>;
}
