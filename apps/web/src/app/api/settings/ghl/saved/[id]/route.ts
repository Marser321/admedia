/**
 * POST /api/settings/ghl/saved/[id]   — Activar una cuenta guardada como activa.
 *                                        Copia locationId + token al user record.
 * DELETE /api/settings/ghl/saved/[id] — Eliminar una cuenta guardada.
 */

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { savedLocations, users } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { getAuthedSession, AuthError } from "@/lib/auth-guard";
import { handleApiError } from "@/lib/validate-request";
import { logger } from "@/lib/logger";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getAuthedSession();
    const { id } = await params;

    // Verify ownership
    const target = await db.query.savedLocations.findFirst({
      where: and(eq(savedLocations.id, id), eq(savedLocations.userId, session.userId)),
    });
    if (!target) {
      throw new AuthError("Saved location no encontrada", 404);
    }

    const now = new Date();

    // Desactivar todas las demás del usuario, activar esta
    await db
      .update(savedLocations)
      .set({ isActive: false })
      .where(eq(savedLocations.userId, session.userId));

    await db
      .update(savedLocations)
      .set({ isActive: true, lastUsedAt: now })
      .where(eq(savedLocations.id, id));

    // Sincronizar al user record (para que core-bridge use estos valores en runtime)
    await db
      .update(users)
      .set({
        locationId: target.locationId,
        ghlAccessToken: target.ghlAccessToken, // ya encriptado en DB
      })
      .where(eq(users.id, session.userId));

    logger.info(
      { userId: session.userId, savedId: id, locationId: target.locationId },
      "saved_location activada",
    );

    return NextResponse.json({
      ok: true,
      activated: {
        id: target.id,
        locationId: target.locationId,
        label: target.label,
      },
    });
  } catch (err) {
    return handleApiError(err, "POST /api/settings/ghl/saved/[id]");
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getAuthedSession();
    const { id } = await params;

    // Verify ownership before delete
    const target = await db.query.savedLocations.findFirst({
      where: and(eq(savedLocations.id, id), eq(savedLocations.userId, session.userId)),
    });
    if (!target) {
      throw new AuthError("Saved location no encontrada", 404);
    }

    await db.delete(savedLocations).where(eq(savedLocations.id, id));

    logger.info(
      { userId: session.userId, savedId: id, locationId: target.locationId },
      "saved_location eliminada",
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err, "DELETE /api/settings/ghl/saved/[id]");
  }
}
