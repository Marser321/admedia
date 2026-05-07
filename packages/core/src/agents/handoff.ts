import type { AgentProfile } from "./types.js";
import type { AgentSessionContext } from "./prompt-builder.js";
import { GoogleGenerativeAI } from "@google/generative-ai";

export interface HandoffContext {
  sessionCtx: AgentSessionContext;
  conversationHistory: string; // Representación en texto de la conversación
}

export interface HandoffResult {
  summary: string;
  handoffMessage: string;
}

/**
 * Ejecuta el protocolo de handoff entre dos agentes.
 * Utiliza un LLM (Gemini Flash) para generar un resumen técnico desde la
 * perspectiva del agente saliente, proveyendo contexto empaquetado
 * al agente entrante.
 */
export async function executeHandoff(
  currentAgent: AgentProfile,
  targetAgent: AgentProfile,
  context: HandoffContext,
  apiKey: string
): Promise<HandoffResult> {
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

  const prompt = `
Eres el agente "${currentAgent.role}". Has decidido transferir esta conversación al agente "${targetAgent.role}".

Historial de la conversación:
---
${context.conversationHistory}
---

Instrucciones:
1. Escribe un resumen breve y técnico de lo que ha sucedido hasta ahora.
2. Identifica claramente cuál es el problema o solicitud pendiente que justifica la transferencia.
3. No saludes. Produce solo el bloque de resumen técnico para tu colega.
`.trim();

  try {
    const result = await model.generateContent(prompt);
    const summary = result.response.text().trim();

    const handoffMessage = `
[SYSTEM: HANDOFF PROTOCOL]
Transferencia desde: ${currentAgent.id} (${currentAgent.role})
Transferencia hacia: ${targetAgent.id} (${targetAgent.role})

Notas de entrega del agente saliente:
${summary}

Por favor, asume el control de la conversación a partir de este punto respetando tu perfil.
`.trim();

    return {
      summary,
      handoffMessage,
    };
  } catch (err: any) {
    throw new Error(`Error generando contexto de handoff: ${err.message}`);
  }
}
