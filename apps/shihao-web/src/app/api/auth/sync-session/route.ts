import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession, sessionFromAccount, setSessionCookie } from "@/lib/session";

export async function POST() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const account = await prisma.shihaoAccount.findUnique({ where: { id: session.accountId } });
  if (!account) {
    return NextResponse.json({ error: "账号不存在" }, { status: 404 });
  }

  await setSessionCookie(sessionFromAccount(account));
  return NextResponse.json({
    ok: true,
    emailVerified: Boolean(account.emailVerifiedAt),
    email: account.email,
  });
}
