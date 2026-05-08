import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { queryAll } from "@/lib/db/query-helpers";
import { createInsForgeClient, isInsForgeConfigured } from "@/lib/insforge/client";

export type HealthCheck = { ok: boolean; detail?: string; severity?: "critical" | "warning" };

export async function checkDatabase(): Promise<HealthCheck> {
  try {
    if (isInsForgeConfigured()) {
      const { error } = await createInsForgeClient().database
        .from("profiles")
        .select("id", { count: "exact", head: true });

      if (error) throw error;
      return { ok: true, detail: "insforge" };
    }

    await queryAll(db.select().from(users).limit(1));
    return { ok: true, detail: "drizzle" };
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
    groq: { ok: Boolean(process.env.GROQ_API_KEY), severity: "warning" },
    openrouter: { ok: Boolean(process.env.OPENROUTER_API_KEY), severity: "warning" },
    ghl: { ok: Boolean(process.env.GHL_API_KEY && process.env.GHL_LOCATION_ID), severity: "critical" },
    insforge: {
      ok: isInsForgeConfigured(),
      severity: process.env.AUTH_BACKEND === "insforge" ? "critical" : "warning",
    },
  };
}

export function allCriticalChecksOk(checks: Record<string, HealthCheck>): boolean {
  return Object.values(checks).every((check) => check.ok || check.severity === "warning");
}
