import { db } from "./db";
import { users } from "./db/schema";
import { eq } from "drizzle-orm";
import { encryptSecret, decryptSecret } from "./crypto";
import { logger } from "./logger";

/**
 * Gestor de Tokens de GHL (Phase 23).
 * Maneja la desencriptación y rotación automática de tokens antes de que expiren.
 */

export async function getValidGhlAccessToken(userId: string): Promise<{ accessToken: string | null; scopes: string[] }> {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId)
  });

  if (!user || !user.ghlAccessToken) return { accessToken: null, scopes: [] };

  const currentScopes = user.ghlScopes ? user.ghlScopes.split(/[ ,]+/) : [];

  // Si el token expira en menos de 5 minutos, o ya expiró, refrescar
  const expiresAt = user.ghlExpiresAt ? new Date(user.ghlExpiresAt).getTime() : 0;
  const buffer = 5 * 60 * 1000; // 5 minutos

  if (expiresAt > 0 && expiresAt < Date.now() + buffer) {
    logger.info({ userId: user.id }, "GHL token expiring; starting refresh");
    
    if (!user.ghlRefreshToken) {
      logger.warn({ userId: user.id }, "GHL refresh token missing");
      return { accessToken: null, scopes: currentScopes };
    }

    try {
      const refreshToken = decryptSecret(user.ghlRefreshToken);
      
      const response = await fetch("https://services.leadconnectorhq.com/oauth/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: process.env.GHL_CLIENT_ID!,
          client_secret: process.env.GHL_CLIENT_SECRET!,
          grant_type: "refresh_token",
          refresh_token: refreshToken,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        logger.error({ userId, status: response.status }, "GHL token refresh failed");
        
        const { logSecurityEvent } = await import("./security-audit");
        await logSecurityEvent({
          type: "token_revoked",
          userId,
          metadata: { status: response.status, error: errorData }
        });

        // Si el refresh token es inválido o revocado, limpiar de DB para forzar re-login
        if (response.status === 400 || response.status === 401) {
          await db.update(users)
            .set({ ghlAccessToken: null, ghlRefreshToken: null, ghlExpiresAt: null, ghlScopes: null })
            .where(eq(users.id, userId));
        }
        return { accessToken: null, scopes: [] };
      }

      const tokens = await response.json();
      
      const { logSecurityEvent } = await import("./security-audit");
      await logSecurityEvent({
        type: "token_refresh",
        userId,
        locationId: user.locationId || undefined
      });

      const newScopes = tokens.scope ?? user.ghlScopes;

      // Guardar nuevos tokens encriptados
      await db.update(users).set({
        ghlAccessToken: encryptSecret(tokens.access_token),
        ghlRefreshToken: tokens.refresh_token ? encryptSecret(tokens.refresh_token) : user.ghlRefreshToken,
        ghlExpiresAt: new Date(Date.now() + tokens.expires_in * 1000),
        ghlScopes: newScopes
      }).where(eq(users.id, userId));

      return { 
        accessToken: tokens.access_token, 
        scopes: newScopes ? newScopes.split(/[ ,]+/) : [] 
      };

    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      logger.error({ userId, err: message }, "GHL token refresh fatal error");
      return { accessToken: null, scopes: currentScopes };
    }
  }

  // Token válido, desencriptar y retornar
  try {
    return { 
      accessToken: decryptSecret(user.ghlAccessToken), 
      scopes: currentScopes 
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    logger.error({ userId, err: message }, "GHL token decrypt failed");
    return { accessToken: null, scopes: currentScopes };
  }
}
