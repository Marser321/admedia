import { describe, it, expect, vi } from "vitest";
import {
  listCustomFields,
  createCustomField,
  updateCustomField,
  deleteCustomField,
  skills,
} from "../custom_fields.js";
import { createSkillsRegistry, executeSkill } from "../../registry.js";
import type { GhlClient } from "../../../ghl/client.js";
import type { SessionContext } from "../../types.js";

// ─── Mocks ─────────────────────────────────────────────────────────

interface MockCall {
  method: string;
  endpoint: string;
  body: unknown;
}

function makeMockGhl(opts: { response?: unknown; throws?: Error } = {}): {
  client: GhlClient;
  calls: MockCall[];
} {
  const calls: MockCall[] = [];
  const client: GhlClient = {
    locationId: "loc_global",
    async request(method, endpoint, body) {
      calls.push({ method, endpoint, body });
      if (opts.throws) throw opts.throws;
      return (opts.response ?? { success: true }) as any;
    },
  };
  return { client, calls };
}

const internalCtx: SessionContext = {
  userId: "user_admin",
  role: "internal",
  locationId: "loc_test_42",
  scopes: ["*"],
};

const clientCtx: SessionContext = {
  userId: "user_client",
  role: "client",
  locationId: "loc_client_99",
  scopes: ["*"],
};

describe("Skills: Custom Fields", () => {
  // ─── list_custom_fields ────────────────────────────────────────────

  it("list_custom_fields: devuelve array de campos sin tocar confirmación", async () => {
    const mockFields = [
      { id: "cf_1", name: "Tipo Trámite", fieldKey: "tipo_tramite", dataType: "DROPDOWN" },
      { id: "cf_2", name: "Fecha Cita", fieldKey: "fecha_cita", dataType: "DATE" },
    ];
    const { client, calls } = makeMockGhl({ response: { customFields: mockFields } });
    const result = await listCustomFields.execute(internalCtx, {}, { ghl: client });

    expect(result.ok).toBe(true);
    expect(result.data?.customFields.length).toBe(2);
    expect(calls.length).toBe(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.endpoint ?? "").toMatch(/loc_test_42/);
  });

  it("list_custom_fields: accesible por rol client", async () => {
    const { client } = makeMockGhl({ response: { customFields: [] } });
    const result = await listCustomFields.execute(clientCtx, {}, { ghl: client });
    expect(result.ok).toBe(true);
  });

  // ─── create_custom_field ───────────────────────────────────────────

  it("create_custom_field: primer call devuelve pendingConfirmation", async () => {
    const { client, calls } = makeMockGhl();
    const result = await createCustomField.execute(
      internalCtx,
      { name: "Tipo de Trámite", type: "DROPDOWN", values: ["Visa", "Pasaporte"] },
      { ghl: client },
    );
    expect(result.ok).toBe(false);
    expect(result.pendingConfirmation).toBeDefined();
    expect(result.pendingConfirmation!.summary).toMatch(/Tipo de Trámite/);
    expect(result.pendingConfirmation!.summary).toMatch(/DROPDOWN/);
    expect(calls.length).toBe(0);
  });

  it("create_custom_field: segundo call con confirmed=true crea el campo", async () => {
    const mockResponse = { id: "cf_new", name: "Test", fieldKey: "test", dataType: "TEXT" };
    const { client, calls } = makeMockGhl({ response: mockResponse });
    const result = await createCustomField.execute(
      { ...internalCtx, confirmed: true },
      { name: "Test", type: "TEXT" },
      { ghl: client },
    );
    expect(result.ok).toBe(true);
    expect(result.data?.id).toBe("cf_new");
    expect(calls.length).toBe(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.endpoint ?? "").toMatch(/loc_test_42/);
  });

  it("create_custom_field: DROPDOWN sin values devuelve error de negocio", async () => {
    const { client, calls } = makeMockGhl();
    const result = await createCustomField.execute(
      internalCtx,
      { name: "X", type: "DROPDOWN" },
      { ghl: client },
    );
    expect(result.ok).toBe(false);
    expect(result.error ?? "").toMatch(/DROPDOWN/);
    expect(calls.length).toBe(0);
  });

  it("create_custom_field: RADIO sin values devuelve error", async () => {
    const { client } = makeMockGhl();
    const result = await createCustomField.execute(
      internalCtx,
      { name: "X", type: "RADIO", values: [] },
      { ghl: client },
    );
    expect(result.ok).toBe(false);
    expect(result.error ?? "").toMatch(/RADIO/);
  });

  it("create_custom_field: error GHL devuelto como SkillResult.error", async () => {
    const { client } = makeMockGhl({ throws: new Error("GHL 422: field exists") });
    const result = await createCustomField.execute(
      { ...internalCtx, confirmed: true },
      { name: "Test", type: "TEXT" },
      { ghl: client },
    );
    expect(result.ok).toBe(false);
    expect(result.error ?? "").toMatch(/422/);
  });

  // ─── update_custom_field ───────────────────────────────────────────

  it("update_custom_field: primer call devuelve pendingConfirmation", async () => {
    const { client, calls } = makeMockGhl();
    const result = await updateCustomField.execute(
      internalCtx,
      { customFieldId: "cf_1", name: "Nuevo Nombre" },
      { ghl: client },
    );
    expect(result.ok).toBe(false);
    expect(result.pendingConfirmation).toBeDefined();
    expect(result.pendingConfirmation!.summary).toMatch(/cf_1/);
    expect(calls.length).toBe(0);
  });

  it("update_custom_field: confirmed=true hace PUT correcto", async () => {
    const mockResp = { id: "cf_1", name: "Nuevo", fieldKey: "nuevo", dataType: "TEXT" };
    const { client, calls } = makeMockGhl({ response: mockResp });
    const result = await updateCustomField.execute(
      { ...internalCtx, confirmed: true },
      { customFieldId: "cf_1", name: "Nuevo", position: 3 },
      { ghl: client },
    );
    expect(result.ok).toBe(true);
    expect(calls.length).toBe(1);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.endpoint ?? "").toMatch(/cf_1/);
  });

  // ─── delete_custom_field ───────────────────────────────────────────

  it("delete_custom_field: primer call devuelve warning destructivo", async () => {
    const { client, calls } = makeMockGhl();
    const result = await deleteCustomField.execute(
      internalCtx,
      { customFieldId: "cf_99" },
      { ghl: client },
    );
    expect(result.ok).toBe(false);
    expect(result.pendingConfirmation).toBeDefined();
    expect(result.pendingConfirmation!.summary).toMatch(/DESTRUCTIVA/);
    expect(result.pendingConfirmation!.summary).toMatch(/irreversible/);
    expect(calls.length).toBe(0);
  });

  it("delete_custom_field: confirmed=true ejecuta DELETE", async () => {
    const { client, calls } = makeMockGhl({ response: { success: true } });
    const result = await deleteCustomField.execute(
      { ...internalCtx, confirmed: true },
      { customFieldId: "cf_99" },
      { ghl: client },
    );
    expect(result.ok).toBe(true);
    expect(calls.length).toBe(1);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.endpoint ?? "").toMatch(/cf_99/);
  });

  // ─── Flujo a través del Registry ────────────────────────────────────

  it("executeSkill: cliente con rol 'client' que intenta delete recibe error de permisos", async () => {
    const registry = createSkillsRegistry();
    registry.registerAll(skills);
    const { client } = makeMockGhl();
    const result = await executeSkill({
      registry,
      name: "delete_custom_field",
      ctx: { ...clientCtx, confirmed: true },
      input: { customFieldId: "cf_1" },
      deps: { ghl: client },
    });
    expect(result.ok).toBe(false);
    expect(result.error ?? "").toMatch(/Permisos/);
  });

  it("executeSkill: cliente con rol 'client' que intenta create recibe error de permisos", async () => {
    const registry = createSkillsRegistry();
    registry.registerAll(skills);
    const { client } = makeMockGhl();
    const result = await executeSkill({
      registry,
      name: "create_custom_field",
      ctx: { ...clientCtx, confirmed: true },
      input: { name: "Test", type: "TEXT" },
      deps: { ghl: client },
    });
    expect(result.ok).toBe(false);
    expect(result.error ?? "").toMatch(/Permisos/);
  });

  it("Las 4 sub-skills se registran en el registry", () => {
    const registry = createSkillsRegistry();
    registry.registerAll(skills);
    expect(registry.list().length).toBe(4);
    expect(registry.get("list_custom_fields")).toBeDefined();
    expect(registry.get("create_custom_field")).toBeDefined();
    expect(registry.get("update_custom_field")).toBeDefined();
    expect(registry.get("delete_custom_field")).toBeDefined();
  });

  it("Las 4 sub-skills aparecen en toGeminiDeclarations()", () => {
    const registry = createSkillsRegistry();
    registry.registerAll(skills);
    const decls = registry.toGeminiDeclarations();
    expect(decls.length).toBe(4);
    const names = decls.map((d) => d.name);
    expect(names).toContain("list_custom_fields");
    expect(names).toContain("create_custom_field");
    expect(names).toContain("update_custom_field");
    expect(names).toContain("delete_custom_field");
  });
});
