import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret, hashSecret } from "@/lib/crypto";

describe("crypto helpers", () => {
  it("round-trips encrypted secrets", () => {
    const secret = "session-secret-for-tests";
    const encrypted = encryptSecret("sk-test-key", secret);
    expect(decryptSecret(encrypted, secret)).toBe("sk-test-key");
    expect(hashSecret("sk-test-key")).toHaveLength(64);
  });
});
