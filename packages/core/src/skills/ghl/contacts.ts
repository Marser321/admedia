/**
 * Skills GHL: Contactos — CRUD y Búsqueda.
 */

import { z } from "zod";
import type { Skill } from "../types.js";

// ─── Schemas ───────────────────────────────────────────────────────

export const searchContactsInputSchema = z.object({
  query: z.string().describe("Término de búsqueda (nombre, email, teléfono)."),
  limit: z.number().int().min(1).max(100).optional().default(20),
});

export const getContactInputSchema = z.object({
  contactId: z.string().min(1).describe("ID del contacto."),
});

export const createContactInputSchema = z.object({
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  tags: z.array(z.string()).optional(),
  customFields: z.array(z.object({
    id: z.string(),
    value: z.union([z.string(), z.array(z.string())]),
  })).optional(),
});

export const updateContactInputSchema = createContactInputSchema.extend({
  contactId: z.string().min(1).describe("ID del contacto a actualizar."),
});

export const deleteContactInputSchema = z.object({
  contactId: z.string().min(1).describe("ID del contacto a eliminar."),
});

export const getContactHistoryInputSchema = z.object({
  contactId: z.string().min(1).describe("ID del contacto para obtener su historia (notas, tareas, etc)."),
});

// ─── Tipos GHL ─────────────────────────────────────────────────────

interface GhlContact {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  tags: string[];
  customFields: Array<{ id: string; value: any }>;
}

// ─── Skills ────────────────────────────────────────────────────────

export const searchContacts: Skill<z.infer<typeof searchContactsInputSchema>, { contacts: GhlContact[] }> = {
  name: "search_contacts",
  description: "Buscar contactos en la sub-cuenta GHL.",
  inputSchema: searchContactsInputSchema,
  requiredScopes: ["contacts.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, input, { ghl }) {
    try {
      const result = await ghl.request<{ contacts: GhlContact[] }>(
        "GET",
        `/contacts/`,
        null,
        { locationId: ctx.locationId, query: input.query, limit: input.limit }
      );
      return { ok: true, data: { contacts: result.contacts || [] } };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const getContact: Skill<z.infer<typeof getContactInputSchema>, { contact: GhlContact }> = {
  name: "get_contact",
  description: "Obtener un contacto específico por ID.",
  inputSchema: getContactInputSchema,
  requiredScopes: ["contacts.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, input, { ghl }) {
    try {
      const result = await ghl.request<{ contact: GhlContact }>(
        "GET",
        `/contacts/${input.contactId}`,
      );
      return { ok: true, data: result };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const createContact: Skill<z.infer<typeof createContactInputSchema>, { contact: GhlContact }> = {
  name: "create_contact",
  description: "Crear un nuevo contacto en GHL.",
  inputSchema: createContactInputSchema,
  requiredScopes: ["contacts.write"],
  requiredRole: "any",
  confirmBeforeWrite: true,

  async execute(ctx, input, { ghl }) {
    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: `Voy a crear un contacto: ${input.firstName || ""} ${input.lastName || ""} (${input.email || "sin email"}). ¿Procedo?`,
          payload: input,
        },
      };
    }

    try {
      const result = await ghl.request<{ contact: GhlContact }>(
        "POST",
        `/contacts/`,
        { ...input, locationId: ctx.locationId }
      );
      return { ok: true, data: result };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const updateContact: Skill<z.infer<typeof updateContactInputSchema>, { contact: GhlContact }> = {
  name: "update_contact",
  description: "Actualizar un contacto existente en GHL.",
  inputSchema: updateContactInputSchema,
  requiredScopes: ["contacts.write"],
  requiredRole: "any",
  confirmBeforeWrite: true,

  async execute(ctx, input, { ghl }) {
    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: `Voy a actualizar el contacto ${input.contactId}. ¿Procedo?`,
          payload: input,
        },
      };
    }

    const { contactId, ...body } = input;
    try {
      const result = await ghl.request<{ contact: GhlContact }>(
        "PUT",
        `/contacts/${contactId}`,
        body
      );
      return { ok: true, data: result };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const deleteContact: Skill<z.infer<typeof deleteContactInputSchema>, { success: boolean }> = {
  name: "delete_contact",
  description: "⚠️ Eliminar un contacto. Acción destructiva.",
  inputSchema: deleteContactInputSchema,
  requiredScopes: ["contacts.write"],
  requiredRole: "internal",
  confirmBeforeWrite: true,

  async execute(ctx, input, { ghl }) {
    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: `⚠️ Atención: Voy a eliminar permanentemente el contacto ${input.contactId}. ¿Procedo?`,
          payload: input,
        },
      };
    }

    try {
      await ghl.request(
        "DELETE",
        `/contacts/${input.contactId}`
      );
      return { ok: true, data: { success: true } };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const getContactHistory: Skill<z.infer<typeof getContactHistoryInputSchema>, any> = {
  name: "get_contact_history",
  description: "Obtiene la vista 360 de un contacto (perfil, notas y tareas).",
  inputSchema: getContactHistoryInputSchema,
  requiredScopes: ["contacts.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, input, { ghl }) {
    try {
      const [contact, notes, tasks] = await Promise.all([
        ghl.request("GET", `/contacts/${input.contactId}`).catch(() => null),
        ghl.request("GET", `/contacts/${input.contactId}/notes`).catch(() => ({ notes: [] })),
        ghl.request("GET", `/contacts/${input.contactId}/tasks`).catch(() => ({ tasks: [] })),
      ]);

      return {
        ok: true,
        data: {
          contact: (contact as any)?.contact || contact || "N/A",
          notes: (notes as any)?.notes || [],
          tasks: (tasks as any)?.tasks || [],
        },
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `Error al obtener historia del contacto: ${message}` };
    }
  },
};

export const skills = [
  searchContacts,
  getContact,
  createContact,
  updateContact,
  deleteContact,
  getContactHistory,
];
