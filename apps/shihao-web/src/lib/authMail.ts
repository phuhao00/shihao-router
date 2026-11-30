import {
  RESET_TTL_MS,
  VERIFY_TTL_MS,
  canResend,
  invalidateAuthTokens,
  issueAuthToken,
  latestUnusedTokenCreatedAt,
} from "@/lib/authTokens";
import { sendPasswordResetEmail, sendVerificationEmail } from "@/lib/email";

export async function issueAndSendVerification(accountId: string, email: string) {
  const last = await latestUnusedTokenCreatedAt(accountId, "email_verify");
  if (!canResend(last)) {
    return { ok: false as const, error: "发送过于频繁，请稍后再试", code: "rate_limited" as const };
  }
  await invalidateAuthTokens(accountId, "email_verify");
  const rawToken = await issueAuthToken({
    accountId,
    type: "email_verify",
    ttlMs: VERIFY_TTL_MS,
  });
  const sent = await sendVerificationEmail(email, rawToken);
  if (!sent.ok) {
    return { ok: false as const, error: sent.error, code: "email_failed" as const };
  }
  return { ok: true as const, skipped: sent.skipped };
}

export async function issueAndSendPasswordReset(accountId: string, email: string) {
  const last = await latestUnusedTokenCreatedAt(accountId, "password_reset");
  if (!canResend(last)) {
    return { ok: false as const, error: "发送过于频繁，请稍后再试", code: "rate_limited" as const };
  }
  await invalidateAuthTokens(accountId, "password_reset");
  const rawToken = await issueAuthToken({
    accountId,
    type: "password_reset",
    ttlMs: RESET_TTL_MS,
  });
  const sent = await sendPasswordResetEmail(email, rawToken);
  if (!sent.ok) {
    return { ok: false as const, error: sent.error, code: "email_failed" as const };
  }
  return { ok: true as const, skipped: sent.skipped };
}
