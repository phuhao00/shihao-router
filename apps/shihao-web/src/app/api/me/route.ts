import { NextResponse } from "next/server";
import { decryptVirtualKey, requireAccount } from "@/lib/account";
import { getUserInfo, updateUserPlan } from "@/lib/litellm";
import { PLANS } from "@/lib/plans";
export async function GET() {
  const ctx = await requireAccount();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const plan = PLANS[ctx.account.plan];
  try {
    await updateUserPlan(ctx.account.litellmUserId, ctx.account.plan);
  } catch {
    // Keep serving /me even if gateway sync is briefly unavailable.
  }

  const info = await getUserInfo(ctx.account.litellmUserId);
  let virtualKey = "";
  try {
    virtualKey = decryptVirtualKey(ctx.account.virtualKeyEnc);
  } catch {
    virtualKey = "";
  }

  const models = plan.models.length > 0 ? plan.models : info.models;

  return NextResponse.json({
    account: {
      id: ctx.account.id,
      email: ctx.account.email,
      displayName: ctx.account.displayName,
      plan: ctx.account.plan,
      planDetails: plan,
      stripeCustomerId: ctx.account.stripeCustomerId,
      emailVerified: Boolean(ctx.account.emailVerifiedAt),
      emailVerifiedAt: ctx.account.emailVerifiedAt,
    },
    usage: {
      spend: info.spend,
      maxBudget: info.maxBudget ?? plan.maxBudget,
      models,
    },
    virtualKey,
  });
}
