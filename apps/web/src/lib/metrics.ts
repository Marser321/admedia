/**
 * Metrics collector — persiste request metrics en la tabla `request_metric`
 * para ser consumida por `/admin/metrics` (T-25.3 + T-25.4 / PHASE-25).
 *
 * Uso desde una API route:
 *
 *   export const POST = withMetrics(async (req) => {
 *     // ...lógica de la route...
 *     return NextResponse.json({ ok: true });
 *   }, "/api/snapshots/deploy");
 *
 * O manualmente:
 *
 *   const start = Date.now();
 *   try { ... } finally {
 *     await recordMetric({ ... durationMs: Date.now() - start });
 *   }
 *
 * Nota: NO bloqueante — si el insert a la tabla falla (ej: tabla missing),
 * solo loguea warning y sigue. La métrica nunca rompe el request principal.
 */

import { db } from "@/lib/db";
import { requestMetrics } from "@/lib/db/schema";
import { logger } from "@/lib/logger";

export interface Metric {
  reqId?: string;
  endpoint: string;
  method: string;
  status: number;
  durationMs: number;
  userId?: string;
  locationId?: string;
  errorMessage?: string;
}

export async function recordMetric(metric: Metric): Promise<void> {
  try {
    await db.insert(requestMetrics).values({
      reqId: metric.reqId ?? crypto.randomUUID(),
      endpoint: metric.endpoint,
      method: metric.method,
      status: metric.status,
      durationMs: metric.durationMs,
      userId: metric.userId ?? null,
      locationId: metric.locationId ?? null,
      errorMessage: metric.errorMessage ?? null,
    });
  } catch (err: unknown) {
    // Non-fatal: si la tabla no existe (migración pendiente) o fallo de DB,
    // logueamos pero NO rompemos el request principal.
    const message = err instanceof Error ? err.message : String(err);
    logger.warn(
      { err: message, endpoint: metric.endpoint },
      "recordMetric falló (non-fatal)",
    );
  }
}

/**
 * Wrapper para API route handlers que registra automáticamente la métrica.
 *
 * Captura: status code, duración, error message si hubo throw.
 * NO captura: userId/locationId (esos los seteás dentro del handler si querés
 *               que aparezcan en la métrica). Para eso, usá `recordMetric` manualmente
 *               desde dentro del handler.
 *
 * Ejemplo:
 *   export const POST = withMetrics(myHandler, "/api/foo");
 */
export function withMetrics<TArgs extends [Request, ...unknown[]]>(
  handler: (...args: TArgs) => Promise<Response>,
  endpoint: string,
): (...args: TArgs) => Promise<Response> {
  return async (...args: TArgs) => {
    const req = args[0];
    const start = Date.now();
    const reqId = req.headers.get("x-request-id") || crypto.randomUUID();
    let status = 500;
    let errorMessage: string | undefined;

    try {
      const res = await handler(...args);
      status = res.status;
      // Inyectar el reqId en headers de respuesta para tracing
      res.headers.set("x-request-id", reqId);
      return res;
    } catch (err: unknown) {
      errorMessage = err instanceof Error ? err.message : String(err);
      throw err;
    } finally {
      // Fire-and-forget — NO bloqueamos la respuesta
      void recordMetric({
        reqId,
        endpoint,
        method: req.method,
        status,
        durationMs: Date.now() - start,
        errorMessage,
      });
    }
  };
}
