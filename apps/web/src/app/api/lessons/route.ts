/**
 * GET /api/lessons — Lista lecciones con filtro multi-tenant.
 * POST /api/lessons — CRUD de lecciones (create, approve, reject, update).
 *
 * Seguridad (D-08):
 * - Clientes solo ven lecciones de su locationId + cross-tenant.
 * - Internos ven todo (pueden filtrar con ?locationId=).
 * - Mutaciones validan ownership del locationId.
 */

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { lessons, autoLessonMetrics } from "@/lib/db/schema";
import { eq, and, or, isNull, desc } from "drizzle-orm";
import {
  getAuthedSession,
  getEffectiveLocationId,
  validateLocationOwnership,
  handleAuthError,
} from "@/lib/auth-guard";
import { isMissingSqliteTableError } from "@/lib/db/ensure-app-schema";
import { logger } from "@/lib/logger";
import { queryAll } from "@/lib/db/query-helpers";

export async function GET(req: Request) {
  try {
    const session = await getAuthedSession();
    const { searchParams } = new URL(req.url);
    const requestedLocationId = searchParams.get("locationId");

    const effectiveLocationId = getEffectiveLocationId(session, requestedLocationId);

    let allLessons;

    if (effectiveLocationId) {
      // Filtered: show lessons for this locationId + cross-tenant lessons
      const query = db
        .select({
          lesson: lessons,
          metric: autoLessonMetrics,
        })
        .from(lessons)
        .leftJoin(autoLessonMetrics, eq(lessons.sourceConversationId, autoLessonMetrics.conversationId))
        .where(
          or(
            eq(lessons.locationId, effectiveLocationId),
            eq(lessons.visibility, "cross-tenant"),
            isNull(lessons.locationId),
          ),
        )
        .orderBy(desc(lessons.createdAt));
      
      allLessons = await queryAll(query);
    } else {
      // Internal without filter: show all
      const query = db
        .select({
          lesson: lessons,
          metric: autoLessonMetrics,
        })
        .from(lessons)
        .leftJoin(autoLessonMetrics, eq(lessons.sourceConversationId, autoLessonMetrics.conversationId))
        .orderBy(desc(lessons.createdAt));
      
      allLessons = await queryAll(query);
    }

    // Parse JSON fields and flatten
    interface LessonWithMetric {
      lesson: typeof lessons.$inferSelect;
      metric: typeof autoLessonMetrics.$inferSelect | null;
    }
    const parsed = (allLessons as LessonWithMetric[]).map(({ lesson: l, metric: m }) => ({
      ...l,
      stepsApplied: JSON.parse(l.stepsApplied || "[]"),
      skillsUsed: JSON.parse(l.skillsUsed || "[]"),
      risks: JSON.parse(l.risks || "[]"),
      tags: JSON.parse(l.tags || "[]"),
      // Phase 19 metadata
      autoMetric: m
        ? {
            closeReason: m.closeReason,
            semanticSignals: JSON.parse(m.semanticSignals || "[]"),
            curatorAction: m.curatorAction,
          }
        : null,
    }));

    return NextResponse.json({ lessons: parsed });
  } catch (error: unknown) {
    if (error && typeof error === "object" && "statusCode" in error) {
      return handleAuthError(error);
    }
    const message = error instanceof Error ? error.message : String(error);
    if (isMissingSqliteTableError(error)) {
      return NextResponse.json({
        lessons: [],
        warning: "Schema de auto-lesson metrics no inicializado. Ejecuta db:push o reinicia la app para aplicar ensureAppSchema.",
      });
    }
    logger.error({ err: message }, "GET /api/lessons error");
    return NextResponse.json({ lessons: [], error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getAuthedSession();
    const body = await req.json();
    const { action, lessonId, updates, lesson: newLesson } = body;

    // CREATE
    if (action === "create" && newLesson) {
      // Clients can only create lessons for their own locationId
      const lessonLocationId = newLesson.locationId || session.locationId || null;
      validateLocationOwnership(session, lessonLocationId);

      const inserted = await db
        .insert(lessons)
        .values({
          title: newLesson.title,
          problem: newLesson.problem,
          context: newLesson.context || "",
          stepsApplied: JSON.stringify(newLesson.stepsApplied || []),
          skillsUsed: JSON.stringify(newLesson.skillsUsed || []),
          outcome: newLesson.outcome || "",
          risks: JSON.stringify(newLesson.risks || []),
          tags: JSON.stringify(newLesson.tags || []),
          visibility: newLesson.visibility || "private",
          confidence: newLesson.confidence || 50,
          status: "pending",
          locationId: lessonLocationId,
          sourceConversationId: newLesson.sourceConversationId || null,
        })
        .returning();

      return NextResponse.json({ ok: true, lesson: inserted[0] });
    }

    // APPROVE — only internals
    if (action === "approve" && lessonId) {
      if (session.role !== "internal") {
        return NextResponse.json(
          { error: "Solo usuarios internos pueden aprobar lecciones" },
          { status: 403 },
        );
      }
      await db
        .update(lessons)
        .set({ status: "approved", approvedAt: new Date(), approvedBy: session.userId })
        .where(eq(lessons.id, lessonId));
      return NextResponse.json({ ok: true });
    }

    // REJECT — only internals
    if (action === "reject" && lessonId) {
      if (session.role !== "internal") {
        return NextResponse.json(
          { error: "Solo usuarios internos pueden rechazar lecciones" },
          { status: 403 },
        );
      }
      await db
        .update(lessons)
        .set({ status: "rejected" })
        .where(eq(lessons.id, lessonId));
      
      // Si era auto-extraída, marcar en métricas
      const lessonObj = await db.query.lessons.findFirst({ where: eq(lessons.id, lessonId) });
      if (lessonObj?.sourceConversationId) {
        await db.update(autoLessonMetrics)
          .set({ curatorAction: "rejected", curatedAt: new Date() })
          .where(eq(autoLessonMetrics.conversationId, lessonObj.sourceConversationId));
      }

      return NextResponse.json({ ok: true });
    }

    // WRONG TRIGGER — only internals
    if (action === "wrong_trigger" && lessonId) {
      if (session.role !== "internal") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      
      const lessonObj = await db.query.lessons.findFirst({ where: eq(lessons.id, lessonId) });
      if (lessonObj?.sourceConversationId) {
        await db.update(autoLessonMetrics)
          .set({ curatorAction: "wrong_trigger", curatedAt: new Date() })
          .where(eq(autoLessonMetrics.conversationId, lessonObj.sourceConversationId));
      }
      
      // Also reject the lesson
      await db.update(lessons).set({ status: "rejected" }).where(eq(lessons.id, lessonId));
      
      return NextResponse.json({ ok: true });
    }

    // UPDATE
    if (action === "update" && lessonId && updates) {
      // Verify ownership for clients before updating
      if (session.role === "client") {
        const existing = await db.query.lessons.findFirst({ where: eq(lessons.id, lessonId) });
        if (existing) {
          validateLocationOwnership(session, existing.locationId);
        }
      }

      const updateData: Record<string, unknown> = {};
      if (updates.title !== undefined) updateData.title = updates.title;
      if (updates.problem !== undefined) updateData.problem = updates.problem;
      if (updates.outcome !== undefined) updateData.outcome = updates.outcome;
      if (updates.context !== undefined) updateData.context = updates.context;
      if (updates.stepsApplied !== undefined)
        updateData.stepsApplied = JSON.stringify(updates.stepsApplied);
      if (updates.tags !== undefined) updateData.tags = JSON.stringify(updates.tags);
      if (updates.confidence !== undefined) updateData.confidence = updates.confidence;

      await db.update(lessons).set(updateData).where(eq(lessons.id, lessonId));

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error: unknown) {
    if (error && typeof error === "object" && "statusCode" in error) {
      return handleAuthError(error);
    }
    const message = error instanceof Error ? error.message : String(error);
    logger.error({ err: message }, "POST /api/lessons error");
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
