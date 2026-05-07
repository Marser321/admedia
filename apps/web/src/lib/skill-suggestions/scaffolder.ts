/**
 * Scaffolder de Skills (Uroboros V2).
 * Genera el código TypeScript para una nueva skill basada en una sugerencia.
 */

export interface SkillStubInput {
  name: string;        // "create_split_schedule_calendar"
  description: string;
  ghlEndpoint?: string; // "POST /calendars"
  exampleInput?: string; // JSON stringified
}

export function generateSkillStub(input: SkillStubInput) {
  const camelName = input.name.replace(/_([a-z])/g, (g) => g[1].toUpperCase());
  const pascalName = camelName.charAt(0).toUpperCase() + camelName.slice(1);
  
  // Intentar inferir schema de Zod si hay exampleInput
  let zodFields = "  // TODO: Definir campos del schema\n  id: z.string().describe(\"ID del recurso\"),";
  if (input.exampleInput) {
    try {
      const parsed = JSON.parse(input.exampleInput);
      zodFields = Object.keys(parsed)
        .map(key => {
          const val = parsed[key];
          const type = typeof val === 'number' ? 'number()' : typeof val === 'boolean' ? 'boolean()' : 'string()';
          return `  ${key}: z.${type}.describe(\"Campo auto-generado\"),`;
        })
        .join("\n");
    } catch (e) {
      // Fallback a campos genéricos
    }
  }

  const content = `import { z } from "zod";
import type { Skill } from "../types.js";

/**
 * AUTO-GENERADO por Uroboros Scaffolder.
 * Descripción: ${input.description}
 * TODO: Validar endpoint y schema contra la documentación oficial de GoHighLevel.
 */

export const ${camelName}InputSchema = z.object({
${zodFields}
});

export const ${camelName}: Skill = {
  name: "${input.name}",
  description: "${input.description}",
  inputSchema: ${camelName}InputSchema,
  requiredScopes: [], // TODO: Definir scopes necesarios (ej: 'calendars.readonly')
  requiredRole: "internal",
  confirmBeforeWrite: true,
  async execute(ctx, input, { ghl }) {
    try {
      const result = await ghl.request(
        "${input.ghlEndpoint?.split(" ")[0] || "POST"}",
        \`${input.ghlEndpoint?.split(" ")[1] || "/TODO_ENDPOINT"}\`,
        input
      );
      return { ok: true, data: result };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const skills = [${camelName}];
`;

  const testContent = `import { describe, it, expect, vi } from "vitest";
import { ${camelName} } from "./${input.name.replace(/_/g, '-')}.js";

describe("Skill: ${input.name}", () => {
  it("should be defined and have correct name", () => {
    expect(${camelName}.name).toBe("${input.name}");
  });

  // TODO: Agregar más tests unitarios con mocks de GHL
});
`;

  const registryPatch = `
// 1. Crear archivo: packages/core/src/skills/ghl/${input.name.replace(/_/g, '-')}.ts
// 2. Registrar en packages/core/src/skills/index.ts:
import { skills as ${camelName}Skills } from "./ghl/${input.name.replace(/_/g, '-')}.js";
// ...
export const allFormalSkills: Skill<any, any>[] = [
  // ...
  ...${camelName}Skills,
];
`;

  return {
    filename: `${input.name.replace(/_/g, '-')}.ts`,
    content,
    testContent,
    registryPatch
  };
}
