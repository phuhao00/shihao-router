import { NextResponse } from "next/server";
import { decryptVirtualKey, requireAccount } from "@/lib/account";

export async function POST() {
  const ctx = await requireAccount();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const chatKey = decryptVirtualKey(ctx.account.virtualKeyEnc);
    return NextResponse.json({
      key: chatKey,
      keyName: `sk-...${chatKey.slice(-4)}`,
      token: ctx.account.virtualKeyHash,
      isChatKey: true,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Chat key unavailable";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
