import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { getServerEnv } from "@/lib/env";

export const SESSION_COOKIE = "shihao_session";

export type SessionPayload = {
  accountId: string;
  email: string;
  litellmUserId: string;
  emailVerified: boolean;
};

function secretKey() {
  return new TextEncoder().encode(getServerEnv().sessionSecret);
}

export async function createSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    accountId: payload.accountId,
    email: payload.email,
    litellmUserId: payload.litellmUserId,
    emailVerified: payload.emailVerified,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("14d")
    .sign(secretKey());
}

export async function readSessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (
      typeof payload.accountId !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.litellmUserId !== "string"
    ) {
      return null;
    }
    return {
      accountId: payload.accountId,
      email: payload.email,
      litellmUserId: payload.litellmUserId,
      emailVerified: payload.emailVerified === true,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await createSessionToken(payload);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export async function getSession(): Promise<SessionPayload | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return readSessionToken(token);
}

export function sessionFromAccount(account: {
  id: string;
  email: string;
  litellmUserId: string;
  emailVerifiedAt: Date | null;
}): SessionPayload {
  return {
    accountId: account.id,
    email: account.email,
    litellmUserId: account.litellmUserId,
    emailVerified: Boolean(account.emailVerifiedAt),
  };
}
