import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { encryptSecret, hashSecret } from "@/lib/crypto";
import { getServerEnv } from "@/lib/env";
import { createLiteLLMUser } from "@/lib/litellm";
import { issueAndSendVerification } from "@/lib/authMail";
import { sessionFromAccount, setSessionCookie } from "@/lib/session";

const bodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  displayName: z.string().trim().min(1).max(64).optional(),
});

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const body = bodySchema.parse(json);
    const email = body.email.toLowerCase();

    const existing = await prisma.shihaoAccount.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: "该邮箱已注册" }, { status: 409 });
    }

    const created = await createLiteLLMUser({
      email,
      plan: "free",
    });

    const { sessionSecret } = getServerEnv();
    const account = await prisma.shihaoAccount.create({
      data: {
        email,
        displayName: body.displayName || null,
        passwordHash: await bcrypt.hash(body.password, 10),
        litellmUserId: created.userId,
        plan: "free",
        virtualKeyEnc: encryptSecret(created.key, sessionSecret),
        virtualKeyHash: hashSecret(created.key),
      },
    });

    const mailed = await issueAndSendVerification(account.id, account.email);
    await setSessionCookie(sessionFromAccount(account));

    return NextResponse.json({
      ok: true,
      requiresVerification: true,
      emailSent: mailed.ok,
      emailError: mailed.ok ? undefined : mailed.error,
      account: {
        id: account.id,
        email: account.email,
        plan: account.plan,
        displayName: account.displayName,
        emailVerified: false,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "注册失败";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
