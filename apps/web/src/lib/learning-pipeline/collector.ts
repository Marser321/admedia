import { db } from "../db";
import { actionLogs, skillUsageMetrics } from "../db/schema";
import { and, eq, gte, sql, count, sum } from "drizzle-orm";
import { findReformulations } from "./reformulation-detector";

/**
 * Colector de Telemetría Semanal (Uroboros V2).
 * Agrega métricas de uso de skills y detecta patrones de fallo.
 */
export async function runWeeklyCollection() {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const todayStr = new Date().toISOString().split("T")[0];

  console.log(`[LearningCollector] Iniciando recolección para la semana previa a ${todayStr}`);

  // 1. Estadísticas de uso de skills desde action_logs
  // Filtramos por TOOL_EXEC (ejecución de skills)
  const stats = await db
    .select({
      skillName: sql<string>`json_extract(${actionLogs.params}, '$.skillName')`,
      invocations: count(),
      successes: sum(sql`CASE WHEN ${actionLogs.status} = 'success' THEN 1 ELSE 0 END`),
      errors: sum(sql`CASE WHEN ${actionLogs.status} = 'error' THEN 1 ELSE 0 END`),
      totalDuration: sum(actionLogs.duration)
    })
    .from(actionLogs)
    .where(and(eq(actionLogs.type, "TOOL_EXEC"), gte(actionLogs.createdAt, weekAgo)))
    .groupBy(sql`json_extract(${actionLogs.params}, '$.skillName')`)
    .all();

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
        await db.run(sql`
          UPDATE skill_usage_metric 
          SET reformulations_after = reformulations_after + 1 
          WHERE skill_name = ${skillName} AND date = ${todayStr}
        `);
      }
    }
  }

  return {
    skillsTracked: stats.length,
    reformulationsDetected: reformulations.length
  };
}
