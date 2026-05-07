import { describe, it, expect, vi } from "vitest";
import { createSkillsRegistry, executeSkill } from "../../registry.js";
import { skills as courseSkills } from "../courses.js";
import type { SessionContext, SkillDeps } from "../../types.js";

describe("Skills: Courses", () => {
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
  registry.registerAll(courseSkills);

  it("get_courses: ejecuta GET /courses/courses/", async () => {
    mockGhl.request.mockResolvedValueOnce({ courses: [{ id: "c1", name: "Course 1" }] });

    const result = await executeSkill({
      registry,
      name: "get_courses",
      ctx,
      input: {},
      deps,
    });

    expect(result.ok).toBe(true);
    expect(mockGhl.request).toHaveBeenCalledWith("GET", "/courses/courses/", null, {
      locationId: "loc-123",
    });
  });
});
