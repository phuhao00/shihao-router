function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required env var ${name}`);
  }
  return value;
}

export function getServerEnv() {
  return {
    litellmProxyUrl: process.env.LITELLM_PROXY_URL ?? "http://127.0.0.1:4000",
    litellmMasterKey: required("LITELLM_MASTER_KEY"),
    sessionSecret: required("SHIHAO_SESSION_SECRET"),
    appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
    stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? "",
    stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? "",
    resendApiKey: process.env.RESEND_API_KEY ?? "",
    emailFrom: process.env.SHIHAO_EMAIL_FROM ?? "Shihao <onboarding@resend.dev>",
  };
}
