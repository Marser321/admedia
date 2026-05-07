/**
 * Interfaces puras del sistema de Skills.
 * La implementación concreta del Registry vive en `registry.ts`.
 */

import type { ZodTypeAny } from "zod";
import type { GhlClient } from "../ghl/client.js";

export type Role = "internal" | "client" | "any";

/**
 * Contexto de la sesión que ejecuta una skill.
 * Cada llamada GHL debe usar `ctx.locationId`, no el de config global.
 */
export interface SessionContext {
  userId: string;
  role: Role;
  locationId: string;
  scopes?: string[];
  /** Marca que el usuario ya confirmó la operación (segunda llamada del flujo). */
  confirmed?: boolean;
}

/**
 * Resultado de ejecutar una skill.
 *
 * Tres casos:
 *   1. Éxito: `{ ok: true, data: ... }`.
 *   2. Error controlado: `{ ok: false, error: "mensaje legible" }`.
 *   3. Confirmación pendiente (skills con `confirmBeforeWrite`):
 *      `{ ok: false, pendingConfirmation: { summary, payload } }`.
 *      El runtime expone `summary` al modelo, espera "Sí" del humano,
 *      y re-llama la skill con `ctx.confirmed = true`.
 */
export type SkillResult<T = unknown> =
  | { ok: true; data: T; error?: never; pendingConfirmation?: never }
  | { ok: false; error: string; data?: never; pendingConfirmation?: never }
  | {
      ok: false;
      pendingConfirmation: {
        summary: string;
        payload: unknown;
      };
      error?: string;
      data?: never;
    };

export interface SkillDeps {
  ghl: GhlClient;
  assetsDir?: string;
}

export interface Skill<TInput = unknown, TOutput = unknown> {
  /** Nombre snake_case que el modelo invoca (ej: "create_custom_field"). */
  name: string;
  aliases?: string[];
  /** 1 línea legible. Lo que el modelo lee al decidir si invocar. */
  description: string;
  /** Schema zod del input. Se convierte automáticamente a function declaration Gemini. */
  inputSchema: ZodTypeAny;
  /** Lista de scopes GHL requeridos (validados contra mcp_config.json). */
  requiredScopes: string[];
  /** Quién puede invocar esta skill. */
  requiredRole: Role;
  /**
   * Si `true`, la primera ejecución devuelve `pendingConfirmation` y NO toca GHL.
   * El runtime debe re-invocar con `ctx.confirmed = true` para ejecutar.
   */
  confirmBeforeWrite: boolean;
  execute(ctx: SessionContext, input: TInput, deps: SkillDeps): Promise<SkillResult<TOutput>>;
}
