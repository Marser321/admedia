import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { loadSnapshotFromCatalog } from "@inteligencia/core/skills/snapshots/deploy";
import { compareGhlWithSnapshot } from "@inteligencia/core/skills/snapshots/compare";
import { createGhlClient } from "@inteligencia/core/ghl/client";
import { loadConfig } from "@inteligencia/core/config";
import { db } from "@/lib/db";
import { customSnapshots } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.locationId) {
    return NextResponse.json({ error: "No autorizado o sin locationId" }, { status: 401 });
  }

  const { id } = await params;
  let snapshotData: any;

  try {
    // 1. Cargar snapshot (Catálogo o DB)
    if (id.startsWith("custom:")) {
      const customId = id.split(":")[1];
      const [custom] = await db.select().from(customSnapshots).where(eq(customSnapshots.id, customId));
      if (!custom) return NextResponse.json({ error: "Snapshot personalizado no encontrado" }, { status: 404 });
      snapshotData = JSON.parse(custom.schemaJson);
    } else {
      const config = loadConfig();
      const loaded = loadSnapshotFromCatalog(config.assetsDir, id);
      if (!loaded.ok) return NextResponse.json({ error: loaded.error }, { status: 404 });
      snapshotData = loaded.data;
    }

    // 2. Ejecutar comparación
    const config = loadConfig();
    const ghl = createGhlClient(config.ghl);
    
    // Inyectar confirmed true porque es un read-only comparison
    const ctx = { 
      locationId: session.user.locationId, 
      confirmed: true,
      userId: session.user.id,
      role: (session.user.role || "internal") as "internal" | "client"
    };
    const result = await compareGhlWithSnapshot.execute(ctx, { snapshotId: id, snapshotData }, { ghl });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 500 });
    }

    return NextResponse.json({ diffs: result.data.diffs });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
