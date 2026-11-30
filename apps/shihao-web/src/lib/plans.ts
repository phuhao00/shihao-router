export type PlanId = "free" | "pro" | "team";

export type PlanDefinition = {
  id: PlanId;
  name: string;
  priceLabel: string;
  description: string;
  maxBudget: number;
  models: string[];
  features: string[];
  stripePriceEnv?: "STRIPE_PRICE_PRO" | "STRIPE_PRICE_TEAM";
};

export const DEEPSEEK_CHAT_MODELS = [
  "deepseek-flash",
  "deepseek-v4-flash",
  "deepseek-v4-pro",
  "deepseek-chat",
  "deepseek-reasoner",
  "deepseek/*",
] as const;

export const QWEN_CHAT_MODELS = [
  "qwen-turbo",
  "qwen-flash",
  "qwen-plus",
  "qwen-plus-latest",
  "qwen-max",
  "qwen-coder",
  "qwen-turbo-latest",
  "qwen3-30b-a3b",
  "qwen3-coder-flash",
  "qwen3-coder-plus",
  "qwen3-max",
  "qwen3-max-preview",
  "qwen3-next-80b-a3b-instruct",
  "qwen3-next-80b-a3b-thinking",
  "qwen3-vl-plus",
  "qwen3-vl-32b-instruct",
  "qwen3-vl-32b-thinking",
  "qwen3-vl-235b-a22b-instruct",
  "qwen3-vl-235b-a22b-thinking",
  "qwen3.5-plus",
  "qwen3.7-plus",
  "qwen3.7-max",
  "qwen3.8-flash",
  "qwen3.8-max",
  "qwen3.8-omni-flash",
  "qwen4-max",
  "dashscope/*",
  "qwen_ai_platform/*",
  "qwencloud/*",
] as const;

export const PLANS: Record<PlanId, PlanDefinition> = {
  free: {
    id: "free",
    name: "Free",
    priceLabel: "$0",
    description: "Try Shihao Router with a starter budget.",
    maxBudget: 5,
    models: ["deepseek-flash", "qwen-turbo", "qwen-flash"],
    features: ["流式对话", "对话历史", "起步额度 $5", "统一模型路由"],
  },
  pro: {
    id: "pro",
    name: "Pro",
    priceLabel: "$29/mo",
    description: "More models and higher spend for daily work.",
    maxBudget: 100,
    models: [
      ...DEEPSEEK_CHAT_MODELS,
      ...QWEN_CHAT_MODELS,
      "anthropic-haiku-4-5",
      "anthropic-sonnet-4-5",
      "anthropic-sonnet-4-6",
      "gpt-5.5",
      "gpt-6-luna",
    ],
    features: ["包含 Free 全部能力", "更多模型可选", "月额度 $100", "优先路由"],
    stripePriceEnv: "STRIPE_PRICE_PRO",
  },
  team: {
    id: "team",
    name: "Team",
    priceLabel: "$99/mo",
    description: "Highest limits for teams that ship on AI.",
    maxBudget: 500,
    models: [],
    features: ["包含 Pro 全部能力", "网关全部模型", "月额度 $500", "共享账单入口"],
    stripePriceEnv: "STRIPE_PRICE_TEAM",
  },
};

export function planFromStripePriceId(priceId: string | null | undefined): PlanId {
  if (!priceId) return "free";
  if (priceId === process.env.STRIPE_PRICE_PRO) return "pro";
  if (priceId === process.env.STRIPE_PRICE_TEAM) return "team";
  return "free";
}

export function stripePriceIdForPlan(plan: PlanId): string | null {
  const def = PLANS[plan];
  if (!def.stripePriceEnv) return null;
  return process.env[def.stripePriceEnv] ?? null;
}
