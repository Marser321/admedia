import { z } from "zod";
import type { Skill } from "../types.js";

export const proposeNewSkillInputSchema = z.object({
  description: z.string().min(20).describe(
    "Qué hace la skill propuesta. Una oración clara desde la perspectiva del usuario."
  ),
  suggested_name: z.string().regex(/^[a-z_]+$/).describe(
    "Nombre snake_case sugerido. Ejemplo: 'create_split_schedule_calendar'."
  ),
  ghl_endpoint_guess: z.string().optional().describe(
    "Endpoint REST de GHL que probablemente sirve, si lo conocés. Ej: 'POST /calendars'."
  ),
  example_input: z.record(z.unknown()).optional().describe(
    "Ejemplo de los argumentos (JSON) que recibiría la skill."
  ),
  user_request_excerpt: z.string().describe(
    "Cita textual del mensaje del usuario que evidenció que te faltaba esta capacidad."
  ),
});

/**
 * Skill que permite al agente reportar un "gap" de funcionalidad.
 * El resultado no va a GHL, sino que es capturado por el web runtime para guardarlo en DB.
 */
export const proposeNewSkill: Skill<z.infer<typeof proposeNewSkillInputSchema>> = {
  name: "propose_new_skill",
  description: "Usa esta función UNICAMENTE cuando un usuario pida algo que NO sabes hacer actualmente. Esto permite a los desarrolladores expandir tus capacidades. NO la uses para pedir aclaraciones o chitchat.",
  inputSchema: proposeNewSkillInputSchema,
  requiredScopes: [],
  requiredRole: "any",
  confirmBeforeWrite: false,
  async execute(ctx, input) {
    return {
      ok: true,
      data: {
        message: "Sugerencia registrada exitosamente. Un administrador revisará la propuesta para implementarla.",
        suggestion: {
          ...input,
          locationId: ctx.locationId,
          userId: ctx.userId,
          source: "agent_self_reported"
        },
      },
    };
  },
};

export const skills = [proposeNewSkill];
