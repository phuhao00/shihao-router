import { describe, expect, it } from "vitest";

/**
 * Documents the webhook idempotency contract used by /api/billing/webhook:
 * a Stripe event id is stored once; repeats are treated as duplicates.
 */
function shouldProcessEvent(seenIds: Set<string>, eventId: string): boolean {
  if (seenIds.has(eventId)) return false;
  seenIds.add(eventId);
  return true;
}

describe("webhook idempotency", () => {
  it("processes the first delivery and skips duplicates", () => {
    const seen = new Set<string>();
    expect(shouldProcessEvent(seen, "evt_1")).toBe(true);
    expect(shouldProcessEvent(seen, "evt_1")).toBe(false);
    expect(shouldProcessEvent(seen, "evt_2")).toBe(true);
  });
});
