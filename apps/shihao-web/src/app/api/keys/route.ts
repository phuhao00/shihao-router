import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAccount } from "@/lib/account";
import { encryptSecret, hashSecret } from "@/lib/crypto";
import { getServerEnv } from "@/lib/env";
import {
  deleteUserKeys,
  generateVirtualKey,
  listUserKeys,
  updateUserKey,
} from "@/lib/litellm";
import { prisma } from "@/lib/db";
import { toShihaoError } from "@/lib/shihaoError";

export async function GET() {
  const ctx = await requireAccount();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const keys = await listUserKeys(ctx.account.litellmUserId);
    const { litellmProxyUrl } = getServerEnv();
    return NextResponse.json({
      keys: keys.map((key) => ({
        ...key,
        isChatKey: key.token === ctx.account.virtualKeyHash,
      })),
      chatKeyTokenHash: ctx.account.virtualKeyHash,
      proxyUrl: litellmProxyUrl,
    });
  } catch (error) {
    return NextResponse.json({ error: toShihaoError(error, "无法加载 API Key") }, { status: 502 });
  }
}

const createSchema = z.object({
  alias: z.string().trim().min(1).max(80),
  duration: z.string().trim().min(1).max(20).optional().nullable(),
});

export async function POST(request: Request) {
  const ctx = await requireAccount();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = createSchema.parse(await request.json());
    const generated = await generateVirtualKey(ctx.account.litellmUserId, ctx.account.plan, {
      alias: body.alias,
      duration: body.duration ?? null,
    });
    const { litellmProxyUrl } = getServerEnv();
    return NextResponse.json({
      key: generated.key,
      token: generated.token || hashSecret(generated.key),
      keyName: generated.keyName,
      keyAlias: generated.keyAlias,
      proxyUrl: litellmProxyUrl,
    });
  } catch (error) {
    return NextResponse.json({ error: toShihaoError(error, "创建 API Key 失败") }, { status: 400 });
  }
}

const deleteSchema = z.object({
  token: z.string().min(8),
});

export async function DELETE(request: Request) {
  const ctx = await requireAccount();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = deleteSchema.parse(await request.json());
    const keys = await listUserKeys(ctx.account.litellmUserId);
    const owned = keys.find((key) => key.token === body.token);
    if (!owned) {
      return NextResponse.json({ error: "Key not found" }, { status: 404 });
    }

    await deleteUserKeys([body.token]);

    const wasChatKey = body.token === ctx.account.virtualKeyHash;
    let rotatedChatKey: string | null = null;
    if (wasChatKey) {
      const generated = await generateVirtualKey(ctx.account.litellmUserId, ctx.account.plan, {
        alias: `shihao-chat-${ctx.account.plan}`,
      });
      rotatedChatKey = generated.key;
      const { sessionSecret } = getServerEnv();
      await prisma.shihaoAccount.update({
        where: { id: ctx.account.id },
        data: {
          virtualKeyEnc: encryptSecret(generated.key, sessionSecret),
          virtualKeyHash: hashSecret(generated.key),
        },
      });
    }

    return NextResponse.json({ ok: true, chatKeyRotated: wasChatKey, rotatedChatKey });
  } catch (error) {
    return NextResponse.json({ error: toShihaoError(error, "吊销 API Key 失败") }, { status: 400 });
  }
}

const patchSchema = z.object({
  token: z.string().min(8),
  keyAlias: z.string().trim().min(1).max(80).optional(),
  blocked: z.boolean().optional(),
});

export async function PATCH(request: Request) {
  const ctx = await requireAccount();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = patchSchema.parse(await request.json());
    if (body.keyAlias === undefined && body.blocked === undefined) {
      return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
    }
    const keys = await listUserKeys(ctx.account.litellmUserId);
    const owned = keys.find((key) => key.token === body.token);
    if (!owned) {
      return NextResponse.json({ error: "Key not found" }, { status: 404 });
    }

    await updateUserKey({
      token: body.token,
      keyAlias: body.keyAlias,
      blocked: body.blocked,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: toShihaoError(error, "更新 API Key 失败") }, { status: 400 });
  }
}

