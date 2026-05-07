import { describe, it, expect, vi } from "vitest";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  deploySnapshot, listSnapshots, listAvailableSnapshots, loadSnapshotFromCatalog, skills,
} from "../deploy.js";
import { createSkillsRegistry } from "../../registry.js";
import type { GhlClient } from "../../../ghl/client.js";
import type { SessionContext } from "../../types.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const catalogDir = resolve(__dirname, "..", "catalog");

function makeMockGhl() {
  const client: GhlClient = {
    locationId: "loc_global",
    async request() { return {} as any; },
  };
  return { client };
}

const ctx: SessionContext = { userId: "u1", role: "internal", locationId: "loc_42", scopes: ["*"] };

describe("Skills: Snapshot Deployment", () => {
  it("listAvailableSnapshots: encuentra test.yaml y rubros", () => {
    const available = listAvailableSnapshots(catalogDir);
    expect(available).toContain("test");
    expect(available).toContain("migratorio");
    expect(available).toContain("inmobiliaria");
    expect(available).toContain("gimnasios");
    expect(available).toContain("reparacion_credito");
  });

  it("loadSnapshotFromCatalog: carga test.yaml exitosamente", () => {
    const loaded = loadSnapshotFromCatalog(catalogDir, "test");
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.data.name).toBe("Rubro de Prueba");
      expect(loaded.data.version).toBe(1);
      expect(loaded.data.custom_fields).toBeDefined();
      expect(loaded.data.custom_fields!.length).toBe(1);
    }
  });

  it("loadSnapshotFromCatalog: carga migratorio.yaml con todos los recursos", () => {
    const loaded = loadSnapshotFromCatalog(catalogDir, "migratorio");
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.data.name).toBe("Trámites Migratorios");
      expect(loaded.data.custom_fields?.length).toBeGreaterThanOrEqual(5);
      expect(loaded.data.tags?.length).toBeGreaterThanOrEqual(5);
      expect(loaded.data.pipelines?.length).toBeGreaterThanOrEqual(1);
      expect(loaded.data.workflows?.length).toBeGreaterThanOrEqual(1);
      expect(loaded.data.forms?.length).toBeGreaterThanOrEqual(1);
      expect(loaded.data.knowledge_base?.initial_docs?.length).toBeGreaterThan(0);
    }
  });

  it("loadSnapshotFromCatalog: snapshot inexistente devuelve error", () => {
    const loaded = loadSnapshotFromCatalog(catalogDir, "no_existe");
    expect(loaded.ok).toBe(false);
    if (!loaded.ok) {
      expect(loaded.error).toMatch(/no encontrado/);
      expect(loaded.error).toMatch(/test/);
    }
  });

  it("deploySnapshot: pendingConfirmation con preview legible", async () => {
    const { client } = makeMockGhl();
    const r = await deploySnapshot.execute(ctx, { snapshotId: "test" }, { ghl: client });
    expect(r.ok).toBe(false);
    expect(r.pendingConfirmation).toBeDefined();
    expect(r.pendingConfirmation!.summary).toMatch(/Rubro de Prueba/);
  });

  it("deploySnapshot: confirmed ejecuta deploy real", async () => {
    const { client } = makeMockGhl();
    const r = await deploySnapshot.execute(
      { ...ctx, confirmed: true },
      { snapshotId: "test" },
      { ghl: client },
    );
    expect(r.ok).toBe(true);
    const data = r.data as any;
    expect(data.deployResult).toBeDefined();
    expect(data.deployResult.snapshotName).toBe("Rubro de Prueba");
  });

  it("deploySnapshot: snapshot inexistente devuelve error", async () => {
    const { client } = makeMockGhl();
    const r = await deploySnapshot.execute(ctx, { snapshotId: "xxx" }, { ghl: client });
    expect(r.ok).toBe(false);
    expect(r.error ?? "").toMatch(/no encontrado/);
  });

  it("skills registra deploy_snapshot y list_snapshots", () => {
    const reg = createSkillsRegistry();
    reg.registerAll(skills);
    expect(reg.list().length).toBe(2);
    expect(reg.get("deploy_snapshot")).toBeDefined();
    expect(reg.get("list_snapshots")).toBeDefined();
  });
});
