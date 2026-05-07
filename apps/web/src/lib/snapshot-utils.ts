/**
 * Realiza un merge profundo de dos objetos. Los arrays se reemplazan completamente.
 * Utilizado para aplicar overrides parciales a schemas de snapshots.
 */
export function deepMerge(target: unknown, source: unknown): unknown {
  if (typeof target !== "object" || target === null) return source;
  if (typeof source !== "object" || source === null) return source;
  
  if (Array.isArray(target) && Array.isArray(source)) {
    return source; // Convención: los arrays se reemplazan, no se concatenan
  }
  
  const merged = { ...(target as Record<string, unknown>) };
  
  for (const key in source as Record<string, unknown>) {
    if (Object.prototype.hasOwnProperty.call(source, key)) {
      merged[key] = deepMerge(
        (target as Record<string, unknown>)[key], 
        (source as Record<string, unknown>)[key]
      );
    }
  }
  
  return merged;
}
