import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { snapshotDeployments, customSnapshots } from "@/lib/db/schema";
import { desc, eq, and } from "drizzle-orm";
import { compareGhlWithSnapshot } from "@inteligencia/core/skills/snapshots/compare";
import { createGhlClient } from "@inteligencia/core/ghl/client";
import { loadConfig } from "@inteligencia/core/config";
import { loadSnapshotFromCatalog } from "@inteligencia/core/skills/snapshots/deploy";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.locationId) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const locationId = session.user.locationId;

  try {
    // 1. Encontrar el último deployment exitoso para esta location
    const [latest] = await db
      .select()
      .from(snapshotDeployments)
      .where(and(eq(snapshotDeployments.locationId, locationId), eq(snapshotDeployments.status, "success")))
      .orderBy(desc(snapshotDeployments.deployedAt))
      .limit(1);

    if (!latest) {
      return NextResponse.json({ error: "No se encontraron despliegues previos para esta sub-cuenta." }, { status: 404 });
    }

    // 2. Cargar el snapshot original usado en ese deployment
    let snapshotData: any;
    const snapshotId = latest.snapshotId;

    if (snapshotId.startsWith("custom:")) {
      const customId = snapshotId.split(":")[1];
      const [custom] = await db.select().from(customSnapshots).where(eq(customSnapshots.id, customId));
      if (!custom) throw new Error("Snapshot original no encontrado");
      snapshotData = JSON.parse(custom.schemaJson);
    } else {
      const config = loadConfig();
      const loaded = loadSnapshotFromCatalog(config.assetsDir, snapshotId);
      if (!loaded.ok) throw new Error("Snapshot del catálogo no encontrado");
      snapshotData = loaded.data;
    }

    // 3. Comparar con GHL actual
    const config = loadConfig();
    const ghl = createGhlClient(config.ghl);
    const ctx = { 
      locationId, 
      confirmed: true,
      userId: session.user.id,
      role: (session.user.role || "internal") as "internal" | "client"
    };
    const result = await compareGhlWithSnapshot.execute(ctx, { snapshotId, snapshotData }, { ghl });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 500 });
    }

    // 4. Filtrar solo las discrepancias (status != identical)
    const drift = result.data.diffs.filter(d => d.status !== "identical");

    return NextResponse.json({
      lastDeployment: {
        id: latest.id,
        date: latest.deployedAt,
        snapshotName: snapshotData.name,
        snapshotId
      },
      drift,
      healthy: drift.length === 0
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
