import { useState, useCallback } from "react";
import { deepMerge } from "@/lib/snapshot-utils";

export interface DiffResult {
  oldValue: unknown;
  newValue: unknown;
}

/**
 * Calcula las diferencias estructurales en el primer nivel.
 */
function computeDiff(original: unknown, modified: unknown): Record<string, DiffResult> {
  const diffs: Record<string, DiffResult> = {};
  const origObj = original as Record<string, unknown>;
  const modObj = modified as Record<string, unknown>;
  for (const key in modObj) {
    if (JSON.stringify(origObj[key]) !== JSON.stringify(modObj[key])) {
      diffs[key] = { oldValue: origObj[key], newValue: modObj[key] };
    }
  }
  return diffs;
}

export function useSnapshotDryRun<T>(originalSchema: T) {
  const [isSimulating, setIsSimulating] = useState(false);
  const [errors, setErrors] = useState<string | null>(null);
  const [diffs, setDiffs] = useState<Record<string, DiffResult> | null>(null);
  const [mergedSchema, setMergedSchema] = useState<T | unknown>(originalSchema);

  const simulate = useCallback((overrideJsonStr: string) => {
    setIsSimulating(true);
    setErrors(null);
    try {
      if (!overrideJsonStr.trim()) {
        setDiffs(null);
        setMergedSchema(originalSchema);
        setIsSimulating(false);
        return;
      }
      
      const parsedOverride = JSON.parse(overrideJsonStr);
      const newSchema = deepMerge(originalSchema, parsedOverride);
      const computedDiffs = computeDiff(originalSchema, newSchema);
      
      setMergedSchema(newSchema);
      setDiffs(Object.keys(computedDiffs).length > 0 ? computedDiffs : null);
    } catch (err: unknown) {
      setErrors(err instanceof Error ? err.message : "Sintaxis JSON inválida");
      setDiffs(null);
      setMergedSchema(originalSchema);
    } finally {
      setIsSimulating(false);
    }
  }, [originalSchema]);

  return {
    simulate,
    isSimulating,
    errors,
    diffs,
    mergedSchema
  };
}
