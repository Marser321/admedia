/**
 * GET /api/snapshots/[id] — Devuelve el snapshot por ID (base o custom).
 *
 * IDs:
 *   - "migratorio", "inmobiliaria", ... → catálogo YAML
 *   - "custom:<uuid>"                   → tabla custom_snapshot (filtrada por locationId)
 *
 * Reemplaza la versión mock anterior. Lee el YAML real y resuelve customs vía DB.
 */

import { NextResponse } from "next/server";
import { getAuthedSession, handleAuthError, AuthError } from "@/lib/auth-guard";
import { loadSnapshotById, isCustomId } from "@/lib/snapshot-loader";
import { requireConfirmedJson } from "@/lib/confirmation";
import { logger } from "@/lib/logger";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getAuthedSession();
    const { id } = await params;

    const result = await loadSnapshotById(id, session);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.statusCode });
    }

    const { source } = result;
    return NextResponse.json({
      snapshot: source.data,
      meta: {
        id: source.id,
        kind: source.kind,
        ...(source.kind === "custom"
          ? {
              baseSnapshotId: source.record.baseSnapshotId,
              baseVersion: source.record.baseVersion,
              locationId: source.record.locationId,
              createdAt: source.record.createdAt,
              updatedAt: source.record.updatedAt,
            }
          : {}),
      },
    });
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      return handleAuthError(error);
    }
    const message = error instanceof Error ? error.message : String(error);
    logger.error({ err: message }, "GET /api/snapshots/[id] error");
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * DELETE /api/snapshots/[id] — Elimina un custom snapshot.
 * Solo aplica a IDs `custom:<uuid>`. Los base no se pueden borrar.
 */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getAuthedSession();
    const { id } = await params;

    const confirmation = await requireConfirmedJson(request);
    if (!confirmation.ok) return confirmation.response;

    if (!isCustomId(id)) {
      return NextResponse.json(
        { error: "No se pueden eliminar snapshots base del catálogo" },
        { status: 400 },
      );
    }

    // Validar ownership usando el loader (incluye check multi-tenant)
    const result = await loadSnapshotById(id, session);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.statusCode });
    }

    const { db } = await import("@/lib/db");
    const { customSnapshots } = await import("@/lib/db/schema");
    const { eq } = await import("drizzle-orm");
    const { stripCustomPrefix } = await import("@/lib/snapshot-loader");

    await db
      .delete(customSnapshots)
      .where(eq(customSnapshots.id, stripCustomPrefix(id)));

    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      return handleAuthError(error);
    }
    const message = error instanceof Error ? error.message : String(error);
    logger.error({ err: message }, "DELETE /api/snapshots/[id] error");
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
