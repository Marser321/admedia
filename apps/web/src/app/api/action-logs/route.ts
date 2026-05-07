/**
 * GET /api/action-logs — Lista action logs con filtro multi-tenant.
 * POST /api/action-logs — Registra un nuevo action log.
 *
 * Seguridad (D-08):
 * - Clientes solo ven logs de su locationId.
 * - Internos ven todo.
 */

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { actionLogs } from "@/lib/db/schema";
import { eq, desc, and } from "drizzle-orm";
import {
  getAuthedSession,
  getEffectiveLocationId,
  validateLocationOwnership,
  handleAuthError,
} from "@/lib/auth-guard";

export async function GET(req: Request) {
  try {
    const session = await getAuthedSession();
    const { searchParams } = new URL(req.url);
    const limit = parseInt(searchParams.get("limit") || "50", 10);
    const requestedLocationId = searchParams.get("locationId");

    const effectiveLocationId = getEffectiveLocationId(session, requestedLocationId);

    let logs;
    if (effectiveLocationId) {
      logs = await db
        .select()
        .from(actionLogs)
        .where(eq(actionLogs.locationId, effectiveLocationId))
        .orderBy(desc(actionLogs.createdAt))
        .limit(limit)
        .all();
    } else {
      logs = await db
        .select()
        .from(actionLogs)
        .orderBy(desc(actionLogs.createdAt))
        .limit(limit)
        .all();
    }

    // Parse JSON fields
    const parsed = logs.map((l) => ({
      ...l,
      params: l.params ? JSON.parse(l.params) : null,
      result: l.result ? JSON.parse(l.result) : null,
    }));

    return NextResponse.json({ logs: parsed });
  } catch (error: unknown) {
    if (error && typeof error === "object" && "statusCode" in error) {
      return handleAuthError(error);
    }
    console.error("GET /api/action-logs error:", error);
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ logs: [], error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getAuthedSession();
    const body = await req.json();

    // Use session's locationId for clients, or the provided one for internals
    const locationId =
      session.role === "client"
        ? session.locationId || "unknown"
        : body.locationId || session.locationId || "unknown";

    const inserted = await db
      .insert(actionLogs)
      .values({
        conversationId: body.conversationId || null,
        locationId,
        type: body.type,
        status: body.status || "pending",
        method: body.method || null,
        endpoint: body.endpoint || null,
        params: body.params ? JSON.stringify(body.params) : null,
        result: body.result ? JSON.stringify(body.result) : null,
        duration: body.duration || null,
      })
      .returning();

    return NextResponse.json({ ok: true, log: inserted[0] });
  } catch (error: unknown) {
    if (error && typeof error === "object" && "statusCode" in error) {
      return handleAuthError(error);
    }
    console.error("POST /api/action-logs error:", error);
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
