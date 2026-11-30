import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { encryptSecret, hashSecret } from "@/lib/crypto";
import { getServerEnv } from "@/lib/env";
import { decryptVirtualKey } from "@/lib/account";
import { generateVirtualKey } from "@/lib/litellm";
import { sessionFromAccount, setSessionCookie } from "@/lib/session";

const bodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const body = bodySchema.parse(json);
    const email = body.email.toLowerCase();

    const account = await prisma.shihaoAccount.findUnique({ where: { email } });
    if (!account) {
      return NextResponse.json({ error: "邮箱或密码不正确" }, { status: 401 });
    }

    const ok = await bcrypt.compare(body.password, account.passwordHash);
    if (!ok) {
      return NextResponse.json({ error: "邮箱或密码不正确" }, { status: 401 });
    }

    if (!account.emailVerifiedAt) {
      await setSessionCookie(sessionFromAccount(account));
      return NextResponse.json(
        {
          error: "请先验证邮箱后再使用",
          code: "email_unverified",
          email: account.email,
        },
        { status: 403 },
      );
    }

    let virtualKey: string;
    try {
      virtualKey = decryptVirtualKey(account.virtualKeyEnc);
    } catch {
      const generated = await generateVirtualKey(account.litellmUserId, account.plan, {
        alias: `shihao-chat-${account.plan}`,
      });
      virtualKey = generated.key;
      const { sessionSecret } = getServerEnv();
      await prisma.shihaoAccount.update({
        where: { id: account.id },
        data: {
          virtualKeyEnc: encryptSecret(virtualKey, sessionSecret),
          virtualKeyHash: hashSecret(virtualKey),
        },
      });
    }

    await setSessionCookie(sessionFromAccount(account));

    return NextResponse.json({
      ok: true,
      account: {
        id: account.id,
        email: account.email,
        plan: account.plan,
        displayName: account.displayName,
        emailVerified: true,
      },
      virtualKey,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "登录失败";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
