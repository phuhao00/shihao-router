import { NextResponse } from "next/server";
import { z } from "zod";
import { consumeAuthToken } from "@/lib/authTokens";
import { prisma } from "@/lib/db";
import { sessionFromAccount, setSessionCookie } from "@/lib/session";

const bodySchema = z.object({
  token: z.string().min(10),
});

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const body = bodySchema.parse(json);
    const consumed = await consumeAuthToken({ rawToken: body.token, type: "email_verify" });
    if (!consumed.ok) {
      const message =
        consumed.reason === "expired"
          ? "验证链接已过期，请重新发送"
          : consumed.reason === "used"
            ? "验证链接已使用"
            : "验证链接无效";
      return NextResponse.json({ error: message, code: consumed.reason }, { status: 400 });
    }

    const account = await prisma.shihaoAccount.update({
      where: { id: consumed.accountId },
      data: { emailVerifiedAt: new Date() },
    });

    await setSessionCookie(sessionFromAccount(account));

    return NextResponse.json({
      ok: true,
      account: {
        id: account.id,
        email: account.email,
        emailVerified: true,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "验证失败";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
