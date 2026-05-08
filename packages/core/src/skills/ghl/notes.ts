/**
 * Skills GHL: Notas de contactos.
 */

import { z } from "zod";
import type { Skill } from "../types.js";

// ─── Schemas ───────────────────────────────────────────────────────

export const createNoteInputSchema = z.object({
  contactId: z.string().min(1).describe("ID del contacto."),
  text: z.string().min(1).describe("Contenido de la nota."),
});

// ─── Tipos GHL ─────────────────────────────────────────────────────

interface GhlNote {
  id: string;
  contactId: string;
  body: string;
  dateAdded: string;
}

// ─── Skills ────────────────────────────────────────────────────────

export const createNote: Skill<z.infer<typeof createNoteInputSchema>, { note: GhlNote }> = {
  name: "create_note",
  aliases: ["add_contact_note"],
  description: "Agregar una nota a un contacto.",
  inputSchema: createNoteInputSchema,
  requiredScopes: ["contacts.write"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, input, { ghl }) {
    try {
      const result = await ghl.request<{ note: GhlNote }>(
        "POST",
        `/contacts/${input.contactId}/notes`,
        { body: input.text }
      );
      return { ok: true, data: result };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const skills = [createNote];
