export function getPublicProxyUrl(): string {
  return process.env.NEXT_PUBLIC_LITELLM_PROXY_URL ?? "http://127.0.0.1:4000";
}
