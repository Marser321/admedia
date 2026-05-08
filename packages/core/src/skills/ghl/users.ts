/**
 * Skills GHL: Usuarios y Asignación.
 */

import { z } from "zod";
import type { Skill } from "../types.js";

// ─── Schemas ───────────────────────────────────────────────────────

export const listUsersInputSchema = z.object({
  locationId: z.string().optional().describe("ID de location para filtrar usuarios (por defecto usa la sub-cuenta actual)."),
});

export const assignUserToContactInputSchema = z.object({
  contactId: z.string().min(1).describe("ID del contacto."),
  userId: z.string().min(1).describe("ID del usuario (miembro del equipo) a asignar."),
});

// ─── Tipos GHL ─────────────────────────────────────────────────────

interface GhlUser {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  type: string;
  roles: any;
}

// ─── Skills ────────────────────────────────────────────────────────

export const listUsers: Skill<z.infer<typeof listUsersInputSchema>, { users: GhlUser[] }> = {
  name: "list_users",
  description: "Listar los usuarios (miembros del equipo) de la sub-cuenta.",
  inputSchema: listUsersInputSchema,
  requiredScopes: ["users.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, input, { ghl }) {
    try {
      const result = await ghl.request<{ users: GhlUser[] }>(
        "GET",
        `/users/`,
        null,
        { locationId: input.locationId || ctx.locationId }
      );
      return { ok: true, data: { users: result.users || [] } };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const assignUserToContact: Skill<z.infer<typeof assignUserToContactInputSchema>, { success: boolean }> = {
  name: "assign_user_to_contact",
  description: "Asignar un contacto a un usuario específico del equipo.",
  inputSchema: assignUserToContactInputSchema,
  requiredScopes: ["contacts.write"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, input, { ghl }) {
    try {
      await ghl.request(
        "PUT",
        `/contacts/${input.contactId}`,
        { assignedTo: input.userId }
      );
      return { ok: true, data: { success: true } };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const assignLead: Skill<z.infer<typeof assignUserToContactInputSchema>, { success: boolean }> = {
  ...assignUserToContact,
  name: "assign_lead",
  description: "[Legacy Name] Asignar un contacto a un usuario específico del equipo.",
};

export const skills = [listUsers, assignUserToContact, assignLead];
