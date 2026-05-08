import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { conversations, messages } from "@/lib/db/schema";
import { eq, desc, sql } from "drizzle-orm";
import { getAuthedSession, getEffectiveLocationId, handleAuthError, AuthError } from "@/lib/auth-guard";
import { queryAll } from "@/lib/db/query-helpers";
import { logger } from "@/lib/logger";

export async function GET(req: Request) {
  try {
    const session = await getAuthedSession();
    const { searchParams } = new URL(req.url);
    const requestedLocationId = searchParams.get("locationId");
    const effectiveLocationId = getEffectiveLocationId(session, requestedLocationId);

    // Query: conversaciones con conteo de mensajes
    // Nota: sqlite-core usa count() o subqueries. Drizzle permite sql template literal.
    const baseQuery = db
      .select({
        id: conversations.id,
        title: conversations.title,
        locationId: conversations.locationId,
        userId: conversations.userId,
        createdAt: conversations.createdAt,
        lastMessageAt: conversations.lastMessageAt,
        messageCount: sql<number>`(SELECT COUNT(*) FROM ${messages} WHERE ${messages.conversationId} = ${conversations.id})`.mapWith(Number),
      })
      .from(conversations)
      .orderBy(desc(conversations.lastMessageAt));

    const rows = effectiveLocationId
      ? await queryAll(baseQuery.where(eq(conversations.locationId, effectiveLocationId)))
      : await queryAll(baseQuery);

    return NextResponse.json({ cases: rows });
  } catch (error: unknown) {
    if (error instanceof AuthError) return handleAuthError(error);
    const message = error instanceof Error ? error.message : String(error);
    logger.error({ err: message }, "[API/CASES] Error");
    return NextResponse.json({ cases: [], error: message }, { status: 500 });
  }
}
