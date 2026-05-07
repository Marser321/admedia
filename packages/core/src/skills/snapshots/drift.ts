import { Skill, SessionContext, SkillDeps, SkillResult } from "../types.js";
import { createGhlClient } from "../../ghl/client.js";
import { loadConfig } from "../../config.js";
import { compareGhlWithSnapshot } from "./compare.js";

interface DriftInput {
  locationId: string;
  // Si no se provee, busca el último deployment en la DB
  deploymentId?: string;
}

interface DriftResult {
  drifted: boolean;
  lastDeployment: {
    id: string;
    date: string;
    snapshotId: string;
    version: number;
  };
  discrepancies: Array<{
    type: string;
    name: string;
    status: "missing" | "mismatch";
    details?: string;
  }>;
}

import { z } from "zod";

export const detectSnapshotDrift: Skill<DriftInput, DriftResult> = {
  name: "detect_snapshot_drift",
  description: "Detecta desviaciones entre lo instalado por un snapshot y la configuración actual de GHL.",
  requiredRole: "internal",
  inputSchema: z.object({
    locationId: z.string(),
    deploymentId: z.string().optional()
  }),
  requiredScopes: ["*"],
  confirmBeforeWrite: false,

  async execute(ctx: SessionContext, input: DriftInput, deps: SkillDeps): Promise<SkillResult<DriftResult>> {
    // Nota: El core no tiene acceso directo a Drizzle (D-01: separation of concerns).
    // Pero el SkillDeps puede inyectar un 'dbReader' o similar.
    // O podemos delegar al caller que pase el snapshotData.
    
    // Por ahora, como es una skill del Core, asumiremos que el manifest se pasa 
    // o el caller inyecta una función de búsqueda en deps.
    
    return {
      ok: false,
      error: "Skill en desarrollo: requiere integración con el store de deployments."
    };
  }
};
