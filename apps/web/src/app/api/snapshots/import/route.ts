import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { importExternalSnapshot } from "@inteligencia/core/skills/snapshots/import";
import { db } from "@/lib/db";
import { customSnapshots } from "@/lib/db/schema";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.locationId) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const { url, nameOverride } = await req.json();
    if (!url) return NextResponse.json({ error: "URL requerida" }, { status: 400 });

    // 1. Ejecutar skill de importación
    const result = await importExternalSnapshot.execute({ 
      locationId: session.user.locationId,
      userId: session.user.id,
      role: (session.user.role || "internal") as "internal" | "client"
    }, { url, nameOverride }, {} as any);

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 500 });
    }

    const snapshot = result.data.snapshot;

    // 2. Persistir como snapshot personalizado
    const [newSnapshot] = await db.insert(customSnapshots).values({
      baseSnapshotId: "external_import",
      baseVersion: snapshot.version,
      name: snapshot.name,
      description: snapshot.description,
      schemaJson: JSON.stringify(snapshot),
      locationId: session.user.locationId,
      createdBy: session.user.id,
    }).returning();

    return NextResponse.json({ ok: true, snapshotId: `custom:${newSnapshot.id}` });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
