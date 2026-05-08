import { db } from "../db";
import { learningProposals, skillUsageMetrics } from "../db/schema";
import { and, eq, gte, sql, desc } from "drizzle-orm";
import { makeTextGenerator } from "../text-generation";
import fs from "node:fs";
import path from "node:path";
import { queryAll } from "../db/query-helpers";
import { logger } from "../logger";

/**
 * Analizador de Telemetría (Uroboros V2).
 * Usa la capa IA multi-proveedor para proponer cambios al prompt basados en fallos reales.
 */
export async function runWeeklyProposals() {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  
  // 1. Obtener skills con más errores o reformulaciones
  const poorPerformers = await queryAll(db
    .select()
    .from(skillUsageMetrics)
    .where(gte(sql`invocations`, 1))
    .orderBy(desc(sql`error_count + reformulations_after`))
    .limit(5)
  );

  if (poorPerformers.length === 0) {
    return { proposalsGenerated: 0, reason: "No hay datos suficientes para analizar." };
  }

  // 2. Cargar SOUL.md y GLOBAL_RULES.md actuales
  const assetsDir = process.env.AGENT_ASSETS_DIR || path.resolve(process.cwd(), "../../assets/agent");
  const soulContent = fs.readFileSync(path.join(assetsDir, "SOUL.md"), "utf-8");
  const globalRulesContent = fs.readFileSync(path.join(assetsDir, "GLOBAL_RULES.md"), "utf-8");

  const generateFn = makeTextGenerator();

  const prompt = `
Eres un Ingeniero de Prompts experto analizando el sistema Gravity (IA para CRM GoHighLevel).
Tu objetivo es sugerir mejoras al SOUL.md o GLOBAL_RULES.md basadas en telemetría de fallos de la última semana.

MÉTRICAS DE FALLO (Skills con problemas):
${JSON.stringify(poorPerformers, null, 2)}

INSTRUCCIONES:
1. Analiza por qué estas skills pueden estar fallando o siendo corregidas por el usuario.
2. Propón un cambio CONCRETO en el texto de SOUL.md o GLOBAL_RULES.md para mitigar estos fallos.
3. El cambio debe ser un DIFF en formato unified.
4. Genera una justificación técnica (rationale).

Responde únicamente con un JSON con este formato:
{
  "proposals": [
    {
      "type": "prompt_edit",
      "target_file": "SOUL.md",
      "diff": "--- a/SOUL.md\\n+++ b/SOUL.md\\n...",
      "rationale": "Descripción de por qué este cambio ayuda",
      "evidence": "Basado en fallos en la skill X"
    }
  ]
}

CONTENIDO ACTUAL SOUL.md:
${soulContent}

CONTENIDO ACTUAL GLOBAL_RULES.md:
${globalRulesContent}
  `;

  try {
    const response = await generateFn(prompt);
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return { proposalsGenerated: 0, error: "No JSON in response" };

    const data = JSON.parse(jsonMatch[0]);
    let count = 0;

    for (const prop of data.proposals) {
      await db.insert(learningProposals).values({
        type: prop.type,
        targetFile: prop.target_file,
        diff: prop.diff,
        rationale: prop.rationale,
        evidenceJson: JSON.stringify({ evidence: prop.evidence }),
        status: "pending"
      });
      count++;
    }

    return { proposalsGenerated: count };
  } catch (err) {
    logger.error({ err: err instanceof Error ? err.message : String(err) }, "[Proposer] Error generando propuestas");
    throw err;
  }
}
