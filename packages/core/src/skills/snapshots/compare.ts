import { z } from "zod";
import { snapshotCatalogSchema, type SnapshotCatalog } from "./deploy.js";
import type { Skill } from "../types.js";

export const compareGhlWithSnapshotInputSchema = z.object({
  snapshotId: z.string().min(1).describe("ID del snapshot a comparar (debe existir en el catálogo o ser provisto)."),
  snapshotData: z.any().optional().describe("Datos del snapshot si no está en el catálogo (ej: importado externamente)."),
});

export type CompareGhlWithSnapshotInput = z.infer<typeof compareGhlWithSnapshotInputSchema>;

export interface DiffReport {
  type: string;
  name: string;
  status: "missing" | "extra" | "mismatch" | "identical";
  details?: string;
}

/**
 * Skill: compare_ghl_with_snapshot — Compara la cuenta GHL actual contra un snapshot.
 */
export const compareGhlWithSnapshot: Skill<CompareGhlWithSnapshotInput, { diffs: DiffReport[] }> = {
  name: "compare_ghl_with_snapshot",
  description: "Compara la configuración actual de la sub-cuenta GHL contra un snapshot y detecta discrepancias.",
  inputSchema: compareGhlWithSnapshotInputSchema,
  requiredScopes: ["locations.readonly", "opportunities.readonly"],
  requiredRole: "internal",
  confirmBeforeWrite: false,

  async execute(ctx, input, { ghl }) {
    const { snapshotId, snapshotData } = input;
    
    // 1. Obtener datos del snapshot
    let snapshot: SnapshotCatalog;
    if (snapshotData) {
      snapshot = snapshotData;
    } else {
      // Intentar cargar del catálogo (fallback si estamos en el core con FS)
      // Nota: En la web app esto debería inyectarse.
      return { ok: false, error: "snapshotData es requerido para la comparación (el catálogo FS no está disponible en este contexto)." };
    }

    const diffs: DiffReport[] = [];

    try {
      // 2. Leer Custom Fields actuales
      const ghlFields: any = await ghl.request("GET", `/locations/${ctx.locationId}/customFields`);
      const currentFields = ghlFields.customFields || [];
      
      if (snapshot.custom_fields) {
        for (const sf of snapshot.custom_fields) {
          const found = currentFields.find((f: any) => f.name === sf.name);
          if (!found) {
            diffs.push({ type: "custom_field", name: sf.name, status: "missing" });
          } else {
            // Comparar tipos (normalizar primero)
            // if (normalizeType(found.dataType) !== normalizeType(sf.type)) ...
            diffs.push({ type: "custom_field", name: sf.name, status: "identical" });
          }
        }
      }

      // 3. Leer Tags actuales
      const ghlTags: any = await ghl.request("GET", `/locations/${ctx.locationId}/tags`);
      const currentTags = ghlTags.tags || [];

      if (snapshot.tags) {
        for (const st of snapshot.tags) {
          const found = currentTags.find((t: any) => t.name === st.name);
          if (!found) {
            diffs.push({ type: "tag", name: st.name, status: "missing" });
          } else {
            diffs.push({ type: "tag", name: st.name, status: "identical" });
          }
        }
      }

      // 4. Leer Pipelines actuales
      const ghlPipelines: any = await ghl.request("GET", `/opportunities/pipelines?locationId=${ctx.locationId}`);
      const currentPipelines = ghlPipelines.pipelines || [];

      if (snapshot.pipelines) {
        for (const sp of snapshot.pipelines) {
          const found = currentPipelines.find((p: any) => p.name === sp.name);
          if (!found) {
            diffs.push({ type: "pipeline", name: sp.name, status: "missing" });
          } else {
            // Comparar etapas
            const ghlStages = found.stages || [];
            const snapshotStages = sp.stages.map(s => typeof s === "string" ? s : s.name);
            
            const missingStages = snapshotStages.filter(s => !ghlStages.find((gs: any) => gs.name === s));
            if (missingStages.length > 0) {
              diffs.push({ 
                type: "pipeline", 
                name: sp.name, 
                status: "mismatch", 
                details: `Etapas faltantes: ${missingStages.join(", ")}` 
              });
            } else {
              diffs.push({ type: "pipeline", name: sp.name, status: "identical" });
            }
          }
        }
      }

      return {
        ok: true,
        data: { diffs },
      };
    } catch (err: any) {
      return { ok: false, error: `Error durante la comparación: ${err.message}` };
    }
  },
};

export const skills = [compareGhlWithSnapshot];
