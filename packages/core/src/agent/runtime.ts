/**
 * AgentRuntime — motor de ejecución del agente conversacional.
 *
 * Flujo principal:
 *   1. Recibe contenido del usuario + historial.
 *   2. Envía a Gemini con function declarations derivadas del SkillsRegistry.
 *   3. Si Gemini invoca una función, la resuelve vía SkillsRegistry.
 *   4. Maneja doble confirmación (pendingConfirmation → re-invoke).
 *   5. Repite hasta que Gemini devuelva texto final.
 *
 * Migración T-3: el runtime ya NO referencia TOOL_FUNCTIONS ni
 * ghlFunctionDeclarations directamente. Todo pasa por el SkillsRegistry.
 */

import { GoogleGenerativeAI, type GenerativeModel, type Content, type Part } from "@google/generative-ai";
import { SkillsRegistry, executeSkill } from "../skills/registry.js";
import type { SessionContext, SkillDeps } from "../skills/types.js";
import type { LessonStore } from "../learning/types.js";
import { searchLessons, formatLessonsAsContext } from "../learning/search.js";
import { logger } from "../logger.js";

export type ChatMessage = {
  role: "user" | "assistant";
  content: string | Part[];
};

export interface AgentRuntimeOptions {
  apiKeys: string[];
  systemPrompt: string;
  /** El registry ya debe tener todas las skills (formales + legacy bridge). */
  skillsRegistry: SkillsRegistry;
  /** Dependencias que las skills necesitan (ghl client, etc.). */
  skillDeps: SkillDeps;
  /** Contexto de sesión para validar permisos y multi-tenant. */
  sessionContext: SessionContext;
  /** Perfil opcional del agente (Ventas, Soporte, etc.) */
  agentProfile?: import("../agents/types.js").AgentProfile;
  /** Store de lecciones para RAG (opcional — sin él, no hay inyección de contexto). */
  lessonStore?: LessonStore;
  modelName?: string;
  maxIterations?: number;
  /** Callback opcional para interceptar ejecuciones de tools. */
  onToolCall?: (name: string, args: unknown, result: unknown) => Promise<void>;
}

export interface AgentRuntime {
  process(content: string | Part[], history: ChatMessage[]): Promise<string>;
  processStream(content: string | Part[], history: ChatMessage[]): AsyncGenerator<string>;
  generate(prompt: string): Promise<string>;
}

export function createAgentRuntime(opts: AgentRuntimeOptions): AgentRuntime {
  const {
    apiKeys,
    systemPrompt,
    skillsRegistry,
    skillDeps,
    sessionContext,
    agentProfile,
    lessonStore,
    modelName = "gemini-1.5-flash",
    maxIterations = 15,
    onToolCall,
  } = opts;

  let currentKeyIndex = 0;

  /**
   * Genera las declarations de Gemini filtradas por el rol de la sesión.
   * Si no hay skills registradas, devuelve un array vacío (modo sin tools).
   */
  function getToolDeclarations(): object[] {
    let decls = skillsRegistry.toGeminiDeclarations(sessionContext.role);
    
    // Filtrar por perfil de agente si aplica
    if (agentProfile?.allowedSkills) {
      decls = decls.filter(d => agentProfile.allowedSkills!.includes(d.name));
    }

    if (decls.length === 0) return [];
    return [{ functionDeclarations: decls }];
  }

  function getActiveModel(): GenerativeModel | null {
    if (apiKeys.length === 0) return null;
    const key = apiKeys[currentKeyIndex];
    if (!key) return null;
    const genAI = new GoogleGenerativeAI(key);
    const tools = getToolDeclarations();
    return genAI.getGenerativeModel({
      model: modelName,
      systemInstruction: agentProfile?.systemPrompt || systemPrompt,
      ...(tools.length > 0 ? { tools: tools as any } : {}),
    });
  }

  /**
   * Mapa de confirmaciones pendientes por nombre de skill.
   * Cuando una skill devuelve `pendingConfirmation`, guardamos el payload
   * para re-ejecutar con `ctx.confirmed = true` en la siguiente invocación.
   */
  const pendingConfirmations = new Map<string, unknown>();

  async function executeChatInteraction(
    model: GenerativeModel,
    content: string | Part[],
    historyFormatted: Content[],
  ): Promise<string> {
    const chat = model.startChat({ history: historyFormatted });
    let result = await chat.sendMessage(content as any);
    let response = result.response;

    let remaining = maxIterations;
    while (remaining-- > 0) {
      const candidate = response.candidates?.[0];
      const parts: any[] = candidate?.content?.parts || [];
      const functionCalls = parts.filter((p) => p.functionCall);

      if (functionCalls.length === 0) break;

      const functionResponses: Part[] = [];
      for (const part of functionCalls) {
        const fnName: string = part.functionCall.name;
        const fnArgs: Record<string, unknown> = part.functionCall.args || {};
        logger.info({ fnName, fnArgs }, "🔧 Tool Call");

        // ── Doble confirmación: si hay un payload pendiente para esta skill,
        //    re-ejecutar con confirmed=true ──────────────────────────────────
        let ctx = { ...sessionContext };
        let input: unknown = fnArgs;

        if (pendingConfirmations.has(fnName)) {
          // El modelo volvió a invocar la misma skill → interpretamos como confirmación
          ctx = { ...ctx, confirmed: true };
          input = pendingConfirmations.get(fnName);
          pendingConfirmations.delete(fnName);
        }

        // ── Ejecutar via registry ───────────────────────────────────────────
        const skillResult = await executeSkill({
          registry: skillsRegistry,
          name: fnName,
          ctx,
          input,
          deps: skillDeps,
        });

        let fnResult: unknown;

        if (!skillResult.ok && skillResult.pendingConfirmation) {
          // Skill quiere doble confirmación: guardar payload y devolver el preview
          pendingConfirmations.set(fnName, skillResult.pendingConfirmation.payload);
          fnResult = {
            status: "REQUIERE_CONFIRMACIÓN",
            preview: skillResult.pendingConfirmation.summary,
            instruction: "Muestra este preview al usuario y pregunta si procede. Si dice sí, vuelve a invocar la misma función.",
          };
          logger.warn({ fnName }, "⚠️ Confirmación pendiente");
        } else if (!skillResult.ok) {
          logger.error({ fnName, error: skillResult.error }, "❌ Skill Error");
          fnResult = { error: skillResult.error };
        } else {
          fnResult = skillResult.data;
        }

        if (onToolCall) {
          try {
            await onToolCall(fnName, fnArgs, fnResult);
          } catch (e) {
            logger.error({ e, fnName }, "Error in onToolCall callback");
          }
        }

        functionResponses.push({
          functionResponse: { name: fnName, response: fnResult as any },
        });
      }

      result = await chat.sendMessage(functionResponses as any);
      response = result.response;
    }

    return response.text().trim();
  }

  async function* executeChatStream(
    model: GenerativeModel,
    content: string | Part[],
    historyFormatted: Content[],
  ): AsyncGenerator<string> {
    const chat = model.startChat({ history: historyFormatted });
    let result = await chat.sendMessageStream(content as any);
    
    let remaining = maxIterations;
    while (remaining-- > 0) {
      let fullResponseText = "";
      
      // 1. Stream the current text response
      for await (const chunk of result.stream) {
        const text = chunk.text();
        fullResponseText += text;
        yield text;
      }

      const response = await result.response;
      const candidate = response.candidates?.[0];
      const parts: any[] = candidate?.content?.parts || [];
      const functionCalls = parts.filter((p) => p.functionCall);

      if (functionCalls.length === 0) break;

      const functionResponses: Part[] = [];
      for (const part of functionCalls) {
        const fnName: string = part.functionCall.name;
        const fnArgs: Record<string, unknown> = part.functionCall.args || {};
        logger.info({ fnName, fnArgs }, "🔧 Tool Call (Streaming)");

        let ctx = { ...sessionContext };
        let input: unknown = fnArgs;

        if (pendingConfirmations.has(fnName)) {
          ctx = { ...ctx, confirmed: true };
          input = pendingConfirmations.get(fnName);
          pendingConfirmations.delete(fnName);
        }

        const skillResult = await executeSkill({
          registry: skillsRegistry,
          name: fnName,
          ctx,
          input,
          deps: skillDeps,
        });

        let fnResult: unknown;
        if (!skillResult.ok && skillResult.pendingConfirmation) {
          pendingConfirmations.set(fnName, skillResult.pendingConfirmation.payload);
          fnResult = {
            status: "REQUIERE_CONFIRMACIÓN",
            preview: skillResult.pendingConfirmation.summary,
            instruction: "Muestra este preview al usuario y pregunta si procede. Si dice sí, vuelve a invocar la misma función.",
          };
          logger.warn({ fnName }, "⚠️ Confirmación pendiente");
        } else if (!skillResult.ok) {
          logger.error({ fnName, error: skillResult.error }, "❌ Skill Error");
          fnResult = { error: skillResult.error };
        } else {
          fnResult = skillResult.data;
        }

        if (onToolCall) {
          try {
            await onToolCall(fnName, fnArgs, fnResult);
          } catch (e) {
            logger.error({ e, fnName }, "Error in onToolCall callback (Stream)");
          }
        }

        functionResponses.push({
          functionResponse: { name: fnName, response: fnResult as any },
        });
      }

      // Re-invocar para procesar el resultado de la función
      result = await chat.sendMessageStream(functionResponses as any);
    }
  }

  async function process(content: string | Part[], chatHistory: ChatMessage[]): Promise<string> {
    if (apiKeys.length === 0) {
      return "*(Gravity en modo Fallback — falta GEMINI_API_KEYS).*";
    }

    // ── RAG: inyectar lecciones relevantes como contexto ────────────
    let augmentedContent = content;
    if (lessonStore && typeof content === "string") {
      try {
        const lessons = await searchLessons(lessonStore, content, sessionContext, 3);
        if (lessons.length > 0) {
          const lessonContext = formatLessonsAsContext(lessons);
          augmentedContent = `${content}\n\n${lessonContext}`;
          logger.info({ lessonCount: lessons.length }, "📚 RAG: Lessons injected");
        }
      } catch (err) {
        // RAG failure is non-fatal — proceed without lessons
        logger.warn({ err: err instanceof Error ? err.message : String(err) }, "RAG search failed, proceeding without lessons");
      }
    }

    const historyFormatted: Content[] = chatHistory.map((msg) => ({
      role: msg.role === "assistant" ? "model" : "user",
      parts: Array.isArray(msg.content) ? msg.content : [{ text: msg.content }],
    }));

    let attempts = 0;
    while (attempts < apiKeys.length) {
      const model = getActiveModel();
      if (!model) return "🚫 No hay modelo disponible.";
      try {
        return await executeChatInteraction(model, augmentedContent, historyFormatted);
      } catch (err: unknown) {
        const errorObj = err as { status?: number; message?: string };
        const isRateLimit = errorObj.status === 429 || (errorObj.message && errorObj.message.includes("429"));
        if (isRateLimit && apiKeys.length > 1) {
          currentKeyIndex = (currentKeyIndex + 1) % apiKeys.length;
          attempts++;
          logger.warn({ keyIndex: currentKeyIndex }, "🔄 [429 Error] Rotating Gemini Key");
        } else {
          logger.error({ error: err }, "❌ Gemini API Error");
          return "❌ Recibí un error inesperado al comunicarme con Gemini. Los detalles han sido registrados en el sistema.";
        }
      }
    }

    return "🚫 **Error crítico**: Todas las claves agotaron su cuota.";
  }

  async function* processStream(content: string | Part[], chatHistory: ChatMessage[]): AsyncGenerator<string> {
    if (apiKeys.length === 0) {
      yield "*(Gravity en modo Fallback — falta GEMINI_API_KEYS).*";
      return;
    }

    let augmentedContent = content;
    if (lessonStore && typeof content === "string") {
      try {
        const lessons = await searchLessons(lessonStore, content, sessionContext, 3);
        if (lessons.length > 0) {
          const lessonContext = formatLessonsAsContext(lessons);
          augmentedContent = `${content}\n\n${lessonContext}`;
          logger.info({ lessonCount: lessons.length }, "📚 RAG: Lessons injected (Stream)");
        }
      } catch (err) {
        logger.warn({ error: err }, "⚠️ RAG search failed in Stream");
      }
    }

    const historyFormatted: Content[] = chatHistory.map((msg) => ({
      role: msg.role === "assistant" ? "model" : "user",
      parts: Array.isArray(msg.content) ? msg.content : [{ text: msg.content }],
    }));

    const model = getActiveModel();
    if (!model) {
      yield "🚫 No hay modelo disponible.";
      return;
    }

    try {
      yield* executeChatStream(model, augmentedContent, historyFormatted);
    } catch (err: unknown) {
      logger.error({ error: err instanceof Error ? err.message : String(err) }, "❌ Gemini Stream Error");
      yield "❌ Recibí un error inesperado en el stream.";
    }
  }

  async function generate(prompt: string): Promise<string> {
    if (apiKeys.length === 0) return "Fallback: " + prompt;
    try {
      const model = getActiveModel();
      if (!model) return "🚫 No hay modelo disponible.";
      const result = await model.generateContent(prompt);
      return result.response.text();
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e);
      return "Error generando reporte: " + message;
    }
  }

  return { process, processStream, generate };
}
