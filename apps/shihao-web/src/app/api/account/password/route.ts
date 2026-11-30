import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { requireAccount } from "@/lib/account";
import { prisma } from "@/lib/db";

const bodySchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
});

export async function POST(request: Request) {
  const ctx = await requireAccount();
  if (!ctx) return NextResponse.json({ error: "未登录" }, { status: 401 });

  try {
    const json = await request.json();
    const body = bodySchema.parse(json);
    const ok = await bcrypt.compare(body.currentPassword, ctx.account.passwordHash);
    if (!ok) {
      return NextResponse.json({ error: "当前密码不正确" }, { status: 400 });
    }
    if (body.currentPassword === body.newPassword) {
      return NextResponse.json({ error: "新密码不能与当前密码相同" }, { status: 400 });
    }

    await prisma.shihaoAccount.update({
      where: { id: ctx.account.id },
      data: { passwordHash: await bcrypt.hash(body.newPassword, 10) },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "修改失败";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
