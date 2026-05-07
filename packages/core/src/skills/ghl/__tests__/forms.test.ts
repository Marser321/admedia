import { describe, it, expect, vi } from "vitest";
import { listForms, skills } from "../forms.js";
import { createSkillsRegistry } from "../../registry.js";
import type { GhlClient } from "../../../ghl/client.js";
import type { SessionContext } from "../../types.js";

function makeMockGhl(opts: { response?: unknown } = {}) {
  const calls: { method: string; endpoint: string }[] = [];
  const client: GhlClient = {
    locationId: "loc_global",
    async request(method, endpoint) {
      calls.push({ method, endpoint });
      return (opts.response ?? { forms: [] }) as any;
    },
  };
  return { client, calls };
}

const ctx: SessionContext = { userId: "u1", role: "any", locationId: "loc_42", scopes: ["*"] };

describe("Skills: Forms", () => {
  it("list_forms: GET sin confirmación", async () => {
    const { client, calls } = makeMockGhl({ response: { forms: [{ id: "f1" }] } });
    const r = await listForms.execute(ctx, {}, { ghl: client });
    expect(r.ok).toBe(true);
    expect(calls[0]?.method).toBe("GET");
  });

  it("list_forms: accesible por cualquier rol", () => {
    expect(listForms.requiredRole).toBe("any");
    expect(listForms.confirmBeforeWrite).toBe(false);
  });

  it("1 skill se registra (API gap: no hay create/update/delete)", () => {
    const reg = createSkillsRegistry();
    reg.registerAll(skills);
    expect(reg.list().length).toBe(1);
  });
});
