import { NextResponse } from "next/server";
import { loadSnapshotFromCatalog } from "@inteligencia/core/skills/snapshots/deploy";
import { compareGhlWithSnapshot } from "@inteligencia/core/skills/snapshots/compare";
import { createGhlClient } from "@inteligencia/core/ghl/client";
import { loadConfig } from "@inteligencia/core/config";
import type { SnapshotCatalog } from "@inteligencia/core";
import { db } from "@/lib/db";
import { customSnapshots } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import {
  getAuthedSession,
  validateLocationOwnership,
  AuthError,
} from "@/lib/auth-guard";
import { handleApiError } from "@/lib/validate-request";
import { logger } from "@/lib/logger";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getAuthedSession();
    if (!session.locationId) {
      throw new AuthError("Session sin locationId", 400);
    }

    const { id } = await params;
    let snapshotData: SnapshotCatalog;

    // 1. Cargar snapshot (Catálogo o DB)
    if (id.startsWith("custom:")) {
      const customId = id.split(":")[1];
      const [custom] = await db
        .select()
        .from(customSnapshots)
        .where(eq(customSnapshots.id, customId));
      if (!custom) {
        return NextResponse.json(
          { error: "Snapshot personalizado no encontrado" },
          { status: 404 },
        );
      }
      // Multi-tenant: cliente solo accede a customs de su locationId
      validateLocationOwnership(session, custom.locationId);
      snapshotData = JSON.parse(custom.schemaJson) as SnapshotCatalog;
    } else {
      const config = loadConfig();
      const loaded = loadSnapshotFromCatalog(config.assetsDir, id);
      if (!loaded.ok) {
        return NextResponse.json({ error: loaded.error }, { status: 404 });
      }
      snapshotData = loaded.data;
    }

    // 2. Ejecutar comparación
    const config = loadConfig();
    const ghl = createGhlClient(config.ghl);

    const ctx = {
      locationId: session.locationId,
      confirmed: true, // read-only
      userId: session.userId,
      role: session.role,
    };
    const result = await compareGhlWithSnapshot.execute(
      ctx,
      { snapshotId: id, snapshotData },
      { ghl },
    );

    if (!result.ok) {
      logger.warn(
        { snapshotId: id, locationId: session.locationId, error: result.error },
        "compareGhlWithSnapshot falló",
      );
      return NextResponse.json({ error: result.error }, { status: 502 });
    }

    return NextResponse.json({ diffs: result.data?.diffs ?? [] });
  } catch (err) {
    return handleApiError(err, "/api/snapshots/[id]/compare");
  }
}
