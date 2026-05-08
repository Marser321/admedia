/**
 * GET /api/cron/auto-lesson
 * 
 * Tarea programada (Cron) que:
 * 1. Encuentra conversaciones inactivas que no han sido procesadas para aprendizaje.
 * 2. Aplica la heurística de cierre (detectClose).
 * 3. Si se debe cerrar, extrae una lección (extractLesson) usando Gemini.
 * 4. Inserta la lección como 'pending' para revisión humana.
 * 5. Registra métricas para el feedback loop de Uroboros.
 */

import { NextResponse } from "next/server";
import { and, eq, isNull, lt } from "drizzle-orm";
import { extractLesson } from "@inteligencia/core";
import { db } from "@/lib/db";
import { conversations, messages, lessons, autoLessonMetrics } from "@/lib/db/schema";
import { detectClose, type CloseReason } from "@/lib/auto-lesson/close-detector";
import { makeTextGenerator } from "@/lib/text-generation";
import { validateCronRequest } from "@/lib/cron-auth";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const cronAuthError = validateCronRequest(req);
    if (cronAuthError) return cronAuthError;

    // 2. Buscar candidatos: conversaciones sin extraer lección y con actividad hace más de 1h
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 1000 * 60 * 60);

    const candidates = await db.query.conversations.findMany({
      where: and(
        isNull(conversations.lessonExtractedAt),
        lt(conversations.lastMessageAt, oneHourAgo)
      ),
      limit: 20
    }) as Array<typeof conversations.$inferSelect>;

    let processed = 0;
    let extracted = 0;
    const errors: string[] = [];

    const generateFn = makeTextGenerator();

    for (const conv of candidates) {
      try {
        // 3. Cargar historial
        const msgs = await db.query.messages.findMany({
          where: eq(messages.conversationId, conv.id),
          orderBy: messages.createdAt,
          columns: {
            role: true,
            content: true,
            createdAt: true,
            toolCalls: true
          }
        }) as Array<Pick<typeof messages.$inferSelect, "role" | "content" | "createdAt" | "toolCalls">>;

        // 4. Heurística de cierre
        const signal = detectClose({
          lastMessageAt: conv.lastMessageAt || new Date(0),
          messages: msgs.map((m) => ({
            role: m.role,
            content: m.content,
            createdAt: m.createdAt || new Date(),
            toolCalls: m.toolCalls,
          })),
          now,
        });

        if (!signal.shouldClose || signal.confidence < 0.7) {
          continue;
        }
        if (signal.reason === "none") {
          continue;
        }
        const closeReason: CloseReason = signal.reason;

        // 5. Extracción de lección
        const result = await extractLesson({
          conversationHistory: msgs.map((m) => ({ role: m.role, content: m.content })),
          generateFn,
        });

        if (result.ok && !result.skip && result.lesson) {
          // 6. Insertar lección pendiente
          const [newLesson] = await db.insert(lessons).values({
            title: result.lesson.title,
            problem: result.lesson.problem,
            context: result.lesson.context || "",
            stepsApplied: JSON.stringify(result.lesson.stepsApplied),
            skillsUsed: JSON.stringify(result.lesson.skillsUsed),
            outcome: result.lesson.outcome || "",
            risks: JSON.stringify(result.lesson.risks),
            tags: JSON.stringify(result.lesson.tags),
            status: "pending",
            locationId: conv.locationId,
            sourceConversationId: conv.id,
            confidence: Math.round(signal.confidence * 100)
          }).returning();

          // 7. Marcar conversación como cerrada
          await db.update(conversations).set({
            closedAt: now,
            closeReason,
            lessonExtractedAt: now
          }).where(eq(conversations.id, conv.id));

          // 8. Registrar métricas
          await db.insert(autoLessonMetrics).values({
            conversationId: conv.id,
            closeReason,
            semanticSignals: JSON.stringify(signal.evidence),
            extractedAt: now
          });

          extracted++;
        } else if (result.skip) {
          // Si decidió saltar porque no hay valor, marcamos para no re-procesar
          await db.update(conversations).set({
            lessonExtractedAt: now // Marcamos que ya se analizó
          }).where(eq(conversations.id, conv.id));
        }

        processed++;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        logger.error({ err: msg, conversationId: conv.id }, "AutoLesson processing error");
        errors.push(`${conv.id}: ${msg}`);
      }
    }

    return NextResponse.json({
      success: true,
      processed,
      extracted,
      scanned: candidates.length,
      errors: errors.length > 0 ? errors : undefined
    });

  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error({ err: message }, "AutoLesson cron fatal error");
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
