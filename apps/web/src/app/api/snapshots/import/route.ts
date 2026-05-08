import { z } from "zod";
import { NextResponse } from "next/server";
import { importExternalSnapshot } from "@inteligencia/core/skills/snapshots/import";
import { db } from "@/lib/db";
import { customSnapshots } from "@/lib/db/schema";
import { getAuthedSession, AuthError } from "@/lib/auth-guard";
import { parseJsonBody, handleApiError } from "@/lib/validate-request";
import { logger } from "@/lib/logger";

const importBodySchema = z.object({
  url: z.string().url("URL inválida"),
  nameOverride: z.string().min(1).max(120).optional(),
});

export async function POST(req: Request) {
  try {
    const session = await getAuthedSession();
    if (!session.locationId) {
      throw new AuthError("LocationId requerido en la sesión", 400);
    }

    const { url, nameOverride } = await parseJsonBody(req, importBodySchema);

    // 1. Ejecutar skill de importación
    const result = await importExternalSnapshot.execute(
      {
        locationId: session.locationId,
        userId: session.userId,
        role: session.role,
      },
      { url, nameOverride },
      // El skill no requiere GHL — pasa un stub mínimo. Si lo requiere a futuro,
      // se puede inyectar el real desde core-bridge.
      // eslint-disable-next-line @typescript-eslint/consistent-type-assertions
      { ghl: undefined as unknown as never },
    );

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 502 });
    }

    const snapshot = result.data?.snapshot;
    if (!snapshot) {
      return NextResponse.json({ error: "Skill no devolvió snapshot" }, { status: 502 });
    }

    // 2. Persistir como custom snapshot del tenant
    const [newSnapshot] = await db
      .insert(customSnapshots)
      .values({
        baseSnapshotId: "external_import",
        baseVersion: snapshot.version,
        name: snapshot.name,
        description: snapshot.description,
        schemaJson: JSON.stringify(snapshot),
        locationId: session.locationId,
        createdBy: session.userId,
      })
      .returning();

    logger.info(
      { userId: session.userId, locationId: session.locationId, snapshotId: newSnapshot.id, sourceUrl: url },
      "Custom snapshot importado desde URL externa",
    );

    return NextResponse.json({ ok: true, snapshotId: `custom:${newSnapshot.id}` });
  } catch (err) {
    return handleApiError(err, "/api/snapshots/import");
  }
}
