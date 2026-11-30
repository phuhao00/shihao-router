import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAccount } from "@/lib/account";
import { prisma } from "@/lib/db";
import { PLANS } from "@/lib/plans";
import { sessionFromAccount, setSessionCookie } from "@/lib/session";

export async function GET() {
  const ctx = await requireAccount();
  if (!ctx) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const plan = PLANS[ctx.account.plan];
  return NextResponse.json({
    account: {
      id: ctx.account.id,
      email: ctx.account.email,
      displayName: ctx.account.displayName,
      plan: ctx.account.plan,
      planDetails: plan,
      emailVerified: Boolean(ctx.account.emailVerifiedAt),
      emailVerifiedAt: ctx.account.emailVerifiedAt,
      createdAt: ctx.account.createdAt,
    },
  });
}

const patchSchema = z.object({
  displayName: z.string().trim().min(1).max(64).nullable(),
});

export async function PATCH(request: Request) {
  const ctx = await requireAccount();
  if (!ctx) return NextResponse.json({ error: "未登录" }, { status: 401 });

  try {
    const json = await request.json();
    const body = patchSchema.parse(json);
    const account = await prisma.shihaoAccount.update({
      where: { id: ctx.account.id },
      data: { displayName: body.displayName },
    });
    await setSessionCookie(sessionFromAccount(account));
    return NextResponse.json({
      ok: true,
      account: {
        id: account.id,
        email: account.email,
        displayName: account.displayName,
        emailVerified: Boolean(account.emailVerifiedAt),
        plan: account.plan,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "更新失败";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
