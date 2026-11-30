import { afterEach, describe, expect, it } from "vitest";
import { planFromStripePriceId } from "@/lib/plans";

describe("planFromStripePriceId", () => {
  afterEach(() => {
    delete process.env.STRIPE_PRICE_PRO;
    delete process.env.STRIPE_PRICE_TEAM;
  });

  it("maps configured Stripe price ids to plans", () => {
    process.env.STRIPE_PRICE_PRO = "price_pro_test";
    process.env.STRIPE_PRICE_TEAM = "price_team_test";
    expect(planFromStripePriceId("price_pro_test")).toBe("pro");
    expect(planFromStripePriceId("price_team_test")).toBe("team");
    expect(planFromStripePriceId("price_other")).toBe("free");
    expect(planFromStripePriceId(null)).toBe("free");
  });
});
