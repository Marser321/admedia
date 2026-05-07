import { db } from "../apps/web/src/lib/db";
import { users } from "../apps/web/src/lib/db/schema";
import { encryptSecret } from "../apps/web/src/lib/crypto";
import { eq, isNotNull } from "drizzle-orm";

/**
 * Script de Migración (Phase 23).
 * Encripta todos los tokens de GHL existentes en la base de datos que aún estén en plain text.
 */

async function migrate() {
  console.log("[Migration] Buscando tokens para encriptar...");

  if (!process.env.SECRETS_ENCRYPTION_KEY) {
    console.error("❌ ERROR: SECRETS_ENCRYPTION_KEY no configurada. Abortando.");
    process.exit(1);
  }

  const allUsers = await db.select().from(users).all();
  let count = 0;

  for (const user of allUsers) {
    let updated = false;
    const updates: Partial<typeof user> = {};

    if (user.ghlAccessToken && !user.ghlAccessToken.includes(":")) {
      updates.ghlAccessToken = encryptSecret(user.ghlAccessToken);
      updated = true;
    }

    if (user.ghlRefreshToken && !user.ghlRefreshToken.includes(":")) {
      updates.ghlRefreshToken = encryptSecret(user.ghlRefreshToken);
      updated = true;
    }

    if (updated) {
      await db.update(users).set(updates).where(eq(users.id, user.id));
      count++;
      console.log(`✅ Tokens encriptados para el usuario: ${user.email || user.id}`);
    }
  }

  console.log(`\n[Migration] Proceso finalizado. Usuarios actualizados: ${count}`);
}

migrate().catch(err => {
  console.error("❌ ERROR FATAL en migración:", err);
  process.exit(1);
});
