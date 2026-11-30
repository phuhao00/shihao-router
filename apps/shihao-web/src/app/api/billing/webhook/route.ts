import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { prisma } from "@/lib/db";
import { getServerEnv } from "@/lib/env";
import { updateUserPlan } from "@/lib/litellm";
import { planFromStripePriceId, type PlanId } from "@/lib/plans";
import { getStripe } from "@/lib/stripe";

async function applyPlan(accountId: string, plan: PlanId) {
  const account = await prisma.shihaoAccount.findUnique({ where: { id: accountId } });
  if (!account) return;
  await prisma.shihaoAccount.update({
    where: { id: accountId },
    data: { plan },
  });
  await updateUserPlan(account.litellmUserId, plan);
}

export async function POST(request: Request) {
  const { stripeWebhookSecret } = getServerEnv();
  if (!stripeWebhookSecret) {
    return NextResponse.json({ error: "Webhook secret missing" }, { status: 500 });
  }

  const stripe = getStripe();
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  const rawBody = await request.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, stripeWebhookSecret);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid signature";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const already = await prisma.shihaoStripeEvent.findUnique({ where: { id: event.id } });
  if (already) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const accountId = session.metadata?.shihaoAccountId;
      const plan = (session.metadata?.plan as PlanId | undefined) ?? "pro";
      if (accountId) {
        await applyPlan(accountId, plan === "team" ? "team" : "pro");
      }
    }

    if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
      const subscription = event.data.object as Stripe.Subscription;
      const accountId = subscription.metadata?.shihaoAccountId;
      const priceId = subscription.items.data[0]?.price.id;
      const plan =
        event.type === "customer.subscription.deleted" || subscription.status === "canceled"
          ? "free"
          : planFromStripePriceId(priceId);
      if (accountId) {
        await applyPlan(accountId, plan);
      } else if (subscription.customer) {
        const customerId = String(subscription.customer);
        const account = await prisma.shihaoAccount.findFirst({ where: { stripeCustomerId: customerId } });
        if (account) await applyPlan(account.id, plan);
      }
    }

    await prisma.shihaoStripeEvent.create({
      data: { id: event.id, type: event.type, processed: true },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Webhook failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
