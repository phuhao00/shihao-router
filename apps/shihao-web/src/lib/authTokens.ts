import { randomBytes } from "crypto";
import type { AuthTokenType } from "@prisma/client";
import { hashSecret } from "@/lib/crypto";
import { prisma } from "@/lib/db";

export const VERIFY_TTL_MS = 1000 * 60 * 60 * 24;
export const RESET_TTL_MS = 1000 * 60 * 60;
export const RESEND_COOLDOWN_MS = 1000 * 60;

export function createRawAuthToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashAuthToken(rawToken: string): string {
  return hashSecret(rawToken);
}

export async function issueAuthToken(input: {
  accountId: string;
  type: AuthTokenType;
  ttlMs: number;
}): Promise<string> {
  const rawToken = createRawAuthToken();
  const tokenHash = hashAuthToken(rawToken);
  const expiresAt = new Date(Date.now() + input.ttlMs);

  await prisma.shihaoAuthToken.create({
    data: {
      accountId: input.accountId,
      type: input.type,
      tokenHash,
      expiresAt,
    },
  });

  return rawToken;
}

export type ConsumeAuthTokenResult =
  | { ok: true; accountId: string; tokenId: string }
  | { ok: false; reason: "not_found" | "expired" | "used" };

export async function consumeAuthToken(input: {
  rawToken: string;
  type: AuthTokenType;
}): Promise<ConsumeAuthTokenResult> {
  const tokenHash = hashAuthToken(input.rawToken);
  const row = await prisma.shihaoAuthToken.findFirst({
    where: { tokenHash, type: input.type },
    orderBy: { createdAt: "desc" },
  });

  if (!row) return { ok: false, reason: "not_found" };
  if (row.usedAt) return { ok: false, reason: "used" };
  if (row.expiresAt.getTime() <= Date.now()) return { ok: false, reason: "expired" };

  const updated = await prisma.shihaoAuthToken.updateMany({
    where: { id: row.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (updated.count === 0) return { ok: false, reason: "used" };

  return { ok: true, accountId: row.accountId, tokenId: row.id };
}

export async function invalidateAuthTokens(accountId: string, type: AuthTokenType): Promise<void> {
  await prisma.shihaoAuthToken.updateMany({
    where: { accountId, type, usedAt: null },
    data: { usedAt: new Date() },
  });
}

export async function latestUnusedTokenCreatedAt(
  accountId: string,
  type: AuthTokenType,
): Promise<Date | null> {
  const row = await prisma.shihaoAuthToken.findFirst({
    where: { accountId, type, usedAt: null },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  return row?.createdAt ?? null;
}

export function canResend(lastCreatedAt: Date | null, now = Date.now()): boolean {
  if (!lastCreatedAt) return true;
  return now - lastCreatedAt.getTime() >= RESEND_COOLDOWN_MS;
}
