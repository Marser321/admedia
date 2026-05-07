/**
 * Skill Interna: plan_architecture
 * Permite al agente razonar y diseñar una solución compleja en GoHighLevel
 * antes de ejecutar comandos individuales.
 */

import { z } from "zod";
import type { Skill } from "../types.js";

// El schema del Blueprint que el agente debe generar
export const blueprintSchema = z.object({
  title: z.string().describe("Título de la arquitectura propuesta."),
  summary: z.string().describe("Breve explicación de por qué esta es la mejor solución."),
  steps: z.array(z.object({
    type: z.enum(["custom_field", "pipeline", "workflow", "tag", "form", "other"]),
    name: z.string().describe("Nombre del recurso a crear."),
    description: z.string().describe("Detalles adicionales o propósito del recurso."),
    dependencies: z.array(z.string()).optional().describe("Nombres de recursos que deben crearse primero."),
  })).describe("Lista secuencial de recursos a construir."),
});

export const planArchitectureInputSchema = z.object({
  goalDescription: z.string().min(1).describe("Descripción detallada del problema o sistema que el usuario quiere construir."),
  proposedBlueprint: blueprintSchema.describe("El plan arquitectónico que tú, como experto, has diseñado para resolver el problema."),
});

export const planArchitecture: Skill<z.infer<typeof planArchitectureInputSchema>, { success: boolean; blueprint: any }> = {
  name: "plan_architecture",
  description: "USA ESTO PRIMERO cuando el usuario pida construir un sistema complejo (ej. captar leads, un embudo de ventas, un sistema de onboarding). Analiza el objetivo, busca en tu conocimiento y genera un plan estructurado (Blueprint).",
  inputSchema: planArchitectureInputSchema,
  requiredScopes: [], // Es interno
  requiredRole: "any",
  confirmBeforeWrite: false, // Es una operación de lectura/planificación, no escribe en GHL

  async execute(ctx, input) {
    // El blueprint generado por el LLM viene en `input.proposedBlueprint`.
    // El LLM ya tuvo acceso al contexto de RAG gracias al inyector en AgentRuntime.
    // Solo devolvemos el blueprint para que se convierta en una propuesta visual (Action Proposal).

    const finalBlueprint = input.proposedBlueprint;

    return { 
      ok: true, 
      data: { 
        success: true, 
        blueprint: finalBlueprint 
      } 
    };
  },
};

export const skills = [planArchitecture];
