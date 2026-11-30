import { prisma } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";
import { getServerEnv } from "@/lib/env";
import { getSession } from "@/lib/session";

export async function requireAccount() {
  const session = await getSession();
  if (!session) return null;
  const account = await prisma.shihaoAccount.findUnique({ where: { id: session.accountId } });
  if (!account) return null;
  return { session, account };
}

export function decryptVirtualKey(virtualKeyEnc: string): string {
  return decryptSecret(virtualKeyEnc, getServerEnv().sessionSecret);
}
