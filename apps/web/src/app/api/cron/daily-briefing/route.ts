/**
 * GET /api/cron/daily-briefing - Cron job para generar briefings diarios proactivos.
 *
 * Por cada locationId con conversaciones activas, genera un briefing breve
 * usando la capa IA multi-proveedor y lo inserta como mensaje "assistant" en una
 * conversacion dedicada.
 *
 * Protegido por CRON_SECRET (Vercel Cron / similar).
 */

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { conversations, messages, users } from "@/lib/db/schema";
import { sql } from "drizzle-orm";
import { validateCronRequest } from "@/lib/cron-auth";
import { queryAll, queryFirst } from "@/lib/db/query-helpers";
import { logger } from "@/lib/logger";
import { makeTextGenerator } from "@/lib/text-generation";

type LocationRow = { locationId: string | null };
type UserIdRow = { id: string };

export async function GET(req: Request) {
  const cronAuthError = validateCronRequest(req);
  if (cronAuthError) return cronAuthError;

  try {
    const query = db
      .selectDistinct({ locationId: users.locationId })
      .from(users)
      .where(sql`${users.locationId} IS NOT NULL`);

    const locationRows = await queryAll<LocationRow>(query);
    const locationIds = locationRows.map((r) => r.locationId).filter((x): x is string => !!x);

    if (locationIds.length === 0) {
      return NextResponse.json({
        success: true,
        message: "No hay locationIds activos para generar briefing",
        processed: 0,
      });
    }

    const generateText = makeTextGenerator();
    const results: Array<{ locationId: string; status: "ok" | "skipped" | "error"; error?: string }> = [];

    for (const locationId of locationIds) {
      try {
        const userQuery = db
          .select({ id: users.id })
          .from(users)
          .where(sql`${users.locationId} = ${locationId}`)
          .limit(1);

        const userRow = await queryFirst<UserIdRow>(userQuery);
        if (!userRow) {
          results.push({ locationId, status: "skipped", error: "Sin usuario asociado" });
          continue;
        }

        const contextData = `Datos de la sub-cuenta ${locationId}:\n- Leads pendientes: (TBD - integrar GHL)\n- Tareas vencidas: (TBD)`;
        const briefing = await generateText(`Genera un briefing diario breve para la cuenta basada en estos datos:\n\n${contextData}`);
        const todayLabel = `Briefing ${new Date().toISOString().slice(0, 10)}`;

        const [conv] = await db
          .insert(conversations)
          .values({
            userId: userRow.id,
            locationId,
            title: todayLabel,
          })
          .returning();

        await db.insert(messages).values({
          conversationId: conv.id,
          role: "assistant",
          content: briefing,
        });

        results.push({ locationId, status: "ok" });
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        logger.error({ err: message, locationId }, "[Cron] Error generando briefing");
        results.push({ locationId, status: "error", error: message });
      }
    }

    const ok = results.filter((r) => r.status === "ok").length;
    return NextResponse.json({
      success: true,
      processed: results.length,
      okCount: ok,
      results,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error({ err: message }, "[Cron] daily-briefing fatal");
    return NextResponse.json({ error: "Internal Server Error", message }, { status: 500 });
  }
}
