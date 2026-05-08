/**
 * GET /api/settings/ghl/saved   — Lista cuentas guardadas del usuario actual.
 * POST /api/settings/ghl/saved  — Crea una nueva cuenta guardada.
 *
 * T-33.1B: Switch rápido entre múltiples sub-cuentas GHL para devs internos.
 * Cada usuario mantiene su propia lista (no compartida).
 */

import { z } from "zod";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { savedLocations } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";
import { getAuthedSession } from "@/lib/auth-guard";
import { parseJsonBody, handleApiError } from "@/lib/validate-request";
import { encryptSecret } from "@/lib/crypto";
import { queryAll } from "@/lib/db/query-helpers";
import { logger } from "@/lib/logger";

const createBodySchema = z.object({
  locationId: z.string().min(1).max(100),
  label: z.string().min(1).max(120),
  /** Opcional. Si se da, se encripta y guarda. Si no, usa la API key del entorno. */
  ghlApiKey: z.string().min(10).max(500).optional(),
  /** Si true, se marca como activa (y desactiva las demás del usuario). */
  setActive: z.boolean().optional().default(false),
});

type SavedLocationRow = {
  id: string;
  locationId: string;
  label: string;
  isActive: boolean | number | null;
  hasKey: string | null;
  createdAt: Date | string | number | null;
  lastUsedAt: Date | string | number | null;
};

export async function GET() {
  try {
    const session = await getAuthedSession();

    const rows = await queryAll<SavedLocationRow>(
      db
        .select({
          id: savedLocations.id,
          locationId: savedLocations.locationId,
          label: savedLocations.label,
          isActive: savedLocations.isActive,
          hasKey: savedLocations.ghlAccessToken,
          createdAt: savedLocations.createdAt,
          lastUsedAt: savedLocations.lastUsedAt,
        })
        .from(savedLocations)
        .where(eq(savedLocations.userId, session.userId))
        .orderBy(desc(savedLocations.lastUsedAt)),
    );

    // No exponer el token. Solo si tiene key custom o usa la del sistema.
    const items = rows.map((r) => ({
      id: r.id,
      locationId: r.locationId,
      label: r.label,
      isActive: !!r.isActive,
      hasKey: !!r.hasKey,
      createdAt: r.createdAt,
      lastUsedAt: r.lastUsedAt,
    }));

    return NextResponse.json({ saved: items });
  } catch (err) {
    return handleApiError(err, "GET /api/settings/ghl/saved");
  }
}

export async function POST(req: Request) {
  try {
    const session = await getAuthedSession();
    const body = await parseJsonBody(req, createBodySchema);

    const encrypted = body.ghlApiKey ? encryptSecret(body.ghlApiKey) : null;
    const now = new Date();

    // Si setActive=true, desactivar las demás del user
    if (body.setActive) {
      await db
        .update(savedLocations)
        .set({ isActive: false })
        .where(eq(savedLocations.userId, session.userId));
    }

    const [inserted] = await db
      .insert(savedLocations)
      .values({
        userId: session.userId,
        locationId: body.locationId,
        label: body.label,
        ghlAccessToken: encrypted,
        isActive: body.setActive,
        createdAt: now,
        lastUsedAt: now,
      })
      .returning();

    logger.info(
      { userId: session.userId, locationId: body.locationId, label: body.label },
      "saved_location creada",
    );

    return NextResponse.json({
      saved: {
        id: inserted.id,
        locationId: inserted.locationId,
        label: inserted.label,
        isActive: !!inserted.isActive,
        hasKey: !!inserted.ghlAccessToken,
        createdAt: inserted.createdAt,
        lastUsedAt: inserted.lastUsedAt,
      },
    });
  } catch (err) {
    return handleApiError(err, "POST /api/settings/ghl/saved");
  }
}
