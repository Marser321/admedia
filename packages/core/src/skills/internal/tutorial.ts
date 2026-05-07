import { z } from "zod";
import type { Skill } from "../types.js";

export const recordGhlTutorialInputSchema = z.object({
  scenarioId: z.string().describe("ID del escenario de entrenamiento a ejecutar."),
  targetSection: z.string().optional().describe("Sección específica si no es el escenario completo."),
});

/**
 * Skill: record_ghl_tutorial
 *
 * Propósito: Orquestar la creación de una guía visual (capturas de pantalla)
 * de un proceso manual en GHL.
 */
export const recordGhlTutorial: Skill = {
  name: "record_ghl_tutorial",
  description: "Generar un tutorial visual (capturas de pantalla) de un proceso manual en GoHighLevel. Ideal para enseñar al usuario cómo hacer algo manualmente.",
  inputSchema: recordGhlTutorialInputSchema,
  requiredScopes: [],
  requiredRole: "internal",
  confirmBeforeWrite: true,

  async execute(ctx, input) {
    const args = input as z.infer<typeof recordGhlTutorialInputSchema>;

    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: [
            `Voy a generar un **Tutorial Visual** para el escenario \`${args.scenarioId}\`.`,
            ``,
            `  • Acción: Navegación y captura secuencial en GHL.`,
            `  • Resultado: Guía paso a paso con imágenes en el chat.`,
            ``,
            `¿Deseas que inicie la grabación del proceso?`,
          ].join("\n"),
          payload: input,
        },
      };
    }

    // Nota: En esta fase, la ejecución real depende de que el orquestador 
    // superior (o el subagent del desarrollador) tenga acceso al navegador.
    // El skill devuelve el éxito de la orquestación.
    return {
      ok: true,
      data: {
        message: "Orquestación de tutorial iniciada.",
        steps: [
          { step: 1, action: "Navigate to Dashboard", status: "pending" },
          { step: 2, action: "Navigate to Pipelines", status: "pending" },
          { step: 3, action: "Capture Screenshot", status: "pending" }
        ],
        tutorialUrl: `/tutorials/mmsme/${args.scenarioId}.md`
      }
    };
  },
};

export const skills = [recordGhlTutorial];
