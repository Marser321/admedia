import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";

export type HealthCheck = { ok: boolean; detail?: string; severity?: "critical" | "warning" };

export async function checkDatabase(): Promise<HealthCheck> {
  try {
    await db.select().from(users).limit(1).all();
    return { ok: true };
  } catch (error: unknown) {
    return { ok: false, detail: error instanceof Error ? error.message : String(error) };
  }
}

export function checkMemory(): HealthCheck {
  const memory = process.memoryUsage();
  const ratio = memory.heapUsed / memory.heapTotal;
  return {
    ok: ratio < 0.95,
    severity: ratio >= 0.95 ? "warning" : undefined,
    detail: `${Math.round(memory.heapUsed / 1024 / 1024)}MB / ${Math.round(memory.heapTotal / 1024 / 1024)}MB`,
  };
}

export function checkIntegrations(): Record<string, HealthCheck> {
  return {
    gemini: { ok: Boolean(process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY), severity: "critical" },
    ghl: { ok: Boolean(process.env.GHL_API_KEY && process.env.GHL_LOCATION_ID), severity: "critical" },
  };
}

export function allCriticalChecksOk(checks: Record<string, HealthCheck>): boolean {
  return Object.values(checks).every((check) => check.ok || check.severity === "warning");
}
