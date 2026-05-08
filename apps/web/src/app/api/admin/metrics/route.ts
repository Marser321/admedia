/**
 * GET /api/admin/metrics — Agregaciones de la tabla `request_metric`.
 *
 * Solo internals. Calcula:
 * - Top endpoints por throughput (count)
 * - p50, p95, p99 por endpoint (aproximaciones in-memory desde sample)
 * - Error rate por endpoint
 * - Throughput por hora (últimas 24h)
 *
 * Query params:
 *   ?windowHours=  default 168 (7 días). Range a analizar.
 */

import { z } from "zod";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requestMetrics } from "@/lib/db/schema";
import { gte } from "drizzle-orm";
import { getAuthedSession, AuthError } from "@/lib/auth-guard";
import { parseQueryParams, handleApiError } from "@/lib/validate-request";
import { queryAll } from "@/lib/db/query-helpers";
import { logger } from "@/lib/logger";
import { isMissingSqliteTableError } from "@/lib/db/ensure-app-schema";

const querySchema = z.object({
  windowHours: z
    .string()
    .optional()
    .transform((v) => (v ? Math.max(1, Math.min(720, parseInt(v, 10) || 168)) : 168)),
});

interface MetricRow {
  endpoint: string;
  method: string;
  status: number;
  durationMs: number;
  createdAt: number | string | Date | null;
}

interface EndpointAggregate {
  endpoint: string;
  count: number;
  successCount: number;
  errorCount: number;
  errorRate: number;
  avgMs: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  minMs: number;
  maxMs: number;
}

function percentile(sortedAsc: number[], p: number): number {
  if (sortedAsc.length === 0) return 0;
  const idx = Math.min(sortedAsc.length - 1, Math.floor(sortedAsc.length * p));
  return sortedAsc[idx];
}

export async function GET(req: Request) {
  try {
    const session = await getAuthedSession();
    if (session.role !== "internal") {
      throw new AuthError("Solo usuarios internos pueden ver métricas", 403);
    }

    const url = new URL(req.url);
    const params = parseQueryParams(url, querySchema);
    const since = new Date(Date.now() - params.windowHours * 60 * 60 * 1000);

    let rows: MetricRow[] = [];
    try {
      rows = (await queryAll(
        db
          .select({
            endpoint: requestMetrics.endpoint,
            method: requestMetrics.method,
            status: requestMetrics.status,
            durationMs: requestMetrics.durationMs,
            createdAt: requestMetrics.createdAt,
          })
          .from(requestMetrics)
          .where(gte(requestMetrics.createdAt, since)),
      )) as MetricRow[];
    } catch (err) {
      if (isMissingSqliteTableError(err)) {
        logger.warn("request_metric table missing — devolviendo response vacío");
        return NextResponse.json({
          windowHours: params.windowHours,
          totalRequests: 0,
          endpoints: [],
          throughputByHour: [],
          warning: "request_metric tabla no inicializada todavía. Ejecutá `npm run db:push --workspace=web` o reiniciá el server.",
        });
      }
      throw err;
    }

    // Agregar por endpoint
    const byEndpoint = new Map<string, MetricRow[]>();
    for (const row of rows) {
      const list = byEndpoint.get(row.endpoint) ?? [];
      list.push(row);
      byEndpoint.set(row.endpoint, list);
    }

    const endpoints: EndpointAggregate[] = Array.from(byEndpoint.entries()).map(
      ([endpoint, list]) => {
        const durations = list.map((r) => r.durationMs).sort((a, b) => a - b);
        const errorCount = list.filter((r) => r.status >= 500).length;
        const successCount = list.filter((r) => r.status >= 200 && r.status < 400).length;
        const sum = durations.reduce((acc, d) => acc + d, 0);
        return {
          endpoint,
          count: list.length,
          successCount,
          errorCount,
          errorRate: list.length > 0 ? Math.round((errorCount / list.length) * 1000) / 10 : 0,
          avgMs: list.length > 0 ? Math.round(sum / list.length) : 0,
          p50Ms: percentile(durations, 0.5),
          p95Ms: percentile(durations, 0.95),
          p99Ms: percentile(durations, 0.99),
          minMs: durations[0] ?? 0,
          maxMs: durations[durations.length - 1] ?? 0,
        };
      },
    );

    endpoints.sort((a, b) => b.count - a.count);

    // Throughput por hora últimas 24h
    const throughputByHour: Array<{ hour: string; count: number }> = [];
    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recent = rows.filter((r) => {
      const ts = r.createdAt ? new Date(r.createdAt).getTime() : 0;
      return ts >= last24h.getTime();
    });
    const hourBuckets = new Map<string, number>();
    for (const r of recent) {
      if (!r.createdAt) continue;
      const d = new Date(r.createdAt);
      d.setMinutes(0, 0, 0);
      const key = d.toISOString();
      hourBuckets.set(key, (hourBuckets.get(key) ?? 0) + 1);
    }
    for (const [hour, count] of Array.from(hourBuckets.entries()).sort((a, b) =>
      a[0].localeCompare(b[0]),
    )) {
      throughputByHour.push({ hour, count });
    }

    return NextResponse.json({
      windowHours: params.windowHours,
      totalRequests: rows.length,
      endpoints: endpoints.slice(0, 50),
      throughputByHour,
    });
  } catch (err) {
    return handleApiError(err, "/api/admin/metrics");
  }
}
