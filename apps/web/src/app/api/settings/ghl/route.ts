import { getAuthedSession, handleAuthError, validateLocationOwnership } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { encryptSecret } from "@/lib/crypto";
import { logger } from "@/lib/logger";

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export async function POST(req: Request) {
  try {
    const session = await getAuthedSession();
    const body = (await req.json()) as { ghlApiKey?: unknown; locationId?: unknown };
    const { ghlApiKey, locationId } = body;

    if (!isNonEmptyString(ghlApiKey) || !isNonEmptyString(locationId)) {
      return NextResponse.json({ error: "API Key y Location ID son requeridos" }, { status: 400 });
    }

    validateLocationOwnership(session, locationId);

    // Guardar en la base de datos para este usuario
    await db
      .update(users)
      .set({
        ghlAccessToken: encryptSecret(ghlApiKey),
        locationId: locationId,
      })
      .where(eq(users.id, session.userId));

    return NextResponse.json({ ok: true, message: "Configuración de GHL actualizada" });
  } catch (error: unknown) {
    if (error && typeof error === "object" && "statusCode" in error) {
      return handleAuthError(error);
    }
    const message = error instanceof Error ? error.message : String(error);
    logger.error({ err: message }, "Error saving GHL settings");
    return NextResponse.json({ error: "Error al guardar la configuración" }, { status: 500 });
  }
}
