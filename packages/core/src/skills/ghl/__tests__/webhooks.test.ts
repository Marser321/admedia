import { describe, it, expect, vi } from "vitest";
import { createSkillsRegistry, executeSkill } from "../../registry.js";
import { skills as webhookSkills } from "../webhooks.js";
import type { SessionContext, SkillDeps } from "../../types.js";

describe("Skills: Webhooks", () => {
  const ctx: SessionContext = {
    userId: "test-user",
    role: "internal",
    locationId: "loc-123",
    scopes: ["webhooks.readonly", "webhooks.write"],
  };

  const mockGhl = {
    request: vi.fn(),
    locationId: "loc-123",
  };

  const deps: SkillDeps = { ghl: mockGhl as any };
  const registry = createSkillsRegistry();
  registry.registerAll(webhookSkills);

  it("list_webhooks: ejecuta GET /custom-webhooks/", async () => {
    mockGhl.request.mockResolvedValueOnce({ webhooks: [] });

    const result = await executeSkill({
      registry,
      name: "list_webhooks",
      ctx,
      input: {},
      deps,
    });

    expect(result.ok).toBe(true);
    expect(mockGhl.request).toHaveBeenCalledWith("GET", "/custom-webhooks/", null, {
      locationId: "loc-123",
    });
  });

  it("create_webhook: primer call devuelve pendingConfirmation", async () => {
    const result = await executeSkill({
      registry,
      name: "create_webhook",
      ctx,
      input: { url: "https://example.com/hook", events: ["contact_created"] },
      deps,
    });

    expect(result.ok).toBe(false);
    expect(result.pendingConfirmation).toBeDefined();
    expect(result.pendingConfirmation?.summary).toContain("Voy a crear un webhook");
  });

  it("create_webhook: confirmed=true ejecuta POST", async () => {
    mockGhl.request.mockResolvedValueOnce({ id: "wh-1" });

    const result = await executeSkill({
      registry,
      name: "create_webhook",
      ctx: { ...ctx, confirmed: true },
      input: { url: "https://example.com/hook", events: ["contact_created"] },
      deps,
    });

    expect(result.ok).toBe(true);
    expect(mockGhl.request).toHaveBeenCalledWith("POST", "/custom-webhooks/", {
      url: "https://example.com/hook",
      events: ["contact_created"],
      locationId: "loc-123",
    });
  });
});
