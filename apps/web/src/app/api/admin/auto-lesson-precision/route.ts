/**
 * GET /api/admin/auto-lesson-precision
 * 
 * Endpoint administrativo que calcula la precisión de la heurística de cierre
 * agrupando por razón de cierre y acción del curador.
 * 
 * Proporciona el feedback necesario para el ciclo Ouroboros (Uroboros V2).
 */

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { autoLessonMetrics } from "@/lib/db/schema";
import { getAuthedSession } from "@/lib/auth-guard";
import { count, eq, sql } from "drizzle-orm";
import { isMissingSqliteTableError } from "@/lib/db/ensure-app-schema";
import { logger } from "@/lib/logger";
import { queryAll } from "@/lib/db/query-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getAuthedSession();
    if (session.role !== "internal") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Agregación manual via SQL puro para mayor flexibilidad con Drizzle
    const query = db
      .select({
        closeReason: autoLessonMetrics.closeReason,
        total: count(),
        approved: sql<number>`SUM(CASE WHEN ${autoLessonMetrics.curatorAction} = 'approved' THEN 1 ELSE 0 END)`,
        rejected: sql<number>`SUM(CASE WHEN ${autoLessonMetrics.curatorAction} = 'rejected' THEN 1 ELSE 0 END)`,
        wrongTrigger: sql<number>`SUM(CASE WHEN ${autoLessonMetrics.curatorAction} = 'wrong_trigger' THEN 1 ELSE 0 END)`,
      })
      .from(autoLessonMetrics)
      .groupBy(autoLessonMetrics.closeReason);

    interface PrecisionStat {
      closeReason: string;
      total: number;
      approved: number | null;
      rejected: number | null;
      wrongTrigger: number | null;
    }
    interface PrecisionReportRow extends PrecisionStat {
      processed: number;
      precision: number;
      recommendation: "REVISE_THRESHOLD" | "STABLE" | "MONITOR";
    }

    const stats = (await queryAll(query)) as PrecisionStat[];

    const report: PrecisionReportRow[] = stats.map((s) => {
      const processed = (s.approved || 0) + (s.rejected || 0) + (s.wrongTrigger || 0);
      const precision = processed > 0 ? (s.approved || 0) / processed : 0;

      return {
        ...s,
        processed,
        precision: Math.round(precision * 100) / 100,
        recommendation: precision < 0.6 ? "REVISE_THRESHOLD" : precision > 0.9 ? "STABLE" : "MONITOR",
      };
    });

    return NextResponse.json({
      report,
      summary: {
        totalExtracted: report.reduce((acc, r) => acc + r.total, 0),
        averagePrecision:
          report.length > 0
            ? Math.round((report.reduce((acc, r) => acc + r.precision, 0) / report.length) * 100) / 100
            : 0,
      },
    });

  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (isMissingSqliteTableError(error)) {
      return NextResponse.json({
        report: [],
        summary: { totalExtracted: 0, averagePrecision: 0 },
        warning: "Schema de auto-lesson metrics no inicializado. Ejecuta db:push o reinicia la app para aplicar ensureAppSchema.",
      });
    }
    logger.error({ err: message }, "AutoLesson precision error");
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
