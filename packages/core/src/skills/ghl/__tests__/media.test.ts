import { describe, it, expect, vi } from "vitest";
import { createSkillsRegistry, executeSkill } from "../../registry.js";
import { skills as mediaSkills } from "../media.js";
import type { SessionContext, SkillDeps } from "../../types.js";

describe("Skills: Media Library", () => {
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
  registry.registerAll(mediaSkills);

  it("get_media_library: ejecuta GET /medias/files con altType location", async () => {
    mockGhl.request.mockResolvedValueOnce({ files: [] });

    const result = await executeSkill({
      registry,
      name: "get_media_library",
      ctx,
      input: {},
      deps,
    });

    expect(result.ok).toBe(true);
    expect(mockGhl.request).toHaveBeenCalledWith("GET", "/medias/files", null, {
      altType: "location",
      altId: "loc-123",
    });
  });
});
