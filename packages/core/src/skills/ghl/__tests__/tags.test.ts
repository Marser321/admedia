import { describe, it, expect, vi } from "vitest";
import { listTags, addTagsToContact, removeTagsFromContact, skills } from "../tags.js";
import { createSkillsRegistry } from "../../registry.js";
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

describe("Skills: Tags", () => {
  it("list_tags: GET sin confirmación, usa locationId", async () => {
    const { client, calls } = makeMockGhl({ response: { tags: [{ name: "vip" }] } });
    const r = await listTags.execute(ctx, {}, { ghl: client });
    expect(r.ok).toBe(true);
    expect(calls[0]?.endpoint ?? "").toMatch(/loc_42/);
  });

  it("add_tags_to_contact: pendingConfirmation", async () => {
    const { client, calls } = makeMockGhl();
    const r = await addTagsToContact.execute(
      ctx, { contactId: "ct1", tags: ["vip", "lead"] }, { ghl: client },
    );
    expect(r.ok).toBe(false);
    expect(r.pendingConfirmation).toBeDefined();
    expect(calls.length).toBe(0);
  });

  it("add_tags_to_contact: confirmed ejecuta POST", async () => {
    const { client, calls } = makeMockGhl();
    const r = await addTagsToContact.execute(
      { ...ctx, confirmed: true },
      { contactId: "ct1", tags: ["vip"] },
      { ghl: client },
    );
    expect(r.ok).toBe(true);
    expect(calls[0]?.method).toBe("POST");
  });

  it("remove_tags_from_contact: confirmed ejecuta DELETE", async () => {
    const { client, calls } = makeMockGhl();
    const r = await removeTagsFromContact.execute(
      { ...ctx, confirmed: true },
      { contactId: "ct1", tags: ["old"] },
      { ghl: client },
    );
    expect(r.ok).toBe(true);
    expect(calls[0]?.method).toBe("DELETE");
  });

  it("3 skills se registran", () => {
    const reg = createSkillsRegistry();
    reg.registerAll(skills);
    expect(reg.list().length).toBe(3);
  });
});
