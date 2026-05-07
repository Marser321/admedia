/**
 * searchLessons — búsqueda de lecciones aprobadas con filtro por tenant.
 *
 * Wrapper de conveniencia sobre LessonStore.search() que construye
 * el LessonSearchContext desde un SessionContext.
 */

import type { LessonStore, LessonSearchResult, LessonSearchContext } from "./types.js";
import type { SessionContext } from "../skills/types.js";

/**
 * Busca lecciones relevantes para la query dada, respetando
 * el aislamiento multi-tenant.
 *
 * - Internos ven todo (cross-tenant + privadas de cualquier location).
 * - Clientes ven cross-tenant + privadas de su location.
 */
export async function searchLessons(
  store: LessonStore,
  query: string,
  ctx: SessionContext,
  topK: number = 3,
): Promise<LessonSearchResult[]> {
  if (!query.trim()) return [];

  const searchCtx: LessonSearchContext = {
    locationId: ctx.locationId,
    role: ctx.role === "internal" ? "internal" : "client",
  };

  return store.search(query, searchCtx, topK);
}

/**
 * Formatea las lecciones encontradas como contexto adicional
 * para inyectar en el system prompt del runtime.
 */
export function formatLessonsAsContext(results: LessonSearchResult[]): string {
  if (results.length === 0) return "";

  const header = "--- LECCIONES APRENDIDAS RELEVANTES ---\n";
  const lessons = results.map((r, i) => {
    const l = r.lesson;
    return [
      `Lección ${i + 1}: ${l.title}`,
      `Problema: ${l.problem}`,
      `Contexto: ${l.context}`,
      `Pasos: ${l.stepsApplied.join(" → ")}`,
      `Resultado: ${l.outcome}`,
      l.risks ? `Riesgos: ${l.risks}` : null,
      `Tags: ${l.tags.join(", ")}`,
    ].filter(Boolean).join("\n  ");
  }).join("\n\n");

  return `${header}\n${lessons}\n\n--- FIN LECCIONES ---\n\nUsa estas lecciones como referencia cuando aplique. Si el usuario pregunta algo que una lección cubre, cítala. Si vas a ejecutar una acción similar, sigue los pasos documentados.`;
}
