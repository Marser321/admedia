import { z } from "zod";
import type { Skill } from "../types.js";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { createAgentRegistry } from "../../agents/registry.js";

export const agentRouterInputSchema = z.object({
  query: z.string().describe("El mensaje o instrucción original del usuario que necesita ser ruteado."),
});

export const agentRouter: Skill<z.infer<typeof agentRouterInputSchema>, { routedAgentId: string }> = {
  name: "agent_router",
  description: "Enruta una consulta del usuario al agente especialista adecuado (Ventas, Soporte, Estrategia).",
  inputSchema: agentRouterInputSchema,
  requiredScopes: [],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(_ctx, input) {
    try {
      const keysStr = process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY;
      if (!keysStr) {
        return { ok: false, error: "GEMINI_API_KEYS no configurado para el router." };
      }

      const keys = keysStr.split(",").map((k) => k.trim()).filter(Boolean);
      const firstKey = keys[0];
      if (!firstKey) {
        return { ok: false, error: "GEMINI_API_KEYS vacío después de parsing." };
      }

      const genAI = new GoogleGenerativeAI(firstKey);
      const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

      const registry = createAgentRegistry();
      const agents = registry.list();

      const prompt = `
Clasifica la siguiente consulta del usuario y decide cuál de estos perfiles de agente debe atenderla.
Responde ÚNICAMENTE con el ID del agente seleccionado (sin comillas, sin explicaciones).

Perfiles disponibles:
${agents.map((a) => `- ID: ${a.id} | Rol: ${a.role} | Especialidad: ${a.systemPrompt.slice(0, 100)}...`).join("\n")}

Consulta del usuario:
"${input.query}"
      `.trim();

      const result = await model.generateContent(prompt);
      const text = result.response.text().trim().toLowerCase();

      // Validar si el agente devuelto existe en el registro
      if (registry.getAgent(text)) {
        return { ok: true, data: { routedAgentId: text } };
      }

      // Fallback a soporte si no entiende
      return { ok: true, data: { routedAgentId: "soporte" } };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const skills = [agentRouter];
