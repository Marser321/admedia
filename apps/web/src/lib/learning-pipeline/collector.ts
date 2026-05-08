import { db } from "../db";
import { actionLogs, skillUsageMetrics } from "../db/schema";
import { and, eq, gte, sql } from "drizzle-orm";
import { findReformulations } from "./reformulation-detector";
import { queryAll } from "../db/query-helpers";
import { logger } from "../logger";

type SkillStat = {
  skillName: string | null;
  invocations: number;
  successes: number;
  errors: number;
  totalDuration: number;
};

type RawToolLog = {
  params: string | null;
  status: "success" | "error" | "pending" | null;
  duration: number | null;
};

function extractSkillName(params: string | null): string | null {
  if (!params) return null;
  try {
    const parsed = JSON.parse(params) as { skillName?: unknown };
    return typeof parsed.skillName === "string" ? parsed.skillName : null;
  } catch {
    return null;
  }
}

/**
 * Colector de Telemetría Semanal (Uroboros V2).
 * Agrega métricas de uso de skills y detecta patrones de fallo.
 */
export async function runWeeklyCollection() {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const todayStr = new Date().toISOString().split("T")[0];

  logger.info({ targetWeekEnd: todayStr }, "[LearningCollector] Iniciando recolección semanal");

  // 1. Estadísticas de uso de skills desde action_logs
  // Filtramos por TOOL_EXEC (ejecución de skills)
  const rawToolLogs = await queryAll<RawToolLog>(db
    .select({
      params: actionLogs.params,
      status: actionLogs.status,
      duration: actionLogs.duration,
    })
    .from(actionLogs)
    .where(and(eq(actionLogs.type, "TOOL_EXEC"), gte(actionLogs.createdAt, weekAgo)))
  );

  const statMap = new Map<string, SkillStat>();
  for (const log of rawToolLogs) {
    const skillName = extractSkillName(log.params);
    if (!skillName) continue;
    const current = statMap.get(skillName) ?? {
      skillName,
      invocations: 0,
      successes: 0,
      errors: 0,
      totalDuration: 0,
    };
    current.invocations++;
    if (log.status === "success") current.successes++;
    if (log.status === "error") current.errors++;
    current.totalDuration += Number(log.duration ?? 0);
    statMap.set(skillName, current);
  }

  const stats = [...statMap.values()];

  for (const s of stats) {
    if (!s.skillName) continue;

    await db.insert(skillUsageMetrics).values({
      skillName: s.skillName,
      date: todayStr,
      invocations: Number(s.invocations),
      successCount: Number(s.successes || 0),
      errorCount: Number(s.errors || 0),
      totalDurationMs: Number(s.totalDuration || 0),
      reformulationsAfter: 0 // Se llenará en el siguiente paso
    }).onConflictDoUpdate({
      target: [skillUsageMetrics.skillName, skillUsageMetrics.date],
      set: {
        invocations: Number(s.invocations),
        successCount: Number(s.successes || 0),
        errorCount: Number(s.errors || 0),
        totalDurationMs: Number(s.totalDuration || 0)
      }
    });
  }

  // 2. Detección de reformulaciones
  const reformulations = await findReformulations(weekAgo, db);
  
  // Agrupar reformulaciones por la última skill invocada en esa conversación
  for (const ref of reformulations) {
    // Buscar la última skill invocada ANTES del mensaje del asistente que causó la corrección
    const lastTool = await db.query.actionLogs.findFirst({
      where: and(
        eq(actionLogs.conversationId, ref.conversationId),
        eq(actionLogs.type, "TOOL_EXEC"),
        sql`${actionLogs.createdAt} < ${ref.createdAt}`
      ),
      orderBy: (al: any, { desc }: any) => [desc(al.createdAt)]
    });

    if (lastTool) {
      const params = JSON.parse(lastTool.params || "{}");
      const skillName = params.skillName;
      if (skillName) {
        await db.update(skillUsageMetrics)
          .set({ reformulationsAfter: sql`${skillUsageMetrics.reformulationsAfter} + 1` })
          .where(and(eq(skillUsageMetrics.skillName, skillName), eq(skillUsageMetrics.date, todayStr)));
      }
    }
  }

  return {
    skillsTracked: stats.length,
    reformulationsDetected: reformulations.length
  };
}
