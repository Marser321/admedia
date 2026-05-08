/**
 * Skills GHL: Funnels y Páginas.
 */

import { z } from "zod";
import type { Skill } from "../types.js";

// ─── Schemas ───────────────────────────────────────────────────────

export const listFunnelsInputSchema = z.object({
  limit: z.number().int().min(1).max(100).optional().default(20),
});

export const listFunnelPagesInputSchema = z.object({
  funnelId: z.string().min(1).describe("ID del funnel."),
});

export const getLinksInputSchema = z.object({});

// ─── Tipos GHL ─────────────────────────────────────────────────────

interface GhlFunnel {
  id: string;
  name: string;
  domain: string;
  updatedAt: string;
}

interface GhlFunnelPage {
  id: string;
  name: string;
  url: string;
  updatedAt: string;
}

// ─── Skills ────────────────────────────────────────────────────────

export const listFunnels: Skill<z.infer<typeof listFunnelsInputSchema>, { funnels: GhlFunnel[] }> = {
  name: "list_funnels",
  description: "Listar los embudos (funnels) de la sub-cuenta.",
  inputSchema: listFunnelsInputSchema,
  requiredScopes: ["funnels.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, input, { ghl }) {
    try {
      const result = await ghl.request<{ funnels: GhlFunnel[] }>(
        "GET",
        `/funnels/`,
        null,
        { locationId: ctx.locationId, limit: input.limit }
      );
      return { ok: true, data: { funnels: result.funnels || [] } };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const listFunnelPages: Skill<z.infer<typeof listFunnelPagesInputSchema>, { pages: GhlFunnelPage[] }> = {
  name: "list_funnel_pages",
  description: "Listar las páginas (steps) dentro de un funnel específico.",
  inputSchema: listFunnelPagesInputSchema,
  requiredScopes: ["funnels.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, input, { ghl }) {
    try {
      const result = await ghl.request<{ pages: GhlFunnelPage[] }>(
        "GET",
        `/funnels/${input.funnelId}/pages`,
        null,
        { locationId: ctx.locationId }
      );
      return { ok: true, data: { pages: result.pages || [] } };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const getLinks: Skill<z.infer<typeof getLinksInputSchema>, any> = {
  name: "get_links",
  description: "Obtiene los tracking links personalizados de la sub-cuenta.",
  inputSchema: getLinksInputSchema,
  requiredScopes: ["links.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, _input, { ghl }) {
    try {
      const data = await ghl.request("GET", "/links/", null, {
        locationId: ctx.locationId,
      });
      return { ok: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  },
};

export const getFunnelPages: Skill<z.infer<typeof listFunnelPagesInputSchema>, { pages: GhlFunnelPage[] }> = {
  ...listFunnelPages,
  name: "get_funnel_pages",
  description: "[Legacy Name] Listar las páginas dentro de un funnel.",
};

export const skills = [listFunnels, listFunnelPages, getFunnelPages, getLinks];
