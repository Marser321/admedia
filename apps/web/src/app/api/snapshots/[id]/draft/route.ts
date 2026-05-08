import { z } from "zod";
import { NextResponse } from "next/server";
import { getAuthedSession } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { snapshotDrafts } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { logger } from "@/lib/logger";
import { queryFirst } from "@/lib/db/query-helpers";
import { parseJsonBody, handleApiError } from "@/lib/validate-request";

const draftBodySchema = z.object({
  overrideJson: z.string().min(1, "overrideJson requerido"),
});

/**
 * GET /api/snapshots/[id]/draft — Obtener el draft de overrides para un snapshot.
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAuthedSession();
    const { id: snapshotId } = await params;
    const locationId = session.locationId;

    if (!locationId) {
      return NextResponse.json({ error: "Session sin locationId" }, { status: 400 });
    }

    const draft = await queryFirst<typeof snapshotDrafts.$inferSelect>(db
      .select()
      .from(snapshotDrafts)
      .where(
        and(
          eq(snapshotDrafts.baseSnapshotId, snapshotId),
          eq(snapshotDrafts.locationId, locationId)
        )
      )
    );

    return NextResponse.json({ draft: draft || null });
  } catch (error: unknown) {
    return handleApiError(error, "/api/snapshots/[id]/draft");
  }
}

/**
 * POST /api/snapshots/[id]/draft — Guardar/Actualizar overrides.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAuthedSession();
    const { id: snapshotId } = await params;
    const locationId = session.locationId;

    if (!locationId) {
      return NextResponse.json({ error: "Session sin locationId" }, { status: 400 });
    }

    const { overrideJson } = await parseJsonBody(req, draftBodySchema);

    // Upsert logic (Manual en SQLite con Drizzle .onConflictDoUpdate o simple get/insert/update)
    const existing = await queryFirst<typeof snapshotDrafts.$inferSelect>(db
      .select()
      .from(snapshotDrafts)
      .where(
        and(
          eq(snapshotDrafts.baseSnapshotId, snapshotId),
          eq(snapshotDrafts.locationId, locationId)
        )
      )
    );

    if (existing) {
      await db
        .update(snapshotDrafts)
        .set({ overrideJson, updatedAt: new Date() })
        .where(eq(snapshotDrafts.id, existing.id));
    } else {
      await db.insert(snapshotDrafts).values({
        baseSnapshotId: snapshotId,
        locationId,
        overrideJson,
      });
    }

    logger.info({ locationId, snapshotId }, "Snapshot draft saved");
    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    return handleApiError(error, "/api/snapshots/[id]/draft");
  }
}

/**
 * DELETE /api/snapshots/[id]/draft — Limpiar overrides.
 */
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAuthedSession();
    const { id: snapshotId } = await params;
    const locationId = session.locationId;

    if (!locationId) {
      return NextResponse.json({ error: "Session sin locationId" }, { status: 400 });
    }

    await db
      .delete(snapshotDrafts)
      .where(
        and(
          eq(snapshotDrafts.baseSnapshotId, snapshotId),
          eq(snapshotDrafts.locationId, locationId)
        )
      );

    logger.info({ locationId, snapshotId }, "Snapshot draft cleared");
    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    return handleApiError(error, "/api/snapshots/[id]/draft");
  }
}
