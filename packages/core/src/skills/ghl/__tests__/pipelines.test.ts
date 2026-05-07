import { describe, it, expect, vi } from "vitest";
import { listPipelines, searchOpportunities, createOpportunity, updateOpportunity, deleteOpportunity, skills } from "../pipelines.js";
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
const clientCtx: SessionContext = { userId: "c1", role: "client", locationId: "loc_99", scopes: ["*"] };

describe("Skills: Pipelines & Opportunities", () => {
  it("list_pipelines: GET sin confirmación", async () => {
    const { client, calls } = makeMockGhl({ response: { pipelines: [] } });
    const r = await listPipelines.execute(ctx, {}, { ghl: client });
    expect(r.ok).toBe(true);
    expect(calls[0]?.method).toBe("GET");
  });

  it("search_opportunities: pasa filtros", async () => {
    const { client } = makeMockGhl({ response: { opportunities: [] } });
    const r = await searchOpportunities.execute(ctx, { status: "open" }, { ghl: client });
    expect(r.ok).toBe(true);
  });

  it("create_opportunity: pendingConfirmation sin confirmed", async () => {
    const { client, calls } = makeMockGhl();
    const r = await createOpportunity.execute(
      ctx,
      { pipelineId: "p1", stageId: "s1", contactId: "ct1", name: "Deal" },
      { ghl: client },
    );
    expect(r.ok).toBe(false);
    expect(r.pendingConfirmation).toBeDefined();
    expect(calls.length).toBe(0);
  });

  it("create_opportunity: confirmed ejecuta POST", async () => {
    const { client, calls } = makeMockGhl({ response: { id: "opp_1" } });
    const r = await createOpportunity.execute(
      { ...ctx, confirmed: true },
      { pipelineId: "p1", stageId: "s1", contactId: "ct1", name: "Deal" },
      { ghl: client },
    );
    expect(r.ok).toBe(true);
    expect(calls[0]?.method).toBe("POST");
  });

  it("delete_opportunity: warning destructivo", async () => {
    const { client } = makeMockGhl();
    const r = await deleteOpportunity.execute(ctx, { opportunityId: "opp_1" }, { ghl: client });
    expect(r.pendingConfirmation?.summary).toContain("DESTRUCTIVA");
  });

  it("delete_opportunity: client no puede borrar", async () => {
    const reg = createSkillsRegistry();
    reg.registerAll(skills);
    const { client } = makeMockGhl();
    const r = await executeSkill({
      registry: reg, name: "delete_opportunity",
      ctx: { ...clientCtx, confirmed: true },
      input: { opportunityId: "x" }, deps: { ghl: client },
    });
    expect(r.error ?? "").toMatch(/Permisos/);
  });

  it("5 skills se registran", () => {
    const reg = createSkillsRegistry();
    reg.registerAll(skills);
    expect(reg.list().length).toBe(5);
  });
});
