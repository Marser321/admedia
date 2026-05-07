/**
 * Skills GHL: Productos y Suscripciones (Pagos).
 */

import { z } from "zod";
import type { Skill } from "../types.js";

// ─── Schemas ───────────────────────────────────────────────────────

export const listProductsInputSchema = z.object({
  limit: z.number().int().min(1).max(100).optional().default(20),
});

export const listSubscriptionsInputSchema = z.object({
  contactId: z.string().optional().describe("Filtrar por ID del contacto."),
  limit: z.number().int().min(1).max(100).optional().default(20),
});

// ─── Tipos GHL ─────────────────────────────────────────────────────

interface GhlProduct {
  id: string;
  name: string;
  description: string;
  statementDescriptor: string;
  prices: any[];
}

interface GhlSubscription {
  id: string;
  contactId: string;
  status: string;
  currentPeriodEnd: string;
  amount: number;
  currency: string;
}

// ─── Skills ────────────────────────────────────────────────────────

export const listProducts: Skill<z.infer<typeof listProductsInputSchema>, { products: GhlProduct[] }> = {
  name: "list_products",
  aliases: ["get_agency_products"],
  description: "Listar los productos disponibles en la sub-cuenta.",
  inputSchema: listProductsInputSchema,
  requiredScopes: ["products.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, input, { ghl }) {
    try {
      const result = await ghl.request<{ products: GhlProduct[] }>(
        "GET",
        `/products/`,
        null,
        { locationId: ctx.locationId, limit: input.limit }
      );
      return { ok: true, data: { products: result.products || [] } };
    } catch (err: any) {
      return { ok: false, error: err.message };
    }
  },
};

export const listSubscriptions: Skill<z.infer<typeof listSubscriptionsInputSchema>, { subscriptions: GhlSubscription[] }> = {
  name: "list_subscriptions",
  aliases: ["get_subscriptions"],
  description: "Listar las suscripciones activas/inactivas (pagos recurrentes).",
  inputSchema: listSubscriptionsInputSchema,
  requiredScopes: ["payments.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, input, { ghl }) {
    try {
      const result = await ghl.request<{ subscriptions: GhlSubscription[] }>(
        "GET",
        `/payments/subscriptions`,
        null,
        { altId: ctx.locationId, altType: "location", contactId: input.contactId, limit: input.limit }
      );
      return { ok: true, data: { subscriptions: result.subscriptions || [] } };
    } catch (err: any) {
      return { ok: false, error: err.message };
    }
  },
};

export const skills = [listProducts, listSubscriptions];
