/**
 * Skill Interna: Generación de Alertas.
 * Permite al agente generar una alerta proactiva para el humano (ej: lead muy caliente, queja severa).
 */

import { z } from "zod";
import type { Skill } from "../types.js";
import { logger } from "../../logger.js";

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
    
    // Estructurado para que un consumer (Slack/Telegram/email) pueda subscribirse al log stream
    const level = input.severity === "high" ? "error" : input.severity === "medium" ? "warn" : "info";
    logger[level](
      {
        kind: "ALERT",
        severity: input.severity,
        locationId: ctx.locationId,
        userId: ctx.userId,
        message: input.message,
        context: input.context,
      },
      `Alerta ${input.severity}: ${input.message}`,
    );

    return { ok: true, data: { success: true } };
  },
};

export const skills = [generateAlert];
