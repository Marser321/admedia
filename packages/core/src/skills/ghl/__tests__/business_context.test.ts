import { describe, it, expect, vi } from "vitest";
import { createSkillsRegistry, executeSkill } from "../../registry.js";
import { skills as businessContextSkills } from "../business_context.js";
import type { SessionContext, SkillDeps } from "../../types.js";
import fs from "node:fs";

// Mock fs
vi.mock("node:fs", () => ({
  default: {
    existsSync: vi.fn(),
    readFileSync: vi.fn(),
  },
}));

describe("Skills: Business Context", () => {
  const ctx: SessionContext = {
    userId: "test-user",
    role: "internal",
    locationId: "loc-123",
    scopes: ["*"],
  };

  const deps: SkillDeps = { 
    ghl: {} as any,
    assetsDir: "/mock/assets"
  };
  
  const registry = createSkillsRegistry();
  registry.registerAll(businessContextSkills);

  it("read_business_context: lee KNOWLEDGE.md si existe", async () => {
    vi.mocked(fs.existsSync).mockReturnValue(true);
    vi.mocked(fs.readFileSync).mockReturnValue("Mock Knowledge Content");

    const result = await executeSkill({
      registry,
      name: "read_business_context",
      ctx,
      input: {},
      deps,
    });

    expect(result.ok).toBe(true);
    expect(result.data?.context).toBe("Mock Knowledge Content");
  });

  it("read_business_context: falla si el archivo no existe", async () => {
    vi.mocked(fs.existsSync).mockReturnValue(false);

    const result = await executeSkill({
      registry,
      name: "read_business_context",
      ctx,
      input: {},
      deps,
    });

    expect(result.ok).toBe(false);
    expect(result.error).toContain("no encontrado");
  });
});
