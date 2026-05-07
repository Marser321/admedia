import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { conversations, messages, actionLogs } from "@/lib/db/schema";
import { eq, asc } from "drizzle-orm";
import { getAuthedSession, validateLocationOwnership, handleAuthError, AuthError } from "@/lib/auth-guard";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getAuthedSession();

    // 1. Fetch conversation
    const conversation = await db
      .select()
      .from(conversations)
      .where(eq(conversations.id, id))
      .get();

    if (!conversation) {
      return NextResponse.json({ error: "Conversación no encontrada" }, { status: 404 });
    }

    // 2. Validate ownership (multi-tenant guard)
    validateLocationOwnership(session, conversation.locationId);

    // 3. Fetch messages and action logs in parallel
    const [msgs, logs] = await Promise.all([
      db
        .select()
        .from(messages)
        .where(eq(messages.conversationId, id))
        .orderBy(asc(messages.createdAt))
        .all(),
      db
        .select()
        .from(actionLogs)
        .where(eq(actionLogs.conversationId, id))
        .orderBy(asc(actionLogs.createdAt))
        .all(),
    ]);

    return NextResponse.json({
      conversation,
      messages: msgs,
      actionLogs: logs,
    });
  } catch (error: unknown) {
    if (error instanceof AuthError) return handleAuthError(error);
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
