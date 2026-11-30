import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { consumeAuthToken, invalidateAuthTokens } from "@/lib/authTokens";
import { prisma } from "@/lib/db";
import { clearSessionCookie } from "@/lib/session";

const bodySchema = z.object({
  token: z.string().min(10),
  password: z.string().min(8),
});

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const body = bodySchema.parse(json);
    const consumed = await consumeAuthToken({ rawToken: body.token, type: "password_reset" });
    if (!consumed.ok) {
      const message =
        consumed.reason === "expired"
          ? "重置链接已过期，请重新申请"
          : consumed.reason === "used"
            ? "重置链接已使用"
            : "重置链接无效";
      return NextResponse.json({ error: message, code: consumed.reason }, { status: 400 });
    }

    await prisma.shihaoAccount.update({
      where: { id: consumed.accountId },
      data: { passwordHash: await bcrypt.hash(body.password, 10) },
    });
    await invalidateAuthTokens(consumed.accountId, "password_reset");
    await clearSessionCookie();

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "重置失败";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
