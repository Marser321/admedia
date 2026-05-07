import { describe, it, expect, vi } from "vitest";
import { createSkillsRegistry, executeSkill } from "../../registry.js";
import { skills as locationSkills } from "../location.js";
import type { SessionContext, SkillDeps } from "../../types.js";

describe("Skills: Location", () => {
  const ctx: SessionContext = {
    userId: "test-user",
    role: "internal",
    locationId: "loc-123",
    scopes: ["*"],
  };

  const mockGhl = {
    request: vi.fn(),
  };

  const deps: SkillDeps = { ghl: mockGhl as any };
  const registry = createSkillsRegistry();
  registry.registerAll(locationSkills);

  it("get_location_details: ejecuta GET /locations/:id", async () => {
    mockGhl.request.mockResolvedValueOnce({ id: "loc-123", name: "Test Location" });

    const result = await executeSkill({
      registry,
      name: "get_location_details",
      ctx,
      input: {},
      deps,
    });

    expect(result.ok).toBe(true);
    expect(mockGhl.request).toHaveBeenCalledWith("GET", "/locations/loc-123");
    expect(result.data.name).toBe("Test Location");
  });
});
