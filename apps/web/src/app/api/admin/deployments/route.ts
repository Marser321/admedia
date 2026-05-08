/**
 * GET /api/admin/deployments — Lista deploys de snapshots con filtros.
 *
 * Solo internals. Devuelve historial paginado de la tabla `snapshot_deployment`
 * para auditoría visual desde `/admin/deployments`.
 *
 * Query params:
 *   ?locationId=     filtra por sub-cuenta
 *   ?userId=         filtra por dev que ejecutó
 *   ?status=         filtra por status (success/failed/partial)
 *   ?limit=          default 50, max 200
 *   ?offset=         default 0
 */

import { z } from "zod";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { snapshotDeployments, users } from "@/lib/db/schema";
import { eq, and, desc, type SQL } from "drizzle-orm";
import { getAuthedSession, AuthError } from "@/lib/auth-guard";
import { parseQueryParams, handleApiError } from "@/lib/validate-request";
import { queryAll } from "@/lib/db/query-helpers";

const querySchema = z.object({
  locationId: z.string().min(1).optional(),
  userId: z.string().min(1).optional(),
  status: z.enum(["success", "failed", "partial"]).optional(),
  limit: z
    .string()
    .optional()
    .transform((v) => (v ? Math.min(200, Math.max(1, parseInt(v, 10) || 50)) : 50)),
  offset: z
    .string()
    .optional()
    .transform((v) => (v ? Math.max(0, parseInt(v, 10) || 0) : 0)),
});

type DeploymentRow = {
  id: number;
  locationId: string;
  snapshotId: string;
  version: number;
  status: "success" | "failed" | "partial" | null;
  deployedAt: Date | string | number | null;
  deployedBy: string | null;
  manifest: string | null;
  deployedByName: string | null;
  deployedByEmail: string | null;
};

export async function GET(req: Request) {
  try {
    const session = await getAuthedSession();
    if (session.role !== "internal") {
      throw new AuthError("Solo usuarios internos pueden ver deployments", 403);
    }

    const url = new URL(req.url);
    const params = parseQueryParams(url, querySchema);

    const conditions: SQL[] = [];
    if (params.locationId) conditions.push(eq(snapshotDeployments.locationId, params.locationId));
    if (params.userId) conditions.push(eq(snapshotDeployments.deployedBy, params.userId));
    if (params.status) conditions.push(eq(snapshotDeployments.status, params.status));

    const baseQuery = db
      .select({
        id: snapshotDeployments.id,
        locationId: snapshotDeployments.locationId,
        snapshotId: snapshotDeployments.snapshotId,
        version: snapshotDeployments.version,
        status: snapshotDeployments.status,
        deployedAt: snapshotDeployments.deployedAt,
        deployedBy: snapshotDeployments.deployedBy,
        manifest: snapshotDeployments.manifest,
        deployedByName: users.name,
        deployedByEmail: users.email,
      })
      .from(snapshotDeployments)
      .leftJoin(users, eq(snapshotDeployments.deployedBy, users.id))
      .orderBy(desc(snapshotDeployments.deployedAt))
      .limit(params.limit)
      .offset(params.offset);

    const rows = await queryAll<DeploymentRow>(
      conditions.length > 0 ? baseQuery.where(and(...conditions)) : baseQuery,
    );

    // Parse manifest JSON for clients
    const deployments = rows.map((r) => ({
      ...r,
      manifest: r.manifest ? safeParseJson(r.manifest) : null,
    }));

    return NextResponse.json({
      deployments,
      pagination: {
        limit: params.limit,
        offset: params.offset,
        returned: deployments.length,
      },
    });
  } catch (err) {
    return handleApiError(err, "/api/admin/deployments");
  }
}

function safeParseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}
