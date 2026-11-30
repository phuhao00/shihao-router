import { describe, expect, it } from "vitest";
import { createSessionToken, readSessionToken, sessionFromAccount } from "@/lib/session";

describe("session payload", () => {
  it("marks verified accounts in the cookie payload", () => {
    const verified = sessionFromAccount({
      id: "acc_1",
      email: "a@example.com",
      litellmUserId: "u_1",
      emailVerifiedAt: new Date("2026-01-01T00:00:00.000Z"),
    });
    expect(verified.emailVerified).toBe(true);

    const unverified = sessionFromAccount({
      id: "acc_2",
      email: "b@example.com",
      litellmUserId: "u_2",
      emailVerifiedAt: null,
    });
    expect(unverified.emailVerified).toBe(false);
  });

  it("round-trips emailVerified through jwt", async () => {
    process.env.SHIHAO_SESSION_SECRET = process.env.SHIHAO_SESSION_SECRET || "test-session-secret-for-vitest";
    process.env.LITELLM_MASTER_KEY = process.env.LITELLM_MASTER_KEY || "test-master-key";
    const token = await createSessionToken({
      accountId: "acc_1",
      email: "a@example.com",
      litellmUserId: "u_1",
      emailVerified: true,
    });
    const payload = await readSessionToken(token);
    expect(payload).toEqual({
      accountId: "acc_1",
      email: "a@example.com",
      litellmUserId: "u_1",
      emailVerified: true,
    });

    const unverifiedToken = await createSessionToken({
      accountId: "acc_2",
      email: "b@example.com",
      litellmUserId: "u_2",
      emailVerified: false,
    });
    const unverified = await readSessionToken(unverifiedToken);
    expect(unverified?.emailVerified).toBe(false);
  });
});
