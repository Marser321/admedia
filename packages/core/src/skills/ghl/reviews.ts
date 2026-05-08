/**
 * Skills GHL: Reputación y Reviews.
 */

import { z } from "zod";
import type { Skill } from "../types.js";

// ─── Schemas ───────────────────────────────────────────────────────

export const listReviewsInputSchema = z.object({
  limit: z.number().int().min(1).max(100).optional().default(20),
});

export const sendReviewRequestInputSchema = z.object({
  contactId: z.string().min(1).describe("ID del contacto al que se enviará la solicitud."),
});

// ─── Tipos GHL ─────────────────────────────────────────────────────

interface GhlReview {
  id: string;
  reviewerName: string;
  starRating: number;
  comment: string;
  reviewDate: string;
}

// ─── Skills ────────────────────────────────────────────────────────

export const listReviews: Skill<z.infer<typeof listReviewsInputSchema>, { reviews: GhlReview[] }> = {
  name: "list_reviews",
  description: "Listar las reseñas (reviews) recientes recibidas por la sub-cuenta.",
  inputSchema: listReviewsInputSchema,
  requiredScopes: ["reviews.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, input, { ghl }) {
    try {
      const result = await ghl.request<{ reviews: GhlReview[] }>(
        "GET",
        `/reviews/search`,
        null,
        { locationId: ctx.locationId, limit: input.limit }
      );
      return { ok: true, data: { reviews: result.reviews || [] } };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const sendReviewRequest: Skill<z.infer<typeof sendReviewRequestInputSchema>, { success: boolean }> = {
  name: "send_review_request",
  description: "Enviar una solicitud de reseña (review request) a un contacto.",
  inputSchema: sendReviewRequestInputSchema,
  requiredScopes: ["reviews.write"],
  requiredRole: "any",
  confirmBeforeWrite: true,

  async execute(ctx, input, { ghl }) {
    if (this.confirmBeforeWrite && !ctx.confirmed) {
      return {
        ok: false,
        pendingConfirmation: {
          summary: `Voy a enviar una solicitud de reseña al contacto ${input.contactId}. ¿Procedo?`,
          payload: input,
        },
      };
    }

    try {
      await ghl.request(
        "POST",
        `/reviews/request`,
        { locationId: ctx.locationId, contactId: input.contactId }
      );
      return { ok: true, data: { success: true } };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const skills = [listReviews, sendReviewRequest];
