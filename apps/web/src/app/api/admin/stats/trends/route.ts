import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requestMetrics, skillUsageMetrics, actionLogs } from "@/lib/db/schema";
import { sql, and, eq, gte } from "drizzle-orm";
import { getAuthedSession, handleAuthError, AuthError } from "@/lib/auth-guard";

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
    const requestTrends = await db
      .select({
        date: sql<string>`date(${requestMetrics.createdAt} / 1000, 'unixepoch')`,
        total: sql<number>`count(*)`,
        success: sql<number>`sum(case when ${requestMetrics.status} < 400 then 1 else 0 end)`,
        error: sql<number>`sum(case when ${requestMetrics.status} >= 400 then 1 else 0 end)`,
        avgDuration: sql<number>`avg(${requestMetrics.durationMs})`,
      })
      .from(requestMetrics)
      .where(
        and(
          gte(requestMetrics.createdAt, startDate),
          locationId ? eq(requestMetrics.locationId, locationId) : undefined
        )
      )
      .groupBy(sql`date(${requestMetrics.createdAt} / 1000, 'unixepoch')`)
      .orderBy(sql`date(${requestMetrics.createdAt} / 1000, 'unixepoch')`)
      .all();

    // 2. Trend of Skill Invocations
    const skillTrends = await db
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
      .all();

    // 3. Performance per Skill (Breakdown)
    const skillBreakdown = await db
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
      .all();

    // 4. Business Impact (Actions from logs)
    const impactMetrics = await db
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
      .all();

    return NextResponse.json({
      requests: requestTrends,
      skills: skillTrends,
      breakdown: skillBreakdown,
      impact: impactMetrics[0] || { totalActions: 0, timeSavedMin: 0 }
    });
  } catch (error: unknown) {
    if (error instanceof AuthError) return handleAuthError(error);
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
