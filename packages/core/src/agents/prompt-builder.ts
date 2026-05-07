import type { AgentProfile } from "./types.js";

export interface AgentSessionContext {
  locationId: string;
  role: string;
  userId?: string;
  [key: string]: any;
}

/**
 * Construye el System Prompt dinámico para un agente específico,
 * inyectando su personalidad, restricciones y contexto de la sesión.
 */
export function buildAgentContext(agent: AgentProfile, context: AgentSessionContext): string {
  const toolsList = agent.allowedSkills.length > 0
    ? agent.allowedSkills.map(t => `- ${t}`).join("\n")
    : "Ninguna herramienta técnica permitida.";

  return `
---
PERFIL DE AGENTE: ${agent.role}
ID: ${agent.id}
---

${agent.systemPrompt}

---
CONTEXTO DE SESIÓN
---
Location ID: ${context.locationId}
Nivel de Acceso: ${context.role}
${context.userId ? `ID Usuario: ${context.userId}` : ""}

---
HERRAMIENTAS PERMITIDAS
---
Tienes acceso a las siguientes skills/herramientas. No intentes sugerir ni usar herramientas que no estén listadas aquí.
Si necesitas usar una herramienta, usa los nombres exactos:
${toolsList}

---
REGLAS GLOBALES (Inteligencia CRM)
---
1. Si una acción modifica GHL (ej: crear, actualizar, desplegar), siempre debes presentar un resumen primero y esperar la confirmación del usuario ("Sí, procede").
2. Si un usuario te pide algo fuera de tus herramientas permitidas, indica educadamente que tu perfil de ${agent.role} no tiene acceso a esa función, y sugiere transferir al agente adecuado si es posible.
3. Tus respuestas deben mantenerse fieles a la personalidad descrita arriba.
`.trim();
}
