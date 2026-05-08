/**
 * POST /api/snapshots/[id]/customize — Crea o actualiza una versión custom de un snapshot.
 *
 * Comportamiento:
 *   - Si [id] es base (ej: "migratorio") → CREA nueva fila en customSnapshots tomando ese base como parent.
 *   - Si [id] es "custom:<uuid>" → ACTUALIZA la fila existente.
 *
 * Body esperado:
 *   {
 *     name: string,           // Nombre legible de la versión custom
 *     description?: string,
 *     schema: object,         // Snapshot completo (debe pasar snapshotCatalogSchema)
 *     locationId?: string,    // Solo internos pueden setearlo manualmente
 *   }
 *
 * Validaciones:
 *   - schema pasa por snapshotCatalogSchema (zod)
 *   - Multi-tenant: clientes guardan en su locationId
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { validateSnapshotData } from "@inteligencia/core";
import { db } from "@/lib/db";
import { customSnapshots } from "@/lib/db/schema";
import {
  getAuthedSession,
  validateLocationOwnership,
  handleAuthError,
  AuthError,
} from "@/lib/auth-guard";
import { loadSnapshotById, isCustomId, stripCustomPrefix } from "@/lib/snapshot-loader";
import { logger } from "@/lib/logger";

const customizeBodySchema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().optional().default(""),
  schema: z.record(z.unknown()),
  locationId: z.string().optional(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getAuthedSession();
    const { id } = await params;

    // 1. Parse body
    const body = await req.json();
    const parsed = customizeBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Body inválido", details: parsed.error.format() },
        { status: 400 },
      );
    }

    // 2. Validate the snapshot schema against zod
    const validated = validateSnapshotData(parsed.data.schema);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 422 });
    }

    // 3. Determine target locationId (D-08 multi-tenant)
    const requestedLocationId = parsed.data.locationId || session.locationId;
    if (!requestedLocationId) {
      return NextResponse.json(
        { error: "locationId requerido (no hay default en la sesión)" },
        { status: 400 },
      );
    }
    validateLocationOwnership(session, requestedLocationId);

    // 4. Branch: update vs create
    if (isCustomId(id)) {
      // Update existing custom — verify ownership first
      const loadResult = await loadSnapshotById(id, session);
      if (!loadResult.ok) {
        return NextResponse.json(
          { error: loadResult.error },
          { status: loadResult.statusCode },
        );
      }

      const uuid = stripCustomPrefix(id);
      await db
        .update(customSnapshots)
        .set({
          name: parsed.data.name,
          description: parsed.data.description,
          schemaJson: JSON.stringify(validated.data),
          updatedAt: new Date(),
        })
        .where(eq(customSnapshots.id, uuid));

      return NextResponse.json({
        ok: true,
        action: "updated",
        id: id,
      });
    }

    // Create from base — load it to capture base version
    const baseResult = await loadSnapshotById(id, session);
    if (!baseResult.ok) {
      return NextResponse.json(
        { error: baseResult.error },
        { status: baseResult.statusCode },
      );
    }
    if (baseResult.source.kind !== "base") {
      return NextResponse.json(
        { error: "El ID provisto no corresponde a un snapshot base" },
        { status: 400 },
      );
    }

    const inserted = await db
      .insert(customSnapshots)
      .values({
        baseSnapshotId: id,
        baseVersion: baseResult.source.data.version,
        name: parsed.data.name,
        description: parsed.data.description,
        schemaJson: JSON.stringify(validated.data),
        locationId: requestedLocationId,
        createdBy: session.userId,
      })
      .returning();

    return NextResponse.json({
      ok: true,
      action: "created",
      id: `custom:${inserted[0].id}`,
      uuid: inserted[0].id,
    });
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      return handleAuthError(error);
    }
    const message = error instanceof Error ? error.message : String(error);
    logger.error({ err: message }, "POST /api/snapshots/[id]/customize error");
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
