import { NextResponse } from "next/server";
import { z } from "zod";
import { issueAndSendPasswordReset } from "@/lib/authMail";
import { prisma } from "@/lib/db";

const bodySchema = z.object({
  email: z.string().email(),
});

const GENERIC = { ok: true, message: "如果该邮箱已注册，我们已发送重置邮件" };

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const body = bodySchema.parse(json);
    const email = body.email.toLowerCase();

    const account = await prisma.shihaoAccount.findUnique({ where: { email } });
    if (!account) {
      return NextResponse.json(GENERIC);
    }

    const mailed = await issueAndSendPasswordReset(account.id, account.email);
    if (!mailed.ok && mailed.code === "rate_limited") {
      return NextResponse.json({ error: mailed.error, code: mailed.code }, { status: 429 });
    }

    return NextResponse.json(GENERIC);
  } catch (error) {
    const message = error instanceof Error ? error.message : "请求失败";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
