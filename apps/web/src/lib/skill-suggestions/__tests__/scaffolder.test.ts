import { describe, it, expect } from "vitest";
import { generateSkillStub } from "../scaffolder.js";

describe("Scaffolder: generateSkillStub", () => {
  it("should generate a valid TS file with basic info", () => {
    const input = {
      name: "create_legal_case",
      description: "Crea un caso legal en el CRM",
      ghlEndpoint: "POST /legal/cases"
    };

    const result = generateSkillStub(input);

    expect(result.filename).toBe("create-legal-case.ts");
    expect(result.content.includes("export const createLegalCaseInputSchema")).toBeTruthy();
    expect(result.content.includes('name: "create_legal_case"')).toBeTruthy();
    expect(result.content.includes('POST')).toBeTruthy();
    expect(result.content.includes('/legal/cases')).toBeTruthy();
  });

  it("should infer zod fields from example input", () => {
    const input = {
      name: "update_score",
      description: "Actualiza el score",
      exampleInput: JSON.stringify({ score: 100, active: true, name: "Test" })
    };

    const result = generateSkillStub(input);

    expect(result.content.includes("score: z.number()")).toBeTruthy();
    expect(result.content.includes("active: z.boolean()")).toBeTruthy();
    expect(result.content.includes("name: z.string()")).toBeTruthy();
  });

  it("should generate test content and registry patch", () => {
    const input = {
      name: "test_skill",
      description: "Test description"
    };

    const result = generateSkillStub(input);

    expect(result.testContent.includes('describe("Skill: test_skill"')).toBeTruthy();
    expect(result.registryPatch.includes("import { skills as testSkillSkills }")).toBeTruthy();
  });
});
