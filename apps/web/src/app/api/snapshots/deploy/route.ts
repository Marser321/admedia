/**
 * POST /api/snapshots/deploy — Despliega un snapshot (base o custom) a una sub-cuenta GHL.
 *
 * Acepta:
 *   - snapshotId: "migratorio"           → catálogo YAML
 *   - snapshotId: "custom:<uuid>"        → custom de DB
 *
 * Solo usuarios internos. Devuelve separación de items automáticos vs manuales
 * (workflows/forms requieren creación manual — ghl_api_gaps.md).
 */

import { NextResponse } from "next/server";
import { executeSnapshotDeploy, createGhlClient } from "@inteligencia/core";
import {
  getAuthedSession,
  handleAuthError,
  AuthError,
} from "@/lib/auth-guard";
import { loadSnapshotById } from "@/lib/snapshot-loader";
import { db } from "@/lib/db";
import { snapshotDeployments } from "@/lib/db/schema";
import { requireConfirmedJson } from "@/lib/confirmation";
import { logger } from "@/lib/logger";
import { withMetrics } from "@/lib/metrics";

async function postHandler(req: Request) {
  try {
    const session = await getAuthedSession();

    if (session.role !== "internal") {
      throw new AuthError("Solo usuarios internos pueden desplegar snapshots", 403);
    }

    const confirmation = await requireConfirmedJson<{
      snapshotId?: unknown;
      targetLocationId?: unknown;
    }>(req);
    if (!confirmation.ok) return confirmation.response;

    const { snapshotId, targetLocationId } = confirmation.body;
    if (typeof snapshotId !== "string" || snapshotId.trim().length === 0) {
      return NextResponse.json({ error: "snapshotId requerido" }, { status: 400 });
    }

    // 1. Resolve snapshot (base or custom)
    const loaded = await loadSnapshotById(snapshotId, session);
    if (!loaded.ok) {
      return NextResponse.json({ error: loaded.error }, { status: loaded.statusCode });
    }

    // 2. Determine deploy locationId
    //    - Custom: usa el locationId del custom snapshot
    //    - Base: usa el locationId de la sesión / env
    const locationId = (typeof targetLocationId === "string" ? targetLocationId : null) || (
      loaded.source.kind === "custom"
        ? loaded.source.record.locationId
        : session.locationId || process.env.GHL_LOCATION_ID || ""
    );

    if (!locationId) {
      return NextResponse.json(
        { error: "locationId no configurado para deploy" },
        { status: 400 },
      );
    }

    // 3. Create GHL client
    const ghlApiKey = process.env.GHL_API_KEY;
    if (!ghlApiKey) {
      return NextResponse.json(
        { error: "GHL_API_KEY no configurado" },
        { status: 400 },
      );
    }

    const ghlClient = createGhlClient({
      apiKey: ghlApiKey,
      baseUrl: process.env.GHL_BASE_URL || "https://services.leadconnectorhq.com",
      apiVersion: process.env.GHL_API_VERSION || "2021-07-28",
      locationId,
    });

    // 4. Execute deploy
    const result = await executeSnapshotDeploy(loaded.source.data, ghlClient, locationId);

    // 5. Separate auto vs manual results
    const applied = result.steps
      .filter((s) => s.status === "applied")
      .map((s) => ({ type: s.type, name: s.name, resourceId: s.ghlResourceId }));

    const failed = result.steps
      .filter((s) => s.status === "failed")
      .map((s) => ({ type: s.type, name: s.name, error: s.error }));

    const manualRequired = result.steps
      .filter((s) => s.status === "manual_required")
      .map((s) => ({
        type: s.type,
        name: s.name,
        instruction: s.manualInstruction || "",
      }));

    // 6. Record in DB for Evolution Tracking
    try {
      await db.insert(snapshotDeployments).values({
        locationId,
        snapshotId,
        version: loaded.source.data.version,
        status: result.status === "failed" ? "failed" : (result.status === "partial_failure" ? "partial" : "success"),
        deployedBy: session.userId,
        manifest: JSON.stringify({ applied, failed, manualRequired }),
      });
    } catch (e) {
      logger.warn({ err: e instanceof Error ? e.message : String(e) }, "No se pudo registrar el deployment en la DB");
    }

    return NextResponse.json({
      result: {
        status: result.status,
        summary: result.summary,
        snapshotKind: loaded.source.kind,
        snapshotId,
        locationId,
        applied,
        failed,
        manualRequired,
      },
    });
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      return handleAuthError(error);
    }
    const message = error instanceof Error ? error.message : String(error);
    logger.error({ err: message }, "POST /api/snapshots/deploy error");
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const POST = withMetrics(postHandler, "/api/snapshots/deploy");
