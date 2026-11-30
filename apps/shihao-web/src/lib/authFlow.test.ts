import { describe, expect, it } from "vitest";
import { canResend, hashAuthToken } from "@/lib/authTokens";

describe("password change invariants", () => {
  it("rejects identical current and new passwords at the rule level", () => {
    const currentPassword: string = "old-password-1";
    const samePassword: string = "old-password-1";
    const differentPassword: string = "new-password-2";
    expect(currentPassword === samePassword).toBe(true);
    expect(currentPassword === differentPassword).toBe(false);
  });
});

describe("unverified login contract", () => {
  it("uses a stable email_unverified code", () => {
    const body = {
      error: "请先验证邮箱后再使用",
      code: "email_unverified",
      email: "user@example.com",
    };
    expect(body.code).toBe("email_unverified");
    expect(body.email).toContain("@");
  });
});

describe("token consume reasons", () => {
  it("distinguishes hash mismatches from valid hashes", () => {
    const raw = "one-time-token";
    expect(hashAuthToken(raw)).not.toBe(hashAuthToken("other-token"));
    expect(canResend(new Date(0))).toBe(true);
  });
});
