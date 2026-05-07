import { describe, it, expect, vi } from "vitest";
import {
  listKnowledgeBases, createKnowledgeBase, addKbDocument, deleteKnowledgeBase, skills,
} from "../knowledge_bases.js";
import { createSkillsRegistry, executeSkill } from "../../registry.js";
import type { GhlClient } from "../../../ghl/client.js";
import type { SessionContext } from "../../types.js";

function makeMockGhl(opts: { response?: unknown; throws?: Error } = {}) {
  const calls: { method: string; endpoint: string; body: unknown }[] = [];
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

const ctx: SessionContext = { userId: "u1", role: "internal", locationId: "loc_42", scopes: ["*"] };

describe("Skills: Knowledge Bases", () => {
  it("list_knowledge_bases: GET sin confirmación", async () => {
    const { client, calls } = makeMockGhl({ response: { knowledgeBases: [] } });
    const r = await listKnowledgeBases.execute(ctx, {}, { ghl: client });
    expect(r.ok).toBe(true);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.endpoint ?? "").toMatch(/loc_42/);
  });

  it("create_knowledge_base: pendingConfirmation sin confirmed", async () => {
    const { client, calls } = makeMockGhl();
    const r = await createKnowledgeBase.execute(
      ctx, { name: "Migración KB" }, { ghl: client },
    );
    expect(r.ok).toBe(false);
    expect(r.pendingConfirmation).toBeDefined();
    expect(r.pendingConfirmation!.summary).toMatch(/Migración KB/);
    expect(calls.length).toBe(0);
  });

  it("create_knowledge_base: confirmed ejecuta POST", async () => {
    const { client, calls } = makeMockGhl({ response: { id: "kb_1", name: "Test" } });
    const r = await createKnowledgeBase.execute(
      { ...ctx, confirmed: true }, { name: "Test" }, { ghl: client },
    );
    expect(r.ok).toBe(true);
    expect(calls[0]?.method).toBe("POST");
  });

  it("add_kb_document: pendingConfirmation muestra título y tamaño", async () => {
    const { client } = makeMockGhl();
    const r = await addKbDocument.execute(
      ctx,
      { knowledgeBaseId: "kb_1", title: "Visa Docs", content: "# Lista\n- Pasaporte\n- Foto" },
      { ghl: client },
    );
    expect(r.pendingConfirmation).toBeDefined();
    expect(r.pendingConfirmation!.summary).toMatch(/Visa Docs/);
  });

  it("add_kb_document: confirmed ejecuta POST con content", async () => {
    const { client, calls } = makeMockGhl();
    const r = await addKbDocument.execute(
      { ...ctx, confirmed: true },
      { knowledgeBaseId: "kb_1", title: "Doc", content: "contenido", tags: ["visa"] },
      { ghl: client },
    );
    expect(r.ok).toBe(true);
    expect(calls[0]?.endpoint ?? "").toMatch(/kb_1\/documents/);
  });

  it("delete_knowledge_base: warning destructivo", async () => {
    const { client } = makeMockGhl();
    const r = await deleteKnowledgeBase.execute(
      ctx, { knowledgeBaseId: "kb_99" }, { ghl: client },
    );
    expect(r.pendingConfirmation?.summary).toContain("DESTRUCTIVA");
  });

  it("delete_knowledge_base: client no puede eliminar", async () => {
    const reg = createSkillsRegistry();
    reg.registerAll(skills);
    const { client } = makeMockGhl();
    const r = await executeSkill({
      registry: reg, name: "delete_knowledge_base",
      ctx: { userId: "c1", role: "client", locationId: "loc_99", confirmed: true, scopes: ["*"] },
      input: { knowledgeBaseId: "kb_1" }, deps: { ghl: client },
    });
    expect(r.error ?? "").toMatch(/Permisos/);
  });

  it("4 skills se registran y aparecen en declarations", () => {
    const reg = createSkillsRegistry();
    reg.registerAll(skills);
    expect(reg.list().length).toBe(4);
    const decls = reg.toGeminiDeclarations();
    expect(decls.length).toBe(4);
  });
});
