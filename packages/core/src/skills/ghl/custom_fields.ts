/**
 * Skills GHL: Custom Fields — CRUD completo.
 *
 * Operaciones:
 *   - `list_custom_fields`   — lectura, sin confirmación.
 *   - `create_custom_field`  — escritura, con confirmación.
 *   - `update_custom_field`  — escritura, con confirmación.
 *   - `delete_custom_field`  — escritura destructiva, con confirmación + warning.
 *
 * API GHL:
 *   - GET    /locations/{locationId}/customFields
 *   - POST   /locations/{locationId}/customFields
 *   - PUT    /locations/{locationId}/customFields/{id}
 *   - DELETE /locations/{locationId}/customFields/{id}
 *
 * Permisos:
 *   - list/update: rol "any" (clientes pueden ver y editar sus campos).
 *   - create/delete: rol "internal" (solo equipo AD Media).
 *
 * Referencia: docs/data_model_automatizaciones.md §2.3 (CustomField).
 */

import { z } from "zod";
import type { Skill, SkillResult } from "../types.js";

// ─── Schemas ───────────────────────────────────────────────────────

const customFieldTypeEnum = z.enum([
  "TEXT", "NUMBER", "DATE", "DROPDOWN", "RADIO", "CHECKBOX",
  "TEXTAREA", "PHONE", "EMAIL", "FILE",
]).describe("Tipo del campo personalizado. Determina cómo se renderiza en GHL.");

export const listCustomFieldsInputSchema = z.object({}).describe(
  "Sin parámetros. Lista todos los custom fields de la sub-cuenta.",
);
export type ListCustomFieldsInput = z.infer<typeof listCustomFieldsInputSchema>;

export const createCustomFieldInputSchema = z.object({
  name: z.string().min(1).max(100).describe(
    "Nombre/label del custom field. Visible en el panel GHL del contacto.",
  ),
  type: customFieldTypeEnum,
  values: z.array(z.string()).optional().describe(
    "Valores del campo. Requerido si type es DROPDOWN, RADIO o CHECKBOX.",
  ),
  position: z.number().int().min(0).optional().describe(
    "Orden en el panel de contacto (0 = primero). Si se omite, GHL lo pone al final.",
  ),
});
export type CreateCustomFieldInput = z.infer<typeof createCustomFieldInputSchema>;

export const updateCustomFieldInputSchema = z.object({
  customFieldId: z.string().min(1).describe("ID del custom field a actualizar."),
  name: z.string().min(1).max(100).optional().describe("Nuevo nombre/label."),
  values: z.array(z.string()).optional().describe(
    "Nuevos valores (solo para DROPDOWN/RADIO/CHECKBOX).",
  ),
  position: z.number().int().min(0).optional().describe("Nueva posición."),
});
export type UpdateCustomFieldInput = z.infer<typeof updateCustomFieldInputSchema>;

export const deleteCustomFieldInputSchema = z.object({
  customFieldId: z.string().min(1).describe("ID del custom field a eliminar."),
});
export type DeleteCustomFieldInput = z.infer<typeof deleteCustomFieldInputSchema>;

// ─── Tipos para respuestas GHL ─────────────────────────────────────

interface GhlCustomField {
  id: string;
  name: string;
  fieldKey: string;
  dataType: string;
  position?: number;
}

// ─── Skills ────────────────────────────────────────────────────────

export const listCustomFields: Skill<ListCustomFieldsInput, { customFields: GhlCustomField[] }> = {
  name: "list_custom_fields",
  description: "Listar todos los custom fields (campos personalizados) de la sub-cuenta GHL.",
  inputSchema: listCustomFieldsInputSchema,
  requiredScopes: ["locations.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, _input, { ghl }) {
    try {
      const data = await ghl.request<{ customFields: GhlCustomField[] }>(
        "GET",
        `/locations/${ctx.locationId}/customFields`,
      );
      return { ok: true, data: { customFields: data.customFields || [] } };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `No se pudieron listar los custom fields: ${message}` };
    }
  },
};

export const createCustomField: Skill<CreateCustomFieldInput, GhlCustomField> = {
  name: "create_custom_field",
  description: "Crear un nuevo custom field (campo personalizado) en la sub-cuenta GHL.",
  inputSchema: createCustomFieldInputSchema,
  requiredScopes: ["locations.write"],
  requiredRole: "internal",
  confirmBeforeWrite: true,

  async execute(ctx, input, { ghl }) {
    // Validación de negocio
    const needsValues = ["DROPDOWN", "RADIO", "CHECKBOX"].includes(input.type);
    if (needsValues && (!input.values || input.values.length === 0)) {
      return {
        ok: false,
        error: `Si type=${input.type}, values[] debe tener al menos un valor.`,
      };
    }

    // Doble confirmación
    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: buildCreatePreview(input, ctx.locationId),
          payload: input,
        },
      };
    }

    try {
      const result = await ghl.request<GhlCustomField>(
        "POST",
        `/locations/${ctx.locationId}/customFields`,
        {
          name: input.name,
          dataType: input.type,
          ...(input.values ? { options: input.values } : {}),
          ...(input.position !== undefined ? { position: input.position } : {}),
        },
      );
      return { ok: true, data: result };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `No se pudo crear el custom field: ${message}` };
    }
  },
};

export const updateCustomField: Skill<UpdateCustomFieldInput, GhlCustomField> = {
  name: "update_custom_field",
  description: "Actualizar un custom field existente en la sub-cuenta GHL.",
  inputSchema: updateCustomFieldInputSchema,
  requiredScopes: ["locations.write"],
  requiredRole: "any",
  confirmBeforeWrite: true,

  async execute(ctx, input, { ghl }) {
    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: buildUpdatePreview(input, ctx.locationId),
          payload: input,
        },
      };
    }

    const body: Record<string, unknown> = {};
    if (input.name) body.name = input.name;
    if (input.values) body.options = input.values;
    if (input.position !== undefined) body.position = input.position;

    try {
      const result = await ghl.request<GhlCustomField>(
        "PUT",
        `/locations/${ctx.locationId}/customFields/${input.customFieldId}`,
        body,
      );
      return { ok: true, data: result };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `No se pudo actualizar el custom field: ${message}` };
    }
  },
};

export const deleteCustomField: Skill<DeleteCustomFieldInput, { success: boolean }> = {
  name: "delete_custom_field",
  description: "⚠️ ELIMINAR un custom field de la sub-cuenta GHL. Acción DESTRUCTIVA e irreversible.",
  inputSchema: deleteCustomFieldInputSchema,
  requiredScopes: ["locations.write"],
  requiredRole: "internal",
  confirmBeforeWrite: true,

  async execute(ctx, input, { ghl }) {
    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: [
            `⚠️ **ACCIÓN DESTRUCTIVA** — Eliminar custom field`,
            ``,
            `  • ID: \`${input.customFieldId}\``,
            `  • Sub-cuenta: \`${ctx.locationId}\``,
            ``,
            `Esta acción es **irreversible**. Todos los valores guardados en contactos se perderán.`,
            ``,
            `¿Procedo?`,
          ].join("\n"),
          payload: input,
        },
      };
    }

    try {
      await ghl.request(
        "DELETE",
        `/locations/${ctx.locationId}/customFields/${input.customFieldId}`,
      );
      return { ok: true, data: { success: true } };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `No se pudo eliminar el custom field: ${message}` };
    }
  },
};

// ─── Helpers ───────────────────────────────────────────────────────

function buildCreatePreview(input: CreateCustomFieldInput, locationId: string): string {
  const lines = [
    `Voy a crear un custom field en la sub-cuenta \`${locationId}\`:`,
    ``,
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

function buildUpdatePreview(input: UpdateCustomFieldInput, locationId: string): string {
  const lines = [
    `Voy a actualizar el custom field \`${input.customFieldId}\` en \`${locationId}\`:`,
    ``,
  ];
  if (input.name) lines.push(`  • Nuevo nombre: **${input.name}**`);
  if (input.values?.length) {
    lines.push(`  • Nuevos valores: ${input.values.map((v) => `\`${v}\``).join(", ")}`);
  }
  if (input.position !== undefined) {
    lines.push(`  • Nueva posición: ${input.position}`);
  }
  lines.push("", "¿Procedo?");
  return lines.join("\n");
}

// ─── Export array para barrel ──────────────────────────────────────

export const skills = [listCustomFields, createCustomField, updateCustomField, deleteCustomField];
