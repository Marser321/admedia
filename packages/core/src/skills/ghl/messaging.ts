/**
 * Skills GHL: Mensajería — Conversaciones y envíos (SMS/Email).
 */

import { z } from "zod";
import type { Skill } from "../types.js";

// ─── Schemas ───────────────────────────────────────────────────────

export const listConversationsInputSchema = z.object({
  contactId: z.string().optional().describe("Filtrar por ID de contacto."),
  limit: z.number().int().min(1).max(100).optional().default(20),
});

export const sendMessageInputSchema = z.object({
  contactId: z.string().min(1).describe("ID del contacto receptor."),
  type: z.enum(["Email", "SMS", "WhatsApp", "GMB", "IG", "FB"]).default("SMS"),
  message: z.string().min(1).describe("Contenido del mensaje."),
  subject: z.string().optional().describe("Asunto (solo aplicable a Email)."),
});

export const sendSplitMessageInputSchema = z.object({
  contactId: z.string().min(1),
  type: z.enum(["SMS", "WhatsApp", "IG", "FB"]).default("SMS"),
  text: z.string().min(1).describe("Texto largo que será separado por saltos de línea y enviado como múltiples mensajes secuenciales para parecer más humano."),
});

// ─── Tipos GHL ─────────────────────────────────────────────────────

interface GhlConversation {
  id: string;
  contactId: string;
  type: string;
  unreadCount: number;
  lastMessageDate: number;
}

interface GhlMessage {
  id: string;
  type: string;
  messageId: string;
}

// ─── Skills ────────────────────────────────────────────────────────

export const listConversations: Skill<z.infer<typeof listConversationsInputSchema>, { conversations: GhlConversation[] }> = {
  name: "list_conversations",
  description: "Listar conversaciones de la sub-cuenta (o de un contacto específico).",
  inputSchema: listConversationsInputSchema,
  requiredScopes: ["conversations.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, input, { ghl }) {
    try {
      const result = await ghl.request<{ conversations: GhlConversation[] }>(
        "GET",
        `/conversations/search`,
        null,
        { locationId: ctx.locationId, contactId: input.contactId, limit: input.limit }
      );
      return { ok: true, data: { conversations: result.conversations || [] } };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const sendMessage: Skill<z.infer<typeof sendMessageInputSchema>, GhlMessage> = {
  name: "send_message",
  description: "Enviar un mensaje (SMS, Email, etc.) a un contacto.",
  inputSchema: sendMessageInputSchema,
  requiredScopes: ["conversations.message.write"],
  requiredRole: "any",
  confirmBeforeWrite: true,

  async execute(ctx, input, { ghl }) {
    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: `Voy a enviar un ${input.type} al contacto ${input.contactId}: "${input.message}". ¿Procedo?`,
          payload: input,
        },
      };
    }

    try {
      const result = await ghl.request<GhlMessage>(
        "POST",
        `/conversations/messages`,
        { ...input }
      );
      return { ok: true, data: result };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const sendSplitMessage: Skill<z.infer<typeof sendSplitMessageInputSchema>, { success: boolean, count: number }> = {
  name: "send_message_split",
  description: "Enviar un mensaje largo dividido por saltos de línea como múltiples mensajes secuenciales. Ideal para SMS humanizado.",
  inputSchema: sendSplitMessageInputSchema,
  requiredScopes: ["conversations.message.write"],
  requiredRole: "any",
  confirmBeforeWrite: true,

  async execute(ctx, input, { ghl }) {
    const parts = input.text.split("\n").map((p) => p.trim()).filter((p) => p.length > 0);
    
    if (parts.length === 0) {
      return { ok: false, error: "El texto está vacío o solo contiene espacios." };
    }

    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: `Voy a enviar ${parts.length} mensajes separados por ${input.type} al contacto ${input.contactId}. \n\nFragmentos:\n${parts.map((p, i) => `${i + 1}. ${p}`).join("\n")}\n\n¿Procedo?`,
          payload: input,
        },
      };
    }

    try {
      for (const part of parts) {
        await ghl.request(
          "POST",
          `/conversations/messages`,
          { contactId: input.contactId, type: input.type, message: part }
        );
        // Pequeño delay artificial para que lleguen en orden a GHL
        await new Promise((resolve) => setTimeout(resolve, 800));
      }
      return { ok: true, data: { success: true, count: parts.length } };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const skills = [listConversations, sendMessage, sendSplitMessage];
