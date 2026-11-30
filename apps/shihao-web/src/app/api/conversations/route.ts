import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAccount } from "@/lib/account";
import { DEFAULT_CONVERSATION_TITLE } from "@/lib/conversationTitle";
import { prisma } from "@/lib/db";

export async function GET() {
  const ctx = await requireAccount();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const conversations = await prisma.shihaoConversation.findMany({
    where: { accountId: ctx.account.id },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      model: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  return NextResponse.json({ conversations });
}

const createSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  model: z.string().min(1),
});

export async function POST(request: Request) {
  const ctx = await requireAccount();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = createSchema.parse(await request.json());
    const conversation = await prisma.shihaoConversation.create({
      data: {
        accountId: ctx.account.id,
        title: body.title ?? DEFAULT_CONVERSATION_TITLE,
        model: body.model,
      },
    });
    return NextResponse.json({ conversation });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Create failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
