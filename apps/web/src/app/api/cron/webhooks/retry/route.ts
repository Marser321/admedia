import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { webhookEvents } from "@/lib/db/schema";
import { eq, and, lt } from "drizzle-orm";
import { webhookDispatcher } from "@/lib/webhooks/dispatcher";
import { validateCronRequest } from "@/lib/cron-auth";
import { logger } from "@/lib/logger";

export type WebhookRetryDetail = {
  id: string;
  error: string;
};

export type WebhookRetrySummary = {
  attempted: number;
  succeeded: number;
  failed: number;
  details: WebhookRetryDetail[];
};

/**
 * GET /api/cron/webhooks/retry
 * 
 * Tarea de mantenimiento para reintentar webhooks fallidos.
 * Política:
 * - Status == 'failed'
 * - Attempts < 3
 * - Procesados en lotes de 10
 */
export async function GET(req: Request) {
  try {
    const cronAuthError = validateCronRequest(req);
    if (cronAuthError) return cronAuthError;

    // 1. Buscar eventos fallidos (reintentables)
    const pendingEvents = await db.select()
      .from(webhookEvents)
      .where(
        and(
          eq(webhookEvents.status, "failed"),
          lt(webhookEvents.attempts, 3)
        )
      )
      .limit(10);

    if (pendingEvents.length === 0) {
      return NextResponse.json({ success: true, message: "No pending webhooks to retry" });
    }

    const summary: WebhookRetrySummary = {
      attempted: pendingEvents.length,
      succeeded: 0,
      failed: 0,
      details: [],
    };

    // 2. Despachar secuencialmente (para no saturar el pool)
    for (const event of pendingEvents) {
      try {
        await webhookDispatcher.dispatch(event.id);
        summary.succeeded++;
      } catch (err) {
        summary.failed++;
        summary.details.push({ 
          id: event.id, 
          error: err instanceof Error ? err.message : String(err) 
        });
      }
    }

    logger.info(summary, "Webhook retry cron completed");

    return NextResponse.json({
      success: true,
      summary
    });

  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error({ err: message }, "Webhook retry cron fatal error");
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
