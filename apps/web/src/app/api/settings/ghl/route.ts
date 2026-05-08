import { z } from "zod";
import { getAuthedSession, validateLocationOwnership } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { encryptSecret } from "@/lib/crypto";
import { logger } from "@/lib/logger";
import { parseJsonBody, handleApiError } from "@/lib/validate-request";

const ghlSettingsSchema = z.object({
  ghlApiKey: z.string().min(10, "GHL API Key inválida (muy corta)").max(500),
  locationId: z.string().min(1, "locationId requerido").max(100),
});

export async function POST(req: Request) {
  try {
    const session = await getAuthedSession();
    const { ghlApiKey, locationId } = await parseJsonBody(req, ghlSettingsSchema);

    // Multi-tenant: cliente solo puede setear su propio locationId
    validateLocationOwnership(session, locationId);

    const existingUser = await db.query.users.findFirst({
      where: eq(users.id, session.userId),
    });
    const encryptedToken = encryptSecret(ghlApiKey);

    if (existingUser) {
      await db
        .update(users)
        .set({
          ghlAccessToken: encryptedToken,
          locationId,
        })
        .where(eq(users.id, session.userId));
    } else {
      await db.insert(users).values({
        id: session.userId,
        email: `${session.userId}@internal.local`,
        name: "Internal V1 Operator",
        role: session.role,
        ghlAccessToken: encryptedToken,
        locationId,
      });
    }

    logger.info(
      { userId: session.userId, locationId },
      "Configuración GHL actualizada",
    );

    return NextResponse.json({ ok: true, message: "Configuración de GHL actualizada" });
  } catch (err) {
    return handleApiError(err, "/api/settings/ghl");
  }
}
