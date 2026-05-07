/**
 * Skill Interna: Generación de Alertas.
 * Permite al agente generar una alerta proactiva para el humano (ej: lead muy caliente, queja severa).
 */

import { z } from "zod";
import type { Skill } from "../types.js";

export const generateAlertInputSchema = z.object({
  severity: z.enum(["low", "medium", "high", "info"]).describe("Nivel de urgencia de la alerta."),
  message: z.string().min(1).describe("Mensaje de la alerta para el operador humano."),
  context: z.string().optional().describe("Contexto adicional o ID del contacto/conversación."),
});

export const generateAlert: Skill<z.infer<typeof generateAlertInputSchema>, { success: boolean }> = {
  name: "generate_alert",
  description: "Generar una alerta interna para el equipo humano de AD Media o el administrador de la sub-cuenta.",
  inputSchema: generateAlertInputSchema,
  requiredScopes: [], // Es interno, no toca GHL API directamente
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, input) {
    // Aquí iría la lógica para insertar la alerta en DB, enviar un email al admin,
    // o mandarla al canal de Telegram/Slack del equipo de AD Media.
    
    console.log(`[ALERTA GENERADA - ${input.severity.toUpperCase()}] Location: ${ctx.locationId}`);
    console.log(`Mensaje: ${input.message}`);
    if (input.context) console.log(`Contexto: ${input.context}`);

    return { ok: true, data: { success: true } };
  },
};

export const skills = [generateAlert];
