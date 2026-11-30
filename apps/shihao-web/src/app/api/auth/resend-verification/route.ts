import { NextResponse } from "next/server";
import { z } from "zod";
import { issueAndSendVerification } from "@/lib/authMail";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";

const bodySchema = z.object({
  email: z.string().email().optional(),
});

export async function POST(request: Request) {
  try {
    const json = (await request.json().catch(() => ({}))) as unknown;
    const body = bodySchema.parse(json ?? {});
    const session = await getSession();

    const email = (body.email || session?.email || "").toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "请提供邮箱" }, { status: 400 });
    }

    const account = await prisma.shihaoAccount.findUnique({ where: { email } });
    if (!account) {
      return NextResponse.json({ ok: true });
    }
    if (account.emailVerifiedAt) {
      return NextResponse.json({ ok: true, alreadyVerified: true });
    }

    const mailed = await issueAndSendVerification(account.id, account.email);
    if (!mailed.ok) {
      const status = mailed.code === "rate_limited" ? 429 : 500;
      return NextResponse.json({ error: mailed.error, code: mailed.code }, { status });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "发送失败";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
