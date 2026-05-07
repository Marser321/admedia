import { db } from "./db";
import { securityEvents } from "./db/schema";
import { isMissingSqliteTableError } from "./db/ensure-app-schema";
import { logger } from "./logger";

export type SecurityEventType = 
  | "login_success" 
  | "login_fail" 
  | "logout" 
  | "token_refresh" 
  | "token_revoked" 
  | "scope_denied" 
  | "cross_tenant_attempt" 
  | "password_change" 
  | "oauth_grant";

interface SecurityEventInput {
  type: SecurityEventType;
  userId?: string;
  locationId?: string;
  ip?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Registra un evento de seguridad (Phase 23 Audit Log).
 */
export async function logSecurityEvent(input: SecurityEventInput) {
  try {
    await db.insert(securityEvents).values({
      type: input.type,
      userId: input.userId,
      locationId: input.locationId,
      ip: input.ip,
      userAgent: input.userAgent,
      metadata: input.metadata ? JSON.stringify(input.metadata) : null,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    if (isMissingSqliteTableError(err)) {
      logger.warn({ err: message }, "Security audit schema unavailable");
      return;
    }
    logger.error({ err: message }, "Security audit event failed");
  }
}
