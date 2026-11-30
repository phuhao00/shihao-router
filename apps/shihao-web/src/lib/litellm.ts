import { getServerEnv } from "@/lib/env";
import type { PlanId } from "@/lib/plans";
import { PLANS } from "@/lib/plans";

type Json = Record<string, unknown>;

async function proxyFetch(path: string, init?: RequestInit): Promise<Response> {
  const { litellmProxyUrl, litellmMasterKey } = getServerEnv();
  return fetch(`${litellmProxyUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${litellmMasterKey}`,
      ...(init?.headers ?? {}),
    },
  });
}

export type CreatedUserResult = {
  userId: string;
  key: string;
};

export async function findLiteLLMUserByEmail(email: string): Promise<string | null> {
  const response = await proxyFetch(`/user/list?user_email=${encodeURIComponent(email)}&page_size=5`);
  if (!response.ok) return null;
  const data = (await response.json()) as { users?: Array<{ user_id?: string; user_email?: string | null }> };
  const users = data.users ?? [];
  const exact = users.find((user) => (user.user_email ?? "").toLowerCase() === email.toLowerCase());
  const userId = exact?.user_id ?? users[0]?.user_id;
  return userId ? String(userId) : null;
}

export async function createLiteLLMUser(input: {
  email: string;
  plan: PlanId;
}): Promise<CreatedUserResult> {
  const plan = PLANS[input.plan];
  const response = await proxyFetch("/user/new", {
    method: "POST",
    body: JSON.stringify({
      user_email: input.email,
      user_id: `shihao_${crypto.randomUUID()}`,
      user_role: "internal_user",
      auto_create_key: true,
      max_budget: plan.maxBudget,
      models: plan.models,
      metadata: { shihao_plan: input.plan, source: "shihao-web" },
    }),
  });

  if (response.ok) {
    const data = (await response.json()) as Json;
    const userId = String(data.user_id ?? "");
    const key = String(data.key ?? data.token ?? "");
    if (!userId || !key) {
      throw new Error("Shihao Router signup returned no user_id/key");
    }
    return { userId, key };
  }

  const text = await response.text();
  const alreadyExists =
    response.status === 409 ||
    text.toLowerCase().includes("already exists") ||
    text.toLowerCase().includes("user with email");
  if (!alreadyExists) {
    throw new Error(`Shihao Router signup failed (${response.status}): ${text}`);
  }

  const existingUserId = await findLiteLLMUserByEmail(input.email);
  if (!existingUserId) {
    throw new Error(`Shihao Router signup failed (${response.status}): ${text}`);
  }

  await updateUserPlan(existingUserId, input.plan);
  const generated = await generateVirtualKey(existingUserId, input.plan, {
    alias: `shihao-chat-${input.plan}`,
  });
  return { userId: existingUserId, key: generated.key };
}

export async function loginLiteLLM(usernames: string[], password: string): Promise<boolean> {
  const { litellmProxyUrl } = getServerEnv();
  for (const username of usernames) {
    const response = await fetch(`${litellmProxyUrl}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ username, password }),
    });
    if (response.ok) return true;
    const v2 = await fetch(`${litellmProxyUrl}/v2/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    if (v2.ok) return true;
  }
  return false;
}

export async function updateUserPlan(litellmUserId: string, plan: PlanId): Promise<void> {
  const def = PLANS[plan];
  const response = await proxyFetch("/user/update", {
    method: "POST",
    body: JSON.stringify({
      user_id: litellmUserId,
      max_budget: def.maxBudget,
      models: def.models,
      metadata: { shihao_plan: plan, source: "shihao-web" },
    }),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Shihao Router plan sync failed (${response.status}): ${text}`);
  }
}

export async function getUserInfo(litellmUserId: string): Promise<{
  spend: number;
  maxBudget: number | null;
  models: string[];
}> {
  const response = await proxyFetch(`/user/info?user_id=${encodeURIComponent(litellmUserId)}`);
  if (!response.ok) {
    return { spend: 0, maxBudget: null, models: [] };
  }
  const data = (await response.json()) as Json;
  const userInfo = (data.user_info ?? data) as Json;
  return {
    spend: Number(userInfo.spend ?? 0),
    maxBudget: userInfo.max_budget == null ? null : Number(userInfo.max_budget),
    models: Array.isArray(userInfo.models) ? userInfo.models.map(String) : [],
  };
}

export type LiteLLMKeySummary = {
  token: string;
  keyName: string;
  keyAlias: string | null;
  spend: number;
  maxBudget: number | null;
  models: string[];
  blocked: boolean;
  createdAt: string | null;
  lastActive: string | null;
  expires: string | null;
  metadata: Record<string, unknown>;
};

export function mapLiteLLMKey(raw: Json): LiteLLMKeySummary {
  const models = Array.isArray(raw.models) ? raw.models.map(String) : [];
  const metadata =
    raw.metadata && typeof raw.metadata === "object" && !Array.isArray(raw.metadata)
      ? (raw.metadata as Record<string, unknown>)
      : {};
  return {
    token: String(raw.token ?? raw.token_id ?? ""),
    keyName: String(raw.key_name ?? "sk-..."),
    keyAlias: raw.key_alias == null || raw.key_alias === "" ? null : String(raw.key_alias),
    spend: Number(raw.spend ?? 0),
    maxBudget: raw.max_budget == null ? null : Number(raw.max_budget),
    models,
    blocked: Boolean(raw.blocked),
    createdAt: raw.created_at == null ? null : String(raw.created_at),
    lastActive: raw.last_active == null ? null : String(raw.last_active),
    expires: raw.expires == null ? null : String(raw.expires),
    metadata,
  };
}

export async function listUserKeys(litellmUserId: string): Promise<LiteLLMKeySummary[]> {
  const params = new URLSearchParams({
    user_id: litellmUserId,
    return_full_object: "true",
    page: "1",
    size: "100",
  });
  const response = await proxyFetch(`/key/list?${params.toString()}`);
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Shihao Router key list failed (${response.status}): ${text}`);
  }
  const data = (await response.json()) as Json;
  const keys = Array.isArray(data.keys) ? data.keys : [];
  return keys
    .filter((item): item is Json => typeof item === "object" && item !== null && !Array.isArray(item))
    .map(mapLiteLLMKey)
    .filter((key) => key.token.length > 0);
}

export type GeneratedKey = {
  key: string;
  token: string;
  keyName: string;
  keyAlias: string | null;
};

export async function generateVirtualKey(
  litellmUserId: string,
  plan: PlanId,
  options?: { alias?: string; duration?: string | null },
): Promise<GeneratedKey> {
  const def = PLANS[plan];
  const alias = options?.alias?.trim() || `shihao-${plan}`;
  const body: Record<string, unknown> = {
    user_id: litellmUserId,
    max_budget: def.maxBudget,
    models: def.models,
    key_alias: alias,
    metadata: { shihao_plan: plan, source: "shihao-web", shihao_managed: true },
  };
  if (options?.duration) {
    body.duration = options.duration;
  }
  const response = await proxyFetch("/key/generate", {
    method: "POST",
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Shihao Router key create failed (${response.status}): ${text}`);
  }
  const data = (await response.json()) as Json;
  const key = String(data.key ?? "");
  const token = String(data.token ?? data.token_id ?? "");
  if (!key) throw new Error("Shihao Router key create returned no key");
  return {
    key,
    token,
    keyName: String(data.key_name ?? `sk-...${key.slice(-4)}`),
    keyAlias: data.key_alias == null ? alias : String(data.key_alias),
  };
}

export async function deleteUserKeys(tokensOrKeys: string[]): Promise<void> {
  if (tokensOrKeys.length === 0) return;
  const response = await proxyFetch("/key/delete", {
    method: "POST",
    body: JSON.stringify({ keys: tokensOrKeys }),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Shihao Router key revoke failed (${response.status}): ${text}`);
  }
}

export async function updateUserKey(input: {
  token: string;
  keyAlias?: string;
  blocked?: boolean;
}): Promise<void> {
  const body: Record<string, unknown> = { key: input.token };
  if (input.keyAlias !== undefined) body.key_alias = input.keyAlias;
  if (input.blocked !== undefined) body.blocked = input.blocked;
  const response = await proxyFetch("/key/update", {
    method: "POST",
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Shihao Router key update failed (${response.status}): ${text}`);
  }
}
