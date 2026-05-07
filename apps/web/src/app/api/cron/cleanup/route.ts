import { NextResponse } from "next/server";
import { lt } from "drizzle-orm";
import { db } from "@/lib/db";
import { requestMetrics, actionLogs, securityEvents } from "@/lib/db/schema";
import { validateCronRequest } from "@/lib/cron-auth";
import { logger } from "@/lib/logger";

/**
 * GET /api/cron/cleanup
 * 
 * Tarea de mantenimiento para purgar registros antiguos.
 * Política:
 * - request_metric: 30 días
 * - action_log: 30 días
 * - security_event: 90 días
 */
export async function GET(req: Request) {
  try {
    const cronAuthError = validateCronRequest(req);
    if (cronAuthError) return cronAuthError;

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 1000 * 60 * 60 * 24 * 30);
    const ninetyDaysAgo = new Date(now.getTime() - 1000 * 60 * 60 * 24 * 90);

    // 1. Purgar Request Metrics (> 30 días)
    const metricsResult = await db
      .delete(requestMetrics)
      .where(lt(requestMetrics.createdAt, thirtyDaysAgo))
      .returning({ id: requestMetrics.id });

    // 2. Purgar Action Logs (> 30 días)
    const logsResult = await db
      .delete(actionLogs)
      .where(lt(actionLogs.createdAt, thirtyDaysAgo))
      .returning({ id: actionLogs.id });

    // 3. Purgar Security Events (> 90 días)
    const securityResult = await db
      .delete(securityEvents)
      .where(lt(securityEvents.createdAt, ninetyDaysAgo))
      .returning({ id: securityEvents.id });

    const summary = {
      requestMetricsDeleted: metricsResult.length,
      actionLogsDeleted: logsResult.length,
      securityEventsDeleted: securityResult.length,
      timestamp: now.toISOString()
    };

    logger.info(summary, "Maintenance cleanup completed");

    return NextResponse.json({
      success: true,
      summary
    });

  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error({ err: message }, "Maintenance cleanup fatal error");
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
