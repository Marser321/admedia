/**
 * Snapshot Loader — resuelve snapshots base (catálogo YAML) o custom (DB).
 *
 * Convención de IDs:
 *   - Base:   "migratorio", "inmobiliaria", "gimnasios", "reparacion_credito" (lee de YAML)
 *   - Custom: "custom:<uuid>"                                              (lee de tabla custom_snapshot)
 *
 * Esta abstracción permite que la UI y los endpoints usen el mismo loader
 * sin distinguir entre fuente. La validación zod corre en ambos casos.
 */

import { resolve } from "node:path";
import { eq, and, or, isNull } from "drizzle-orm";
import {
  loadSnapshotFromCatalog,
  listAvailableSnapshots,
  validateSnapshotData,
  type SnapshotCatalog,
} from "@inteligencia/core";
import { db } from "@/lib/db";
import { customSnapshots, snapshotDrafts } from "@/lib/db/schema";
import type { AuthedSession } from "@/lib/auth-guard";
import { deepMerge } from "./snapshot-utils";
import { queryFirst } from "@/lib/db/query-helpers";

const CUSTOM_PREFIX = "custom:";

export type SnapshotSource =
  | { kind: "base"; id: string; data: SnapshotCatalog }
  | { kind: "custom"; id: string; data: SnapshotCatalog; record: typeof customSnapshots.$inferSelect };

export type LoadResult =
  | { ok: true; source: SnapshotSource }
  | { ok: false; error: string; statusCode: number };

function getCatalogDir(): string {
  return resolve(process.cwd(), "../../packages/core/src/skills/snapshots/catalog");
}

export function isCustomId(id: string): boolean {
  return id.startsWith(CUSTOM_PREFIX);
}

export function stripCustomPrefix(id: string): string {
  return isCustomId(id) ? id.slice(CUSTOM_PREFIX.length) : id;
}

export function buildCustomId(uuid: string): string {
  return `${CUSTOM_PREFIX}${uuid}`;
}

/**
 * Carga un snapshot por ID, sea base o custom.
 * Para customs, valida ownership multi-tenant.
 */
export async function loadSnapshotById(
  id: string,
  session: AuthedSession,
): Promise<LoadResult> {
  // Custom snapshot
  if (isCustomId(id)) {
    const uuid = stripCustomPrefix(id);
    const recordQuery = db
      .select()
      .from(customSnapshots)
      .where(eq(customSnapshots.id, uuid))
      .limit(1);

    const record = await queryFirst<typeof customSnapshots.$inferSelect>(recordQuery);

    if (!record) {
      return { ok: false, error: `Custom snapshot '${uuid}' no encontrado`, statusCode: 404 };
    }

    // Multi-tenant guard (D-08): clientes solo acceden a customs de su locationId
    if (session.role === "client" && session.locationId !== record.locationId) {
      return { ok: false, error: "Acceso denegado al custom snapshot", statusCode: 403 };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(record.schemaJson);
    } catch {
      return { ok: false, error: "Custom snapshot corrupto (JSON inválido)", statusCode: 500 };
    }

    const validated = validateSnapshotData(parsed);
    if (!validated.ok) {
      return { ok: false, error: validated.error, statusCode: 422 };
    }

    return {
      ok: true,
      source: { kind: "custom", id, data: validated.data, record },
    };
  }

  // Base snapshot del catálogo YAML
  const catalogDir = getCatalogDir();
  const loaded = loadSnapshotFromCatalog(catalogDir, id);
  if (!loaded.ok) {
    return { ok: false, error: loaded.error, statusCode: 404 };
  }

  let finalData = loaded.data;

  // Cargar draft si existe para esta locación
  if (session.locationId) {
    const draftQuery = db
      .select()
      .from(snapshotDrafts)
      .where(
        and(
          eq(snapshotDrafts.baseSnapshotId, id),
          eq(snapshotDrafts.locationId, session.locationId)
        )
      )
      .limit(1);

    const draft = await queryFirst<typeof snapshotDrafts.$inferSelect>(draftQuery);

    if (draft) {
      try {
        const overrides = JSON.parse(draft.overrideJson);
        finalData = deepMerge(finalData, overrides) as SnapshotCatalog;
      } catch {
        // Ignorar draft corrupto
      }
    }
  }

  return { ok: true, source: { kind: "base", id, data: finalData } };
}

/**
 * Lista todos los snapshots disponibles para una sesión:
 * - Base: todos los del catálogo YAML
 * - Custom: filtrados por locationId (clientes) o todos (internos)
 */
export async function listAllSnapshots(session: AuthedSession): Promise<{
  base: Array<{ id: string; name: string; description: string; version: number; resources: Record<string, number> }>;
  custom: Array<{
    id: string;
    name: string;
    description: string;
    baseSnapshotId: string;
    baseVersion: number;
    locationId: string;
    createdAt: Date | null;
    resources: Record<string, number>;
  }>;
}> {
  // Base
  const catalogDir = getCatalogDir();
  const baseIds = listAvailableSnapshots(catalogDir);
  const base = baseIds
    .map((id) => {
      const loaded = loadSnapshotFromCatalog(catalogDir, id);
      if (!loaded.ok) return null;
      const s = loaded.data;
      return {
        id,
        name: s.name,
        description: s.description,
        version: s.version,
        resources: countResources(s),
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  // Custom: filtered by tenant
  let customRows;
  if (session.role === "client" && session.locationId) {
    customRows = await db.query.customSnapshots.findMany({
      where: eq(customSnapshots.locationId, session.locationId)
    });
  } else {
    customRows = await db.query.customSnapshots.findMany();
  }

  const custom = (customRows as any[])
    .map((r: any) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(r.schemaJson);
      } catch {
        return null;
      }
      const validated = validateSnapshotData(parsed);
      if (!validated.ok) return null;
      return {
        id: buildCustomId(r.id),
        name: r.name,
        description: r.description || "",
        baseSnapshotId: r.baseSnapshotId,
        baseVersion: r.baseVersion,
        locationId: r.locationId,
        createdAt: r.createdAt,
        resources: countResources(validated.data),
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  return { base, custom };
}

function countResources(s: SnapshotCatalog): Record<string, number> {
  return {
    custom_fields: s.custom_fields?.length ?? 0,
    tags: s.tags?.length ?? 0,
    pipelines: s.pipelines?.length ?? 0,
    workflows: s.workflows?.length ?? 0,
    forms: s.forms?.length ?? 0,
    kb_docs: s.knowledge_base?.initial_docs?.length ?? 0,
  };
}
