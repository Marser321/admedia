import { auth } from "@/auth";
import { db } from "@/lib/db";
import { messages, conversations } from "@/lib/db/schema";
import { eq, asc } from "drizzle-orm";
import { extractLesson, createFtsLessonStore } from "@inteligencia/core";
import { loadConfig, createAgentRuntime, createSkillsRegistry, loadAgentPersona, createGhlClient } from "@inteligencia/core";
import Database from "better-sqlite3";
import { NextResponse } from "next/server";

const sqlite = new Database("sqlite.db");

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { conversationId } = await req.json();
  if (!conversationId) {
    return NextResponse.json({ error: "conversationId requerido" }, { status: 400 });
  }

  // Verify ownership
  const conv = await db.query.conversations.findFirst({
    where: eq(conversations.id, conversationId),
  });
  if (!conv) {
    return NextResponse.json({ error: "Conversación no encontrada" }, { status: 404 });
  }
  if (session.user.role === "client" && conv.locationId !== session.user.locationId) {
    return NextResponse.json({ error: "Sin acceso" }, { status: 403 });
  }

  // Get conversation history
  const history = await db.query.messages.findMany({
    where: eq(messages.conversationId, conversationId),
    orderBy: [asc(messages.createdAt)],
  });

  if (history.length < 2) {
    return NextResponse.json({ error: "Conversación muy corta para extraer lección" }, { status: 400 });
  }

  // Use runtime.generate for the extraction
  const config = loadConfig();
  const runtime = createAgentRuntime({
    apiKeys: config.geminiApiKeys,
    systemPrompt: "",
    skillsRegistry: createSkillsRegistry(),
    skillDeps: { ghl: createGhlClient({ ...config.ghl, locationId: conv.locationId }) },
    sessionContext: { userId: session.user.id, role: session.user.role, locationId: conv.locationId },
  });

  const result = await extractLesson({
    conversationHistory: (history as any[]).map((m: any) => ({ role: m.role, content: m.content })),
    generateFn: (prompt) => runtime.generate(prompt),
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 500 });
  }

  if (result.skip) {
    return NextResponse.json({ skipped: true, message: "Conversación trivial, sin lecciones extraíbles." });
  }

  // Persist as candidate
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

  return NextResponse.json({ candidate });
}
