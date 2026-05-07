import { describe, it, expect, vi } from "vitest";
import { listWorkflows, addContactToWorkflow, removeContactFromWorkflow, skills } from "../workflows.js";
import { createSkillsRegistry, executeSkill } from "../../registry.js";
import type { GhlClient } from "../../../ghl/client.js";
import type { SessionContext } from "../../types.js";

function makeMockGhl(opts: { response?: unknown; throws?: Error } = {}) {
  const calls: { method: string; endpoint: string }[] = [];
  const client: GhlClient = {
    locationId: "loc_global",
    async request(method, endpoint) {
      calls.push({ method, endpoint });
      if (opts.throws) throw opts.throws;
      return (opts.response ?? { success: true }) as any;
    },
  };
  return { client, calls };
}

const ctx: SessionContext = { userId: "u1", role: "internal", locationId: "loc_42", scopes: ["*"] };

describe("Skills: Workflows", () => {
  it("list_workflows: GET sin confirmación", async () => {
    const { client, calls } = makeMockGhl({ response: { workflows: [] } });
    const r = await listWorkflows.execute(ctx, {}, { ghl: client });
    expect(r.ok).toBe(true);
    expect(calls[0]?.method).toBe("GET");
  });

  it("add_contact_to_workflow: pendingConfirmation con warning PELIGROSA", async () => {
    const { client, calls } = makeMockGhl();
    const r = await addContactToWorkflow.execute(
      ctx, { contactId: "ct1", workflowId: "wf1" }, { ghl: client },
    );
    expect(r.ok).toBe(false);
    expect(r.pendingConfirmation).toBeDefined();
    expect(r.pendingConfirmation!.summary).toMatch(/PELIGROSA/);
    expect(calls.length).toBe(0);
  });

  it("add_contact_to_workflow: confirmed ejecuta POST", async () => {
    const { client, calls } = makeMockGhl();
    const r = await addContactToWorkflow.execute(
      { ...ctx, confirmed: true },
      { contactId: "ct1", workflowId: "wf1" },
      { ghl: client },
    );
    expect(r.ok).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.endpoint ?? "").toMatch(/ct1/);
    expect(calls[0]?.endpoint ?? "").toMatch(/wf1/);
  });

  it("remove_contact_from_workflow: confirmed ejecuta DELETE", async () => {
    const { client, calls } = makeMockGhl();
    const r = await removeContactFromWorkflow.execute(
      { ...ctx, confirmed: true },
      { contactId: "ct1", workflowId: "wf1" },
      { ghl: client },
    );
    expect(r.ok).toBe(true);
    expect(calls[0]?.method).toBe("DELETE");
  });

  it("add_contact_to_workflow: client no puede ejecutar", async () => {
    const reg = createSkillsRegistry();
    reg.registerAll(skills);
    const { client } = makeMockGhl();
    const r = await executeSkill({
      registry: reg, name: "add_contact_to_workflow",
      ctx: { userId: "c1", role: "client", locationId: "loc_99", confirmed: true, scopes: ["*"] },
      input: { contactId: "ct1", workflowId: "wf1" },
      deps: { ghl: client },
    });
    expect(r.error ?? "").toMatch(/Permisos/);
  });

  it("3 skills se registran", () => {
    const reg = createSkillsRegistry();
    reg.registerAll(skills);
    expect(reg.list().length).toBe(3);
  });
});
