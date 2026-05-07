import { z } from "zod";
import type { Skill } from "../types.js";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

// ─────────────────────────────────────────────────────────────────────
// 1. Schemas zod
// ─────────────────────────────────────────────────────────────────────

export const showVisualTutorialInputSchema = z.object({
  tutorialId: z.string().describe("ID del tutorial visual (ej: 'create-pipeline')"),
});
export type ShowVisualTutorialInput = z.infer<typeof showVisualTutorialInputSchema>;

// ─────────────────────────────────────────────────────────────────────
// 2. Skill
// ─────────────────────────────────────────────────────────────────────

export const showVisualTutorial: Skill<ShowVisualTutorialInput, any> = {
  name: "show_visual_tutorial",
  description: "Muestra un tutorial paso a paso con capturas reales de la interfaz de GoHighLevel.",
  inputSchema: showVisualTutorialInputSchema,
  requiredScopes: [],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(_ctx, input) {
    try {
      // Intentar encontrar el manifest.json
      // En desarrollo suele estar en ../../apps/web/public/...
      // En producción dependerá de la estructura de despliegue.
      const manifestPaths = [
        path.resolve(process.cwd(), "../../apps/web/public/visual-mapping/manifest.json"),
        path.resolve(process.cwd(), "apps/web/public/visual-mapping/manifest.json"),
        path.resolve(process.cwd(), "public/visual-mapping/manifest.json"),
      ];

      let manifestPath = "";
      for (const p of manifestPaths) {
        if (existsSync(p)) {
          manifestPath = p;
          break;
        }
      }

      if (!manifestPath) {
        return { ok: false, error: "Archivo manifest.json de tutoriales no encontrado." };
      }

      const manifest = JSON.parse(readFileSync(manifestPath, "utf-8"));
      
      for (const cat of manifest.categories || []) {
        for (const t of cat.tutorials || []) {
          if (t.id === input.tutorialId) {
            return { 
              ok: true, 
              data: { 
                tutorial: t, 
                category: cat.label,
                ghlPath: cat.ghlPath
              } 
            };
          }
        }
      }

      return { ok: false, error: `Tutorial '${input.tutorialId}' no encontrado en el catálogo.` };
    } catch (err: any) {
      return { ok: false, error: `Error al leer tutoriales visuales: ${err.message}` };
    }
  },
};

export const skills = [showVisualTutorial];
