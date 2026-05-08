import { z } from "zod";
import { NextResponse } from "next/server";
import { db, sqlite } from "@/lib/db";
import { messages, conversations } from "@/lib/db/schema";
import { eq, asc } from "drizzle-orm";
import {
  extractLesson,
  createFtsLessonStore,
} from "@inteligencia/core";
import {
  getAuthedSession,
  validateLocationOwnership,
  AuthError,
} from "@/lib/auth-guard";
import { parseJsonBody, handleApiError } from "@/lib/validate-request";
import { logger } from "@/lib/logger";
import { makeTextGenerator } from "@/lib/text-generation";

const extractBodySchema = z.object({
  conversationId: z.string().min(1, "conversationId requerido"),
});

interface ConversationMessage {
  role: "user" | "assistant" | "system" | "tool";
  content: string;
}

export async function POST(req: Request) {
  try {
    const session = await getAuthedSession();
    const { conversationId } = await parseJsonBody(req, extractBodySchema);

    // Verify conversation exists + tenant ownership
    const conv = await db.query.conversations.findFirst({
      where: eq(conversations.id, conversationId),
    }) as typeof conversations.$inferSelect | undefined;
    if (!conv) {
      throw new AuthError("Conversación no encontrada", 404);
    }
    validateLocationOwnership(session, conv.locationId);

    // Get conversation history
    const history = await db.query.messages.findMany({
      where: eq(messages.conversationId, conversationId),
      orderBy: [asc(messages.createdAt)],
    }) as Array<typeof messages.$inferSelect>;

    if (history.length < 2) {
      return NextResponse.json(
        { error: "Conversación muy corta para extraer lección" },
        { status: 400 },
      );
    }

    const generateText = makeTextGenerator();

    const conversationHistory: ConversationMessage[] = history
      .filter((m): m is typeof m & { role: ConversationMessage["role"] } =>
        ["user", "assistant", "system", "tool"].includes(m.role),
      )
      .map((m) => ({ role: m.role as ConversationMessage["role"], content: m.content }));

    const result = await extractLesson({
      conversationHistory,
      generateFn: generateText,
    });

    if (!result.ok) {
      logger.warn({ conversationId, error: result.error }, "extractLesson falló");
      return NextResponse.json({ error: result.error }, { status: 502 });
    }

    if (result.skip) {
      return NextResponse.json({
        skipped: true,
        message: "Conversación trivial, sin lecciones extraíbles.",
      });
    }

    // Persist as candidate (FTS5 store — pgvector mode handled in core-bridge,
    // but lesson candidate persistence siempre va a SQLite local hoy.
    // TODO: refactor a usar el store unificado del core-bridge cuando pgvector
    // soporte candidates además de approved.)
    if (!sqlite) {
      return NextResponse.json(
        { error: "FTS lesson store no disponible en modo Postgres puro" },
        { status: 503 },
      );
    }
    const store = createFtsLessonStore(sqlite);
    const candidate = await store.insertCandidate({
      conversationId,
      locationId: conv.locationId,
      title: result.lesson!.title,
      problem: result.lesson!.problem,
      context: result.lesson!.context,
      stepsApplied: result.lesson!.stepsApplied,
      skillsUsed: result.lesson!.skillsUsed,
      outcome: result.lesson!.outcome,
      risks: result.lesson!.risks,
      tags: result.lesson!.tags,
      status: "pending",
      visibility: "cross-tenant",
      version: 1,
      supersededBy: null,
    });

    logger.info(
      { conversationId, candidateId: candidate.id, locationId: conv.locationId },
      "Lección candidata creada",
    );

    return NextResponse.json({ candidate });
  } catch (err) {
    return handleApiError(err, "/api/lessons/extract");
  }
}
