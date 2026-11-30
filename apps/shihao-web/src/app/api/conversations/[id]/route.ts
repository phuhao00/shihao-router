import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAccount } from "@/lib/account";
import { isPlaceholderTitle, titleFromUserMessage } from "@/lib/conversationTitle";
import { prisma } from "@/lib/db";

type Params = { params: Promise<{ id: string }> };

async function ownedConversation(accountId: string, id: string) {
  return prisma.shihaoConversation.findFirst({
    where: { id, accountId },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });
}

export async function GET(_request: Request, { params }: Params) {
  const ctx = await requireAccount();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const conversation = await ownedConversation(ctx.account.id, id);
  if (!conversation) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ conversation });
}

const patchSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  model: z.string().min(1).optional(),
  truncateFromMessageId: z.string().min(1).optional(),
  message: z
    .object({
      role: z.enum(["system", "user", "assistant"]),
      content: z.string(),
      reasoning: z.string().optional().nullable(),
      extras: z.unknown().optional().nullable(),
    })
    .refine((message) => message.content.trim().length > 0 || Boolean(message.reasoning?.trim()), {
      message: "Message content or reasoning is required",
    })
    .optional(),
});

export async function PATCH(request: Request, { params }: Params) {
  const ctx = await requireAccount();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const existing = await ownedConversation(ctx.account.id, id);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  try {
    const body = patchSchema.parse(await request.json());

    if (body.truncateFromMessageId) {
      const pivot = existing.messages.find((item) => item.id === body.truncateFromMessageId);
      if (!pivot) return NextResponse.json({ error: "Message not found" }, { status: 404 });
      const doomed = existing.messages.filter((item) => item.createdAt >= pivot.createdAt).map((item) => item.id);
      if (doomed.length) {
        await prisma.shihaoMessage.deleteMany({ where: { id: { in: doomed }, conversationId: id } });
      }
    }

    if (body.message) {
      await prisma.shihaoMessage.create({
        data: {
          conversationId: id,
          role: body.message.role,
          content: body.message.content.trim() ? body.message.content : " ",
          reasoning: body.message.reasoning ?? null,
          extras: body.message.extras ?? undefined,
        },
      });
      const derivedTitle =
        body.message.role === "user" && (isPlaceholderTitle(existing.title) || body.truncateFromMessageId)
          ? titleFromUserMessage(body.message.content)
          : null;
      const explicitTitle = body.title && !isPlaceholderTitle(body.title) ? body.title : null;
      await prisma.shihaoConversation.update({
        where: { id },
        data:
          derivedTitle || body.model || explicitTitle
            ? {
                ...(derivedTitle ? { title: derivedTitle } : {}),
                ...(explicitTitle ? { title: explicitTitle } : {}),
                ...(body.model ? { model: body.model } : {}),
              }
            : { updatedAt: new Date() },
      });
    } else if (body.title || body.model || body.truncateFromMessageId) {
      const explicitTitle = body.title && !isPlaceholderTitle(body.title) ? body.title : null;
      await prisma.shihaoConversation.update({
        where: { id },
        data: {
          ...(explicitTitle ? { title: explicitTitle } : {}),
          ...(body.model ? { model: body.model } : {}),
          updatedAt: new Date(),
        },
      });
    }

    const conversation = await ownedConversation(ctx.account.id, id);
    return NextResponse.json({ conversation });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Update failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const ctx = await requireAccount();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const existing = await prisma.shihaoConversation.findFirst({
    where: { id, accountId: ctx.account.id },
  });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await prisma.shihaoConversation.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
