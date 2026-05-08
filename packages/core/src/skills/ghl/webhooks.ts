import { z } from "zod";
import type { Skill } from "../types.js";

// ─────────────────────────────────────────────────────────────────────
// 1. Schemas zod
// ─────────────────────────────────────────────────────────────────────

export const listWebhooksInputSchema = z.object({});
export type ListWebhooksInput = z.infer<typeof listWebhooksInputSchema>;

export const createWebhookInputSchema = z.object({
  url: z.string().url().describe("URL del webhook donde se enviarán las notificaciones."),
  events: z.array(z.string()).describe("Lista de eventos que disparan el webhook (ej: ['contact_created', 'opportunity_status_changed'])."),
  title: z.string().optional().describe("Título descriptivo para el webhook."),
});
export type CreateWebhookInput = z.infer<typeof createWebhookInputSchema>;

export const deleteWebhookInputSchema = z.object({
  webhookId: z.string().describe("ID del webhook a eliminar."),
});
export type DeleteWebhookInput = z.infer<typeof deleteWebhookInputSchema>;

// ─────────────────────────────────────────────────────────────────────
// 2. Skills
// ─────────────────────────────────────────────────────────────────────

export const listWebhooks: Skill<ListWebhooksInput, any> = {
  name: "list_webhooks",
  description: "Lista todos los webhooks personalizados configurados en la sub-cuenta.",
  inputSchema: listWebhooksInputSchema,
  requiredScopes: ["webhooks.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,
  async execute(ctx, _input, { ghl }) {
    try {
      const data = await ghl.request("GET", "/custom-webhooks/", null, {
        locationId: ctx.locationId,
      });
      return { ok: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `Error al listar webhooks: ${message}` };
    }
  },
};

export const createWebhook: Skill<CreateWebhookInput, any> = {
  name: "create_webhook",
  description: "Crea un nuevo webhook personalizado en la sub-cuenta.",
  inputSchema: createWebhookInputSchema,
  requiredScopes: ["webhooks.write"],
  requiredRole: "internal",
  confirmBeforeWrite: true,
  async execute(ctx, input, { ghl }) {
    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: `Voy a crear un webhook en la sub-cuenta \`${ctx.locationId}\`:\n\n` +
                   `  • URL: **${input.url}**\n` +
                   `  • Eventos: ${input.events.map(e => `\`${e}\``).join(", ")}\n` +
                   (input.title ? `  • Título: ${input.title}\n` : "") +
                   `\n¿Procedo?`,
          payload: input,
        },
      };
    }

    try {
      const data = await ghl.request("POST", "/custom-webhooks/", {
        ...input,
        locationId: ctx.locationId,
      });
      return { ok: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `Error al crear webhook: ${message}` };
    }
  },
};

export const deleteWebhook: Skill<DeleteWebhookInput, any> = {
  name: "delete_webhook",
  description: "Elimina un webhook personalizado existente.",
  inputSchema: deleteWebhookInputSchema,
  requiredScopes: ["webhooks.write"],
  requiredRole: "internal",
  confirmBeforeWrite: true,
  async execute(ctx, input, { ghl }) {
    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: `Voy a eliminar el webhook \`${input.webhookId}\` de la sub-cuenta \`${ctx.locationId}\`.\n\nEsta acción no se puede deshacer. ¿Procedo?`,
          payload: input,
        },
      };
    }

    try {
      const data = await ghl.request("DELETE", `/custom-webhooks/${input.webhookId}`);
      return { ok: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `Error al eliminar webhook: ${message}` };
    }
  },
};

export const skills = [listWebhooks, createWebhook, deleteWebhook];
