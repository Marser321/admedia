/**
 * Skills GHL: Tags — lectura + asignación/remoción en contactos.
 *
 * Operaciones:
 *   - `list_tags`                — lectura, sin confirmación.
 *   - `add_tags_to_contact`      — escritura, con confirmación.
 *   - `remove_tags_from_contact` — escritura, con confirmación.
 *
 * Migración 1:1 desde tools.ts: getTags, addContactTags, removeContactTags.
 */

import { z } from "zod";
import type { Skill } from "../types.js";

// ─── Schemas ───────────────────────────────────────────────────────

export const listTagsInputSchema = z.object({}).describe(
  "Sin parámetros. Lista todas las etiquetas de la sub-cuenta.",
);

export const addTagsToContactInputSchema = z.object({
  contactId: z.string().min(1).describe("ID del contacto al que agregar tags."),
  tags: z.array(z.string().min(1)).min(1).describe("Tags a agregar."),
});

export const removeTagsFromContactInputSchema = z.object({
  contactId: z.string().min(1).describe("ID del contacto del que remover tags."),
  tags: z.array(z.string().min(1)).min(1).describe("Tags a remover."),
});

// ─── Skills ────────────────────────────────────────────────────────

export const listTags: Skill = {
  name: "list_tags",
  aliases: ["get_tags"],
  description: "Descargar el diccionario completo de etiquetas (tags) de la sub-cuenta GHL.",
  inputSchema: listTagsInputSchema,
  requiredScopes: ["locations.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, _input, { ghl }) {
    try {
      const data = await ghl.request("GET", `/locations/${ctx.locationId}/tags`);
      return { ok: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `No se pudieron listar las tags: ${message}` };
    }
  },
};

export const addTagsToContact: Skill = {
  name: "add_tags_to_contact",
  aliases: ["add_contact_tags"],
  description: "Agregar etiquetas (tags) a un contacto. Requiere confirmación.",
  inputSchema: addTagsToContactInputSchema,
  requiredScopes: ["contacts.write"],
  requiredRole: "any",
  confirmBeforeWrite: true,

  async execute(ctx, input, { ghl }) {
    const args = input as z.infer<typeof addTagsToContactInputSchema>;

    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: [
            `Voy a agregar tags al contacto \`${args.contactId}\`:`,
            ``,
            `  • Tags: ${args.tags.map((t) => `\`${t}\``).join(", ")}`,
            ``,
            `¿Procedo?`,
          ].join("\n"),
          payload: input,
        },
      };
    }

    try {
      const data = await ghl.request("POST", `/contacts/${args.contactId}/tags`, {
        tags: args.tags,
      });
      return { ok: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `No se pudieron agregar tags: ${message}` };
    }
  },
};

export const removeTagsFromContact: Skill = {
  name: "remove_tags_from_contact",
  aliases: ["remove_contact_tags"],
  description: "Remover etiquetas (tags) de un contacto. Requiere confirmación.",
  inputSchema: removeTagsFromContactInputSchema,
  requiredScopes: ["contacts.write"],
  requiredRole: "any",
  confirmBeforeWrite: true,

  async execute(ctx, input, { ghl }) {
    const args = input as z.infer<typeof removeTagsFromContactInputSchema>;

    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: [
            `Voy a remover tags del contacto \`${args.contactId}\`:`,
            ``,
            `  • Tags: ${args.tags.map((t) => `\`${t}\``).join(", ")}`,
            ``,
            `¿Procedo?`,
          ].join("\n"),
          payload: input,
        },
      };
    }

    try {
      const data = await ghl.request("DELETE", `/contacts/${args.contactId}/tags`, {
        tags: args.tags,
      });
      return { ok: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `No se pudieron remover tags: ${message}` };
    }
  },
};

export const skills = [listTags, addTagsToContact, removeTagsFromContact];
