import { NextResponse } from "next/server";
import { resolve } from "node:path";
import { loadSnapshotFromCatalog } from "@inteligencia/core/skills/snapshots/deploy";
import { getAuthedSession, handleAuthError, AuthError } from "@/lib/auth-guard";
import { z } from "zod";
import { logger } from "@/lib/logger";

const dryRunInputSchema = z.object({
  snapshotId: z.string().min(1),
  overrideJson: z.string()
});

function getCatalogDir() {
  return resolve(process.cwd(), "../../packages/core/src/skills/snapshots/catalog");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function deepMerge(target: unknown, source: unknown): unknown {
  if (!isRecord(target)) return source;
  if (!isRecord(source)) return source;
  if (Array.isArray(target) && Array.isArray(source)) {
    return source;
  }
  const merged = { ...target };
  for (const key in source) {
    if (Object.prototype.hasOwnProperty.call(source, key)) {
      merged[key] = deepMerge(target[key], source[key]);
    }
  }
  return merged;
}

function computeDiff(
  original: Record<string, unknown>,
  modified: Record<string, unknown>,
): Record<string, { oldValue: unknown; newValue: unknown }> {
  const diffs: Record<string, { oldValue: unknown; newValue: unknown }> = {};
  for (const key in modified) {
    if (JSON.stringify(original[key]) !== JSON.stringify(modified[key])) {
      diffs[key] = { oldValue: original[key], newValue: modified[key] };
    }
  }
  return diffs;
}

export async function POST(req: Request) {
  try {
    const session = await getAuthedSession();

    if (session.role !== "internal") {
      throw new AuthError("Solo usuarios internos pueden simular snapshots", 403);
    }

    const payload = await req.json();
    const result = dryRunInputSchema.safeParse(payload);
    
    if (!result.success) {
      return NextResponse.json({ error: "Payload inválido", details: result.error.format() }, { status: 400 });
    }

    const { snapshotId, overrideJson } = result.data;
    
    let parsedOverride: Record<string, unknown>;
    try {
      parsedOverride = JSON.parse(overrideJson);
    } catch {
      return NextResponse.json({ error: "Sintaxis JSON inválida" }, { status: 400 });
    }

    // 1. Load snapshot from catalog
    const catalogDir = getCatalogDir();
    const loaded = loadSnapshotFromCatalog(catalogDir, snapshotId);
    if (!loaded.ok) {
      return NextResponse.json({ error: loaded.error }, { status: 404 });
    }
    
    const originalSchema = loaded.data;

    // 2. Compute diff
    if (!isRecord(originalSchema)) {
      return NextResponse.json({ error: "Snapshot invalido" }, { status: 500 });
    }

    const mergedSchema = deepMerge(originalSchema, parsedOverride);
    if (!isRecord(mergedSchema)) {
      return NextResponse.json({ error: "Override invalido" }, { status: 400 });
    }

    const diffs = computeDiff(originalSchema as Record<string, unknown>, mergedSchema);

    // If needed we can run zod validation of the mergedSchema here to verify it still complies with snapshotCatalogSchema
    // const validationResult = snapshotCatalogSchema.safeParse(mergedSchema);
    // if (!validationResult.success) { return error }

    return NextResponse.json({
      result: {
        snapshotId,
        hasChanges: Object.keys(diffs).length > 0,
        diffs,
        mergedSchema
      },
    });
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      return handleAuthError(error);
    }
    const message = error instanceof Error ? error.message : String(error);
    logger.error({ err: message }, "POST /api/snapshots/dry-run error");
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
