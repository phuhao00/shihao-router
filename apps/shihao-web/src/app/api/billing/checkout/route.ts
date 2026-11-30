import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAccount } from "@/lib/account";
import { prisma } from "@/lib/db";
import { getServerEnv } from "@/lib/env";
import { stripePriceIdForPlan, type PlanId } from "@/lib/plans";
import { getStripe } from "@/lib/stripe";

const bodySchema = z.object({
  plan: z.enum(["pro", "team"]),
});

export async function POST(request: Request) {
  const ctx = await requireAccount();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = bodySchema.parse(await request.json());
    const priceId = stripePriceIdForPlan(body.plan as PlanId);
    if (!priceId) {
      return NextResponse.json({ error: "Stripe price is not configured for this plan" }, { status: 400 });
    }

    const stripe = getStripe();
    const { appUrl } = getServerEnv();

    let customerId = ctx.account.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: ctx.account.email,
        metadata: {
          shihaoAccountId: ctx.account.id,
          litellmUserId: ctx.account.litellmUserId,
        },
      });
      customerId = customer.id;
      await prisma.shihaoAccount.update({
        where: { id: ctx.account.id },
        data: { stripeCustomerId: customerId },
      });
    }

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${appUrl}/app/billing?checkout=success`,
      cancel_url: `${appUrl}/pricing?checkout=cancel`,
      metadata: {
        shihaoAccountId: ctx.account.id,
        plan: body.plan,
      },
      subscription_data: {
        metadata: {
          shihaoAccountId: ctx.account.id,
          plan: body.plan,
        },
      },
    });

    return NextResponse.json({ url: session.url });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Checkout failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
