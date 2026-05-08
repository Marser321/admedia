/**
 * POST /api/chat — Endpoint principal del chat con el agente.
 *
 * Flujo:
 * 1. Validar auth (usuario logueado)
 * 2. Obtener o crear conversación en DB
 * 3. Guardar mensaje del usuario
 * 4. Recuperar historial de la conversación
 * 5. Crear runtime via core-bridge y procesar
 * 6. Guardar respuesta del asistente
 * 7. Devolver { reply, conversationId }
 *
 * Fallback: si el core engine no está configurado (sin GEMINI_API_KEYS),
 * devuelve 503 y el frontend usa su smart fallback.
 */

import { db } from "@/lib/db";
import { conversations, messages, actionLogs, users, skillSuggestions } from "@/lib/db/schema";
import { eq, asc } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getAuthedSession, handleAuthError } from "@/lib/auth-guard";
import {
  createWebRuntime,
  isCoreAvailable,
  type ChatMessage,
  type WebSessionInfo,
} from "@/lib/core-bridge";
import { requestLogger } from "@/lib/logger";
import { recordMetric } from "@/lib/metrics";

type SkillSuggestionPayload = {
  description: string;
  suggested_name: string;
  ghl_endpoint_guess?: string;
  example_input?: unknown;
  user_request_excerpt: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getSkillSuggestion(result: unknown): SkillSuggestionPayload | null {
  if (!isRecord(result) || result.ok !== true || !isRecord(result.data)) return null;
  const suggestion = result.data.suggestion;
  if (!isRecord(suggestion)) return null;
  if (typeof suggestion.description !== "string" || typeof suggestion.suggested_name !== "string") {
    return null;
  }

  return {
    description: suggestion.description,
    suggested_name: suggestion.suggested_name,
    ghl_endpoint_guess:
      typeof suggestion.ghl_endpoint_guess === "string" ? suggestion.ghl_endpoint_guess : undefined,
    example_input: suggestion.example_input,
    user_request_excerpt:
      typeof suggestion.user_request_excerpt === "string"
        ? suggestion.user_request_excerpt
        : "",
  };
}

export async function POST(req: Request) {
  const start = Date.now();
  const requestId = req.headers.get("x-request-id") || crypto.randomUUID();
  let session;
  try {
    session = await getAuthedSession();
  } catch (error) {
    return handleAuthError(error);
  }

  const { content: rawContent, conversationId, proposal, agentId } = await req.json();
  let content = rawContent;
  if (!content) {
    return NextResponse.json({ error: "Contenido requerido" }, { status: 400 });
  }

  // Handle blueprint approval (from ActionProposalCard)
  if (content === "APROBADO_EJECUTAR_BLUEPRINT" && proposal) {
    content = `APROBADO_EJECUTAR_BLUEPRINT. Por favor, ejecuta las tools necesarias para implementar este blueprint paso a paso. No te detengas hasta completar todos los pasos:\n\n${JSON.stringify(proposal, null, 2)}`;
  }

  // Fetch user GHL settings from DB
  const userRecord = await db.query.users.findFirst({
    where: eq(users.id, session.userId),
  });

  const { getValidGhlAccessToken } = await import("@/lib/ghl-token-manager");
  const tokenResult = await getValidGhlAccessToken(session.userId);
  const userGhlKey = tokenResult.accessToken || process.env.GHL_API_KEY || null;
  const scopes = tokenResult.scopes;
  
  const role = session.role;
  const locationId = userRecord?.locationId || session.locationId || process.env.GHL_LOCATION_ID || "demo-location";

  // 1. Obtener o crear conversación
  let convId = conversationId;
  if (!convId) {
    const [newConv] = await db
      .insert(conversations)
      .values({
        userId: session.userId,
        locationId,
        title: content.slice(0, 50) + (content.length > 50 ? "..." : ""),
      })
      .returning();
    convId = newConv.id;
  }

  // 2. Guardar mensaje del usuario
  await db.insert(messages).values({
    conversationId: convId,
    role: "user",
    content,
  });

  // 3. Check if core engine is available
  if (!isCoreAvailable()) {
    return NextResponse.json(
      {
        error: "Core engine no disponible. Configura GEMINI_API_KEYS en las variables de entorno.",
        conversationId: convId,
      },
      { status: 503 },
    );
  }

  const webSession: WebSessionInfo = {
    userId: session.userId,
    role,
    locationId,
    ghlApiKey: userGhlKey,
    scopes,
  };

  const log = requestLogger({ reqId: requestId, userId: session.userId, locationId });
  log.info({ agentId, hasCustomKey: !!userGhlKey }, "Iniciando procesamiento de chat");
  
  interface ToolCallTrace {
    name: string;
    args: unknown;
    result: unknown;
  }
  const toolCallsMade: ToolCallTrace[] = [];
  const onToolCall = async (name: string, args: unknown, result: unknown) => {
    toolCallsMade.push({ name, args, result });
    if (name === "propose_new_skill") {
      const suggestion = getSkillSuggestion(result);
      if (!suggestion) return;

      try {
        await db.insert(skillSuggestions).values({
          description: suggestion.description,
          suggestedName: suggestion.suggested_name,
          ghlEndpointGuess: suggestion.ghl_endpoint_guess,
          exampleInput: JSON.stringify(suggestion.example_input),
          userRequestExcerpt: suggestion.user_request_excerpt,
          source: "agent_self_reported",
          locationId: locationId,
          userId: session.userId
        });
        log.info({ skillName: suggestion.suggested_name }, "Nueva skill sugerida y guardada en DB.");
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        log.error({ err: message }, "Error guardando sugerencia de skill");
      }
    }
  };
  
  const runtime = createWebRuntime(webSession, agentId, onToolCall);
  if (!runtime) {
    return NextResponse.json(
      {
        error: "No se pudo inicializar el runtime del agente.",
        conversationId: convId,
      },
      { status: 503 },
    );
  }

  // 5. Retrieve conversation history
  const historyRows = await db.query.messages.findMany({
    where: eq(messages.conversationId, convId),
    orderBy: asc(messages.createdAt),
    columns: {
      role: true,
      content: true,
    }
  }) as Array<Pick<typeof messages.$inferSelect, "role" | "content">>;

  // Convert to ChatMessage[] — only include user/assistant messages, skip the last user message (it's the current one)
  const history: ChatMessage[] = historyRows
    .filter((m): m is typeof m & { role: "user" | "assistant" } =>
      m.role === "user" || m.role === "assistant",
    )
    .slice(0, -1) // Remove the message we just inserted
    .map((m) => ({ role: m.role, content: m.content }));

  // 6. Process with the agent (STREAMING)
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let fullReply = "";
      const startTime = Date.now();
      
      try {
        for await (const chunk of runtime.processStream(content, history)) {
          fullReply += chunk;
          // Format as SSE
          const data = JSON.stringify({ chunk });
          controller.enqueue(encoder.encode(`data: ${data}\n\n`));
        }

        const duration = Date.now() - startTime;

        // 7. Finalize and persist
        await db.insert(messages).values({
          conversationId: convId,
          role: "assistant",
          content: fullReply,
          toolCalls: toolCallsMade.length > 0 ? JSON.stringify(toolCallsMade) : null,
        });

        await db
          .update(conversations)
          .set({ lastMessageAt: new Date() })
          .where(eq(conversations.id, convId));

        await db.insert(actionLogs).values({
          conversationId: convId,
          locationId,
          type: "LLM_THOUGHT",
          status: "success",
          method: "POST",
          endpoint: "/api/chat",
          params: JSON.stringify({ contentLength: content.length, historyLength: history.length, stream: true }),
          result: JSON.stringify({ replyLength: fullReply.length }),
          duration,
        });

        // Send end signal
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ done: true, conversationId: convId })}\n\n`));
        controller.close();
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        log.error({ err: message }, "Stream Error");
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: message })}\n\n`));
        controller.close();
      } finally {
        const duration = Date.now() - start;
        await recordMetric({
          reqId: requestId,
          endpoint: "/api/chat",
          method: "POST",
          status: 200, // En stream asumimos 200 si empezó
          durationMs: duration,
          userId: session.userId,
          locationId
        });
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
    },
  });
}
