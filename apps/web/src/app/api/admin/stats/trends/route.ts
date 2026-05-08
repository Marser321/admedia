import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requestMetrics, skillUsageMetrics, actionLogs } from "@/lib/db/schema";
import { sql, and, eq, gte } from "drizzle-orm";
import { getAuthedSession, handleAuthError, AuthError } from "@/lib/auth-guard";
import { queryAll, queryFirst } from "@/lib/db/query-helpers";

type RawRequestMetric = {
  createdAt: Date | string | number | null;
  status: number | string | null;
  durationMs: number | string | null;
};

function toDateKey(value: Date | string | number | null): string {
  return new Date(value ?? Date.now()).toISOString().split("T")[0];
}

export async function GET(req: Request) {
  try {
    const session = await getAuthedSession();

    // Security check: Only internal staff can see aggregate stats
    if (session.role !== "internal") {
      return NextResponse.json({ error: "No tienes permisos de administrador" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const locationId = searchParams.get("locationId");
    const requestedDays = Number.parseInt(searchParams.get("days") || "7", 10);
    const days = Number.isFinite(requestedDays) ? Math.min(Math.max(requestedDays, 1), 90) : 7;

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const startDateKey = startDate.toISOString().split("T")[0];

    // 1. Trend of API Requests (success vs error)
    const rawRequestMetrics = await queryAll<RawRequestMetric>(db
      .select({
        createdAt: requestMetrics.createdAt,
        status: requestMetrics.status,
        durationMs: requestMetrics.durationMs,
      })
      .from(requestMetrics)
      .where(
        and(
          gte(requestMetrics.createdAt, startDate),
          locationId ? eq(requestMetrics.locationId, locationId) : undefined
        )
      )
    );

    const requestTrendMap = new Map<string, { date: string; total: number; success: number; error: number; durationTotal: number }>();
    for (const metric of rawRequestMetrics) {
      const date = toDateKey(metric.createdAt as Date | string | number | null);
      const current = requestTrendMap.get(date) ?? { date, total: 0, success: 0, error: 0, durationTotal: 0 };
      current.total++;
      if (Number(metric.status) < 400) current.success++;
      else current.error++;
      current.durationTotal += Number(metric.durationMs ?? 0);
      requestTrendMap.set(date, current);
    }

    const requestTrends = [...requestTrendMap.values()]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(({ durationTotal, ...row }) => ({
        ...row,
        avgDuration: row.total > 0 ? Math.round(durationTotal / row.total) : 0,
      }));

    // 2. Trend of Skill Invocations
    const skillTrends = await queryAll(db
      .select({
        date: skillUsageMetrics.date,
        invocations: sql<number>`sum(${skillUsageMetrics.invocations})`,
        success: sql<number>`sum(${skillUsageMetrics.successCount})`,
        error: sql<number>`sum(${skillUsageMetrics.errorCount})`,
      })
      .from(skillUsageMetrics)
      .where(
        and(
          gte(skillUsageMetrics.date, startDateKey),
          // skillUsageMetrics doesn't have locationId in its schema (it's global per day)
          // but we can join with something if needed in the future.
        )
      )
      .groupBy(skillUsageMetrics.date)
      .orderBy(skillUsageMetrics.date)
    );

    // 3. Performance per Skill (Breakdown)
    const skillBreakdown = await queryAll(db
      .select({
        skillName: skillUsageMetrics.skillName,
        invocations: sql<number>`sum(${skillUsageMetrics.invocations})`,
        success: sql<number>`sum(${skillUsageMetrics.successCount})`,
        error: sql<number>`sum(${skillUsageMetrics.errorCount})`,
      })
      .from(skillUsageMetrics)
      .where(
        gte(skillUsageMetrics.date, startDateKey)
      )
      .groupBy(skillUsageMetrics.skillName)
    );

    // 4. Business Impact (Actions from logs)
    const impactMetrics = await queryFirst(db
      .select({
        totalActions: sql<number>`count(*)`,
        timeSavedMin: sql<number>`count(*) * 5`, 
      })
      .from(actionLogs)
      .where(
        and(
          eq(actionLogs.status, "success"),
          eq(actionLogs.type, "TOOL_EXEC"),
          gte(actionLogs.createdAt, startDate),
          locationId ? eq(actionLogs.locationId, locationId) : undefined
        )
      )
    );

    return NextResponse.json({
      requests: requestTrends,
      skills: skillTrends,
      breakdown: skillBreakdown,
      impact: impactMetrics || { totalActions: 0, timeSavedMin: 0 }
    });
  } catch (error: unknown) {
    if (error instanceof AuthError) return handleAuthError(error);
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
