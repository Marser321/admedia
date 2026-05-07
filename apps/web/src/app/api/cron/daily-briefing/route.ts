/**
 * GET /api/cron/daily-briefing — Cron job para generar briefings diarios proactivos.
 *
 * Por cada locationId con conversaciones activas, genera un briefing breve
 * usando ProactiveAgent y lo inserta como mensaje "assistant" en una conversación
 * dedicada (o crea una nueva con título "Briefing diario").
 *
 * Protegido por CRON_SECRET (Vercel Cron / similar).
 *
 * Estado: implementación funcional con datos demo. La fase siguiente conecta
 * datos reales de GHL (leads sin contactar, tareas vencidas) — ver PHASE-14.
 */

import { NextResponse } from "next/server";
import { ProactiveAgent } from "@inteligencia/core";
import { db } from "@/lib/db";
import { conversations, messages, users } from "@/lib/db/schema";
import { sql } from "drizzle-orm";
import { validateCronRequest } from "@/lib/cron-auth";

export async function GET(req: Request) {
  const cronAuthError = validateCronRequest(req);
  if (cronAuthError) return cronAuthError;

  // 2. Check Gemini availability
  const geminiKey = process.env.GEMINI_API_KEYS?.split(",")[0]?.trim() || process.env.GEMINI_API_KEY;
  if (!geminiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEYS no configurado, no se puede generar briefing" },
      { status: 503 },
    );
  }

  try {
    // 3. Get distinct locationIds with at least one user
    //    (clientes tienen su locationId en users.locationId)
    const query = db
      .selectDistinct({ locationId: users.locationId })
      .from(users)
      .where(sql`${users.locationId} IS NOT NULL`);

    const locationRows = await ('all' in query ? (query as any).all() : query);

    const locationIds = (locationRows as any[]).map((r: any) => r.locationId).filter((x): x is string => !!x);

    if (locationIds.length === 0) {
      return NextResponse.json({
        success: true,
        message: "No hay locationIds activos para generar briefing",
        processed: 0,
      });
    }

    // 4. Build ProactiveAgent (minimal config — no skills needed for briefing generation)
    const agent = new ProactiveAgent({
      apiKeys: [geminiKey],
      systemPrompt: "",
      // skillsRegistry/skillDeps/sessionContext — required by AgentRuntimeOptions but
      // ProactiveAgent.generateDailyBriefing solo usa apiKeys + modelName.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);

    // 5. Per-location: gather context, generate briefing, insert as message
    const results: Array<{ locationId: string; status: "ok" | "skipped" | "error"; error?: string }> = [];

    for (const locationId of locationIds) {
      try {
        // Find any user of this location to attribute the conversation to
        const userQuery = db
          .select({ id: users.id })
          .from(users)
          .where(sql`${users.locationId} = ${locationId}`)
          .limit(1);

        const userRow = await ('get' in userQuery ? (userQuery as any).get() : (await userQuery)[0]);

        if (!userRow) {
          results.push({ locationId, status: "skipped", error: "Sin usuario asociado" });
          continue;
        }

        // Demo context — Phase 14 reemplazará con datos reales de GHL
        const contextData = `Datos de la sub-cuenta ${locationId}:\n- Leads pendientes: (TBD - integrar GHL)\n- Tareas vencidas: (TBD)`;

        const briefing = await agent.generateDailyBriefing(contextData);

        // Find or create a "Briefing diario" conversation
        const today = new Date();
        const todayLabel = `Briefing ${today.toISOString().slice(0, 10)}`;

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
        console.error(`[Cron] Error briefing ${locationId}:`, message);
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
    console.error("[Cron Error]", message);
    return NextResponse.json({ error: "Internal Server Error", message }, { status: 500 });
  }
}
