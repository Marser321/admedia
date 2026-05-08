/**
 * Skills GHL: Social Media.
 */

import { z } from "zod";
import type { Skill } from "../types.js";

// ─── Schemas ───────────────────────────────────────────────────────

export const listSocialAccountsInputSchema = z.object({
  limit: z.number().int().min(1).max(100).optional().default(20),
});

export const createSocialPostInputSchema = z.object({
  accountId: z.string().min(1).describe("ID de la cuenta social conectada."),
  content: z.string().min(1).describe("Contenido de la publicación."),
  mediaUrls: z.array(z.string().url()).optional().describe("URLs de imágenes/videos."),
});

// ─── Tipos GHL ─────────────────────────────────────────────────────

interface GhlSocialAccount {
  id: string;
  accountType: string;
  name: string;
  status: string;
}

interface GhlSocialPost {
  id: string;
  accountId: string;
  content: string;
  status: string;
}

// ─── Skills ────────────────────────────────────────────────────────

export const listSocialAccounts: Skill<z.infer<typeof listSocialAccountsInputSchema>, { accounts: GhlSocialAccount[] }> = {
  name: "list_social_accounts",
  description: "Listar las cuentas de redes sociales conectadas (FB, IG, GMB, etc.).",
  inputSchema: listSocialAccountsInputSchema,
  requiredScopes: ["social_planner.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, input, { ghl }) {
    try {
      const result = await ghl.request<{ accounts: GhlSocialAccount[] }>(
        "GET",
        `/social-media/accounts`,
        null,
        { locationId: ctx.locationId, limit: input.limit }
      );
      return { ok: true, data: { accounts: result.accounts || [] } };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const createSocialPost: Skill<z.infer<typeof createSocialPostInputSchema>, { post: GhlSocialPost }> = {
  name: "create_social_post",
  description: "Crear una nueva publicación en redes sociales.",
  inputSchema: createSocialPostInputSchema,
  requiredScopes: ["social_planner.write"],
  requiredRole: "any",
  confirmBeforeWrite: true,

  async execute(ctx, input, { ghl }) {
    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: `Voy a publicar en la cuenta ${input.accountId}:\n\n"${input.content}"\n\n¿Procedo?`,
          payload: input,
        },
      };
    }

    try {
      const result = await ghl.request<{ post: GhlSocialPost }>(
        "POST",
        `/social-media/posts`,
        { ...input, locationId: ctx.locationId }
      );
      return { ok: true, data: result };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const skills = [listSocialAccounts, createSocialPost];
