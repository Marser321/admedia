/**
 * GET /api/snapshots/list — Lista TODOS los snapshots disponibles para la sesión.
 *
 * Incluye:
 *   - Base snapshots del catálogo YAML (todos los usuarios autenticados)
 *   - Custom snapshots de la DB (filtrados por locationId para clientes; todos para internos)
 */

import { NextResponse } from "next/server";
import { getAuthedSession, handleAuthError, AuthError } from "@/lib/auth-guard";
import { cacheGet, cacheSet } from "@/lib/cache";
import { listAllSnapshots } from "@/lib/snapshot-loader";
import { logger } from "@/lib/logger";
import { withMetrics } from "@/lib/metrics";

async function getHandler(_req: Request) {
  try {
    const session = await getAuthedSession();
    
    const cacheKey = `snapshots:list:${session.locationId || "global"}:${session.role}`;
    const cached = cacheGet(cacheKey);
    if (cached) return NextResponse.json(cached);

    const { base, custom } = await listAllSnapshots(session);

    // Backward-compat: clientes existentes esperan { snapshots: [...] } con todos juntos
    const snapshots = [
      ...base.map((s) => ({ ...s, kind: "base" as const })),
      ...custom.map((s) => ({ ...s, kind: "custom" as const })),
    ];

    const response = { snapshots, base, custom };
    cacheSet(cacheKey, response, 60000); // 1 min

    return NextResponse.json(response);
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      return handleAuthError(error);
    }
    const message = error instanceof Error ? error.message : String(error);
    logger.error({ err: message }, "GET /api/snapshots/list error");
    return NextResponse.json({ snapshots: [], base: [], custom: [], error: message }, { status: 500 });
  }
}

export const GET = withMetrics(getHandler, "/api/snapshots/list");
