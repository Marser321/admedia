/**
 * ╔══════════════════════════════════════════════════════════════════╗
 * ║  PLANTILLA CANÓNICA DE SKILL GHL                                 ║
 * ║  Copiar este archivo, renombrar, ajustar — NO INVENTAR PATRONES. ║
 * ╚══════════════════════════════════════════════════════════════════╝
 *
 * Este archivo define `exampleCreateResource`, una skill ficticia que muestra
 * TODOS los patrones que una skill GHL real debe seguir:
 *
 *   1. Declarar el `inputSchema` con zod (con .describe() en cada campo).
 *   2. Configurar `requiredScopes`, `requiredRole`, `confirmBeforeWrite`.
 *   3. Manejar el flujo de doble confirmación (pendingConfirmation → execute).
 *   4. Usar `ctx.locationId` (NO `ghl.locationId` global).
 *   5. Capturar errores GHL y devolverlos como `SkillResult.error`.
 *
 * Convenciones de naming (ver docs/data_model_automatizaciones.md §7):
 *   - `name` snake_case verbo + objeto: `create_custom_field`, `list_calendars`.
 *   - Schema zod export como `<skillName>InputSchema`.
 *   - Tipo TS export como `<SkillName>Input`.
 *
 * Para skills con varias operaciones (ej. custom_fields tiene CRUD), exportar
 * múltiples `Skill` desde el mismo archivo: `createCustomField`, `listCustomFields`,
 * `updateCustomField`, `deleteCustomField`.
 */

import { z } from "zod";
import type { Skill, SkillResult } from "../types.js";

// ─────────────────────────────────────────────────────────────────────
// 1. Schema zod del input
// ─────────────────────────────────────────────────────────────────────
//
// Reglas:
//   - Cada campo lleva `.describe()` con texto que el LLM va a leer.
//   - Los campos opcionales se marcan con `.optional()` (NO con `.nullable()` —
//     Gemini no soporta null como tipo).
//   - Para enums, usar `z.enum([...])` (no `z.string().refine(...)`).
//
// El converter zod_to_gemini transforma esto automáticamente al formato
// que espera la API de Gemini (tipos en MAYÚSCULAS, enum, required, etc.).

export const exampleCreateResourceInputSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(100)
    .describe("Nombre del recurso a crear. Visible en el panel GHL."),

  type: z
    .enum(["TEXT", "NUMBER", "DATE", "DROPDOWN"])
    .describe("Tipo del recurso. Determina cómo se renderiza en GHL."),

  values: z
    .array(z.string())
    .optional()
    .describe("Valores del dropdown. Requerido solo si type=DROPDOWN."),

  position: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Orden en el panel (0 = primero). Si se omite, GHL lo pone al final."),
});

export type ExampleCreateResourceInput = z.infer<typeof exampleCreateResourceInputSchema>;

// ─────────────────────────────────────────────────────────────────────
// 2. Definición de la skill
// ─────────────────────────────────────────────────────────────────────

export const exampleCreateResource: Skill<ExampleCreateResourceInput, { id: string; name: string }> = {
  name: "example_create_resource",

  description:
    "[PLANTILLA, NO USAR EN PROD] Crea un recurso ficticio en GHL para demostrar el patrón de skill.",

  inputSchema: exampleCreateResourceInputSchema,

  /**
   * Scopes GHL necesarios. Deben aparecer también en `mcp_config.json`.
   * Si la skill no los declara, el registry falla al arrancar.
   */
  requiredScopes: ["locations.write"],

  /**
   * `internal` — solo equipo AD Media (Mario y staff).
   * `client`   — clientes externos sobre su propia sub-cuenta.
   * `any`      — ambos.
   *
   * Cuando dudes, elegir el más restrictivo. Subir permisos es 1 línea.
   */
  requiredRole: "internal",

  /**
   * `true` — operaciones de escritura, destructivas, comunicacionales.
   *          La primera llamada devuelve `pendingConfirmation` y NO toca GHL.
   *          El runtime espera "Sí" del humano y re-llama con `ctx.confirmed = true`.
   * `false` — operaciones de lectura puras (list, get, search).
   *
   * En duda, marcar `true`. La doble confirmación nunca daña; saltársela sí.
   */
  confirmBeforeWrite: true,

  /**
   * El cuerpo de la skill. NUNCA loggear ni alertar desde acá — sólo
   * devolver `SkillResult`. El runtime se encarga de logs y eventos.
   */
  async execute(ctx, input, { ghl }) {
    // ─── 1. Validaciones de negocio (zod ya validó tipos) ──────────
    if (input.type === "DROPDOWN" && (!input.values || input.values.length === 0)) {
      return {
        ok: false,
        error: "Si type=DROPDOWN, values[] debe tener al menos un valor.",
      };
    }

    // ─── 2. Doble confirmación ─────────────────────────────────────
    // Si esta skill escribe en GHL del cliente y el usuario aún no confirmó,
    // devolver un preview legible. NO TOCAR GHL EN ESTE PASO.
    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: buildPreview(input, ctx.locationId),
          payload: input,
        },
      };
    }

    // ─── 3. Validación multi-tenant ────────────────────────────────
    // Las skills DEBEN usar ctx.locationId, no el de config global.
    // El registry ya validó que ctx.locationId existe (no vacío),
    // pero igual lo respetamos en cada llamada GHL.
    const locationId = ctx.locationId;

    // ─── 4. Llamada GHL ────────────────────────────────────────────
    // El cliente GHL ya tiene su propio try/catch interno que lanza con
    // mensajes legibles. Acá solo capturamos para devolverlo como SkillResult.
    try {
      const ghlResponse = await ghl.request<{ id: string; name: string }>(
        "POST",
        `/locations/${locationId}/example-resources`,
        {
          name: input.name,
          type: input.type,
          values: input.values,
          position: input.position,
        },
      );

      // ─── 5. Resultado de éxito ──────────────────────────────────
      return {
        ok: true,
        data: {
          id: ghlResponse.id,
          name: ghlResponse.name,
        },
      };
    } catch (err: any) {
      // El cliente GHL ya formateó el error como "GHL <status>: <body>".
      // Lo devolvemos al runtime tal cual; no lo loggeamos acá.
      return {
        ok: false,
        error: `No se pudo crear el recurso: ${err.message}`,
      };
    }
  },
};

// ─────────────────────────────────────────────────────────────────────
// 3. Helpers privados de la skill
// ─────────────────────────────────────────────────────────────────────
//
// Mantener helpers DENTRO del archivo de la skill cuando son específicos.
// Solo extraer a un módulo común si tres o más skills los reusan.

function buildPreview(input: ExampleCreateResourceInput, locationId: string): string {
  const lines = [
    `Voy a crear un recurso en la sub-cuenta \`${locationId}\`:`,
    "",
    `  • Nombre: **${input.name}**`,
    `  • Tipo: \`${input.type}\``,
  ];
  if (input.values?.length) {
    lines.push(`  • Valores: ${input.values.map((v) => `\`${v}\``).join(", ")}`);
  }
  if (input.position !== undefined) {
    lines.push(`  • Posición: ${input.position}`);
  }
  lines.push("", "¿Procedo?");
  return lines.join("\n");
}

// ─────────────────────────────────────────────────────────────────────
// 4. Re-export del array de skills del archivo
// ─────────────────────────────────────────────────────────────────────
//
// Cada archivo de skill exporta `skills: Skill[]` con todas las skills que
// define. Así el barrel index.ts puede consumirlo uniformemente:
//
//   import { skills as customFieldsSkills } from './custom_fields.js';
//   registry.registerAll(customFieldsSkills);

export const skills = [exampleCreateResource];

// ─────────────────────────────────────────────────────────────────────
// CHECKLIST AL CREAR UNA SKILL NUEVA
// ─────────────────────────────────────────────────────────────────────
//
//  □ Schema zod tiene .describe() en cada campo (lo lee el LLM)
//  □ Campos opcionales son .optional(), nunca .nullable()
//  □ name es snake_case verbo+objeto (ej: create_custom_field)
//  □ requiredScopes están declarados en mcp_config.json
//  □ requiredRole es el más restrictivo posible
//  □ confirmBeforeWrite=true para escrituras / destructivas
//  □ El preview es legible para humano (no JSON crudo)
//  □ ctx.locationId se usa en cada URL/payload GHL
//  □ Errores GHL devueltos como SkillResult.error (no thrown)
//  □ Test E2E con mock GhlClient en __tests__/<skill>.test.ts
//  □ Skill registrada en el barrel skills/index.ts
//
