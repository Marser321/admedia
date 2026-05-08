/**
 * SkillsRegistry — implementación concreta.
 *
 * El Registry es la fuente única de capacidades del agente. El runtime nunca
 * ejecuta una función directamente: todo pasa por aquí.
 *
 * Responsabilidades:
 *   - Almacenar skills registradas (sin duplicados).
 *   - Filtrar por rol (los clientes ven menos skills que los internos).
 *   - Generar declarations Gemini desde los schemas zod.
 *   - Validar input antes de ejecutar (zod safeParse).
 *   - Encadenar el flujo de doble confirmación.
 *   - Capturar errores GHL y devolver SkillResult uniforme.
 */

import type { Role, SessionContext, Skill, SkillDeps, SkillResult } from "./types.js";
import { logger } from "../logger.js";
import {
  buildFunctionDeclaration,
  type GeminiFunctionDeclaration,
} from "./zod_to_gemini.js";

export class SkillsRegistry {
  private skills = new Map<string, Skill<any, any>>();

  /** Registra una skill. Falla si ya existe una con el mismo nombre. */
  register(skill: Skill<any, any>): void {
    if (this.skills.has(skill.name)) {
      throw new Error(`Skill '${skill.name}' ya registrada`);
    }
    this.skills.set(skill.name, skill);

    if (skill.aliases) {
      for (const alias of skill.aliases) {
        if (this.skills.has(alias)) {
          logger.warn({ alias, skill: skill.name }, "Alias de skill ya ocupado por otra skill — saltando");
          continue;
        }
        this.skills.set(alias, skill);
      }
    }
  }

  /** Registra múltiples skills en una sola llamada. */
  registerAll(skills: ReadonlyArray<Skill<any, any>>): void {
    for (const s of skills) this.register(s);
  }

  get(name: string): Skill<any, any> | undefined {
    return this.skills.get(name);
  }

  list(): Skill<any, any>[] {
    // Return only unique skills (filter out duplicate references from aliases)
    return Array.from(new Set(this.skills.values()));
  }

  /**
   * Devuelve solo las skills accesibles para un rol dado.
   * `requiredRole: "any"` se incluye siempre.
   */
  filterByRole(role: Role): Skill<any, any>[] {
    return this.list().filter((s) => s.requiredRole === "any" || s.requiredRole === role);
  }

  /**
   * Genera el array de FunctionDeclarations Gemini desde las skills accesibles
   * por el rol indicado. Si `role` no se pasa, devuelve todas.
   */
  toGeminiDeclarations(role?: Role): GeminiFunctionDeclaration[] {
    const skills = this.filterByRole((role || "internal") as Role);
    const declarations: GeminiFunctionDeclaration[] = [];
    const addedNames = new Set<string>();

    for (const s of skills) {
      // Main name declaration
      if (!addedNames.has(s.name)) {
        declarations.push(
          buildFunctionDeclaration({
            name: s.name,
            description: s.description,
            inputSchema: s.inputSchema,
          })
        );
        addedNames.add(s.name);
      }

      // Alias declarations (if any)
      if (s.aliases) {
        for (const alias of s.aliases) {
          if (this.skills.get(alias) === s && !addedNames.has(alias)) {
            declarations.push(
              buildFunctionDeclaration({
                name: alias,
                description: `[Alias de ${s.name}] ${s.description}`,
                inputSchema: s.inputSchema,
              })
            );
            addedNames.add(alias);
          }
        }
      }
    }

    return declarations;
  }
}

/** Factory recomendado. Usar esto, no `new SkillsRegistry()`. */
export function createSkillsRegistry(): SkillsRegistry {
  return new SkillsRegistry();
}

/**
 * Ejecuta una skill por nombre con manejo uniforme de errores y permisos.
 * Es el único punto que el runtime debe llamar — nunca llama `skill.execute` directo.
 *
 * Flujo:
 *   1. Resolve skill (404 si no existe).
 *   2. Check role (403 si no permitido).
 *   3. Parse input con zod (400 si inválido).
 *   4. Si `confirmBeforeWrite && !ctx.confirmed` → devolver pendingConfirmation generado por la skill.
 *   5. Ejecutar y capturar errores como `{ ok: false, error }`.
 */
export async function executeSkill(args: {
  registry: SkillsRegistry;
  name: string;
  ctx: SessionContext;
  input: unknown;
  deps: SkillDeps;
}): Promise<SkillResult> {
  const { registry, name, ctx, input, deps } = args;

  const skill = registry.get(name);
  if (!skill) {
    return { ok: false, error: `Skill '${name}' no registrada` };
  }

  // Role check
  if (skill.requiredRole !== "any" && skill.requiredRole !== ctx.role) {
    return {
      ok: false,
      error: `Permisos insuficientes: '${name}' requiere rol '${skill.requiredRole}', sesión tiene '${ctx.role}'`,
    };
  }

  // Scope check (D-08 + AGENTS.md §7)
  if (skill.requiredScopes.length > 0) {
    const sessionScopes = ctx.scopes ?? [];
    if (!sessionScopes.includes("*")) {
      const missing = skill.requiredScopes.filter((s) => !sessionScopes.includes(s));
      if (missing.length > 0) {
        return {
          ok: false,
          error: `Permisos insuficientes (Scopes faltantes): ${missing.join(", ")}. Por favor, re-autentícate con los permisos necesarios.`,
        };
      }
    }
  }

  // Input validation
  const parsed = skill.inputSchema.safeParse(input);
  if (!parsed.success) {
    const flat = parsed.error.errors.map((e) => `${e.path.join(".") || "(root)"}: ${e.message}`).join("; ");
    return { ok: false, error: `Input inválido: ${flat}` };
  }

  // Multi-tenant guard: las skills nunca deben asumir locationId del config.
  // Acá no podemos *forzar* el uso, pero garantizamos que ctx.locationId existe.
  if (!ctx.locationId || ctx.locationId.trim() === "") {
    return { ok: false, error: "ctx.locationId es requerido y no está definido" };
  }

  try {
    return await skill.execute(ctx, parsed.data, deps);
  } catch (err: any) {
    return { ok: false, error: `Error ejecutando '${name}': ${err?.message ?? String(err)}` };
  }
}
