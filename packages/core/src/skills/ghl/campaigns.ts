/**
 * Skills GHL: Campañas, Enlaces y Media.
 */

import { z } from "zod";
import type { Skill } from "../types.js";

// ─── Schemas ───────────────────────────────────────────────────────

export const listCampaignsInputSchema = z.object({
  status: z.enum(["published", "draft", "archived"]).optional(),
  limit: z.number().int().min(1).max(100).optional().default(20),
});

export const listLinksInputSchema = z.object({
  limit: z.number().int().min(1).max(100).optional().default(20),
});

export const listMediaLibraryInputSchema = z.object({
  limit: z.number().int().min(1).max(100).optional().default(20),
});

// ─── Tipos GHL ─────────────────────────────────────────────────────

interface GhlCampaign {
  id: string;
  name: string;
  status: string;
}

interface GhlLink {
  id: string;
  name: string;
  url: string;
}

interface GhlMediaFile {
  id: string;
  name: string;
  url: string;
  type: string;
}

// ─── Skills ────────────────────────────────────────────────────────

export const listCampaigns: Skill<z.infer<typeof listCampaignsInputSchema>, { campaigns: GhlCampaign[] }> = {
  name: "list_campaigns",
  aliases: ["get_campaigns"],
  description: "Listar las campañas de marketing de la sub-cuenta.",
  inputSchema: listCampaignsInputSchema,
  requiredScopes: ["campaigns.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, input, { ghl }) {
    try {
      const result = await ghl.request<{ campaigns: GhlCampaign[] }>(
        "GET",
        `/campaigns/`,
        null,
        { locationId: ctx.locationId, status: input.status }
      );
      return { ok: true, data: { campaigns: result.campaigns || [] } };
    } catch (err: any) {
      return { ok: false, error: err.message };
    }
  },
};

export const listLinks: Skill<z.infer<typeof listLinksInputSchema>, { links: GhlLink[] }> = {
  name: "list_links",
  aliases: ["get_links"],
  description: "Listar los enlaces (trigger links) configurados en GHL.",
  inputSchema: listLinksInputSchema,
  requiredScopes: ["links.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, input, { ghl }) {
    try {
      const result = await ghl.request<{ links: GhlLink[] }>(
        "GET",
        `/links/`,
        null,
        { locationId: ctx.locationId }
      );
      return { ok: true, data: { links: result.links || [] } };
    } catch (err: any) {
      return { ok: false, error: err.message };
    }
  },
};

export const skills = [listCampaigns, listLinks];
