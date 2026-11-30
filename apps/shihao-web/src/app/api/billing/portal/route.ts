import { NextResponse } from "next/server";
import { requireAccount } from "@/lib/account";
import { getServerEnv } from "@/lib/env";
import { getStripe } from "@/lib/stripe";

export async function POST() {
  const ctx = await requireAccount();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!ctx.account.stripeCustomerId) {
    return NextResponse.json({ error: "No Stripe customer on this account yet" }, { status: 400 });
  }

  try {
    const stripe = getStripe();
    const { appUrl } = getServerEnv();
    const session = await stripe.billingPortal.sessions.create({
      customer: ctx.account.stripeCustomerId,
      return_url: `${appUrl}/app/billing`,
    });
    return NextResponse.json({ url: session.url });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Portal failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
