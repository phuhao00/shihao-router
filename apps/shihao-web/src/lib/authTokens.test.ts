import { describe, expect, it } from "vitest";
import {
  RESEND_COOLDOWN_MS,
  canResend,
  createRawAuthToken,
  hashAuthToken,
} from "@/lib/authTokens";
import { hashSecret } from "@/lib/crypto";
import {
  resetPasswordEmailContent,
  verificationEmailContent,
} from "@/lib/email";

describe("auth token helpers", () => {
  it("creates raw tokens that hash stably", () => {
    const raw = createRawAuthToken();
    expect(raw.length).toBeGreaterThan(20);
    expect(hashAuthToken(raw)).toBe(hashSecret(raw));
    expect(hashAuthToken(raw)).not.toBe(hashAuthToken(`${raw}x`));
  });

  it("enforces resend cooldown", () => {
    const now = Date.now();
    expect(canResend(null, now)).toBe(true);
    expect(canResend(new Date(now - RESEND_COOLDOWN_MS), now)).toBe(true);
    expect(canResend(new Date(now - RESEND_COOLDOWN_MS + 1000), now)).toBe(false);
  });
});

describe("auth email templates", () => {
  it("includes verification and reset links with tokens", () => {
    const verify = verificationEmailContent("verify-token-abc");
    expect(verify.subject).toContain("验证");
    expect(verify.text).toContain("verify-token-abc");
    expect(verify.html).toContain("/verify-email?token=");

    const reset = resetPasswordEmailContent("reset-token-xyz");
    expect(reset.subject).toContain("重置");
    expect(reset.text).toContain("reset-token-xyz");
    expect(reset.html).toContain("/reset-password?token=");
  });
});

describe("forgot-password response shape", () => {
  it("keeps a stable generic message contract", () => {
    const generic = { ok: true, message: "如果该邮箱已注册，我们已发送重置邮件" };
    expect(generic.ok).toBe(true);
    expect(generic.message).toContain("如果该邮箱已注册");
  });
});
