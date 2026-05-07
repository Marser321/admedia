import { describe, it, expect } from "vitest";
import { z } from "zod";
import { zodToGeminiSchema, buildFunctionDeclaration } from "../zod_to_gemini.js";

describe("Schema Conversion: Zod to Gemini", () => {
  it("ZodString → STRING", () => {
    expect(zodToGeminiSchema(z.string())).toEqual({ type: "STRING" });
  });

  it("ZodString con descripción", () => {
    expect(zodToGeminiSchema(z.string().describe("hola"))).toEqual({
      type: "STRING",
      description: "hola",
    });
  });

  it("ZodNumber → NUMBER", () => {
    expect(zodToGeminiSchema(z.number())).toEqual({ type: "NUMBER" });
  });

  it("ZodNumber.int() → INTEGER", () => {
    expect(zodToGeminiSchema(z.number().int())).toEqual({ type: "INTEGER" });
  });

  it("ZodBoolean → BOOLEAN", () => {
    expect(zodToGeminiSchema(z.boolean())).toEqual({ type: "BOOLEAN" });
  });

  it("ZodEnum → STRING con enum", () => {
    const result = zodToGeminiSchema(z.enum(["A", "B", "C"]));
    expect(result.type).toBe("STRING");
    expect([...(result.enum ?? [])]).toEqual(["A", "B", "C"]);
  });

  it("ZodLiteral string → STRING con enum [valor]", () => {
    expect(zodToGeminiSchema(z.literal("foo"))).toEqual({
      type: "STRING",
      enum: ["foo"],
    });
  });

  it("ZodArray → ARRAY con items", () => {
    expect(zodToGeminiSchema(z.array(z.string()))).toEqual({
      type: "ARRAY",
      items: { type: "STRING" },
    });
  });

  it("ZodObject con required correctamente derivado", () => {
    const schema = z.object({
      name: z.string().describe("Nombre"),
      age: z.number().int().optional(),
    });
    const result = zodToGeminiSchema(schema);
    expect(result.type).toBe("OBJECT");
    expect(result.required).toEqual(["name"]);
    expect(result.properties?.name?.type).toBe("STRING");
    expect(result.properties?.age?.type).toBe("INTEGER");
  });

  it("ZodOptional unwrap", () => {
    expect(zodToGeminiSchema(z.string().optional())).toEqual({ type: "STRING" });
  });

  it("ZodDefault unwrap", () => {
    expect(zodToGeminiSchema(z.string().default("x"))).toEqual({ type: "STRING" });
  });

  it("ZodEffects (transform) unwrap", () => {
    const schema = z.string().transform((s) => s.toUpperCase());
    expect(zodToGeminiSchema(schema)).toEqual({ type: "STRING" });
  });

  it("Tipo no soportado lanza error claro", () => {
    expect(() => zodToGeminiSchema(z.tuple([z.string(), z.number()]))).toThrow(/no soportado/);
  });

  it("buildFunctionDeclaration con object input", () => {
    const decl = buildFunctionDeclaration({
      name: "create_thing",
      description: "Crea una cosa",
      inputSchema: z.object({
        name: z.string(),
        count: z.number().int().optional(),
      }),
    });
    expect(decl.name).toBe("create_thing");
    expect(decl.description).toBe("Crea una cosa");
    expect(decl.parameters?.type).toBe("OBJECT");
    expect(decl.parameters?.required).toEqual(["name"]);
  });

  it("buildFunctionDeclaration sin properties omite parameters", () => {
    // Skill sin input (ej: list_pipelines)
    const decl = buildFunctionDeclaration({
      name: "list_things",
      description: "Lista cosas",
      inputSchema: z.object({}),
    });
    expect(decl.parameters).toBeUndefined();
  });
});
