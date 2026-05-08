import { z } from "zod";
import type { Skill } from "../types.js";

// ─────────────────────────────────────────────────────────────────────
// 1. Schemas zod
// ─────────────────────────────────────────────────────────────────────

export const getLocationDetailsInputSchema = z.object({});
export type GetLocationDetailsInput = z.infer<typeof getLocationDetailsInputSchema>;

// ─────────────────────────────────────────────────────────────────────
// 2. Skill
// ─────────────────────────────────────────────────────────────────────

export const getLocationDetails: Skill<GetLocationDetailsInput, any> = {
  name: "get_location_details",
  description: "Obtiene los detalles de configuración de la sub-cuenta actual.",
  inputSchema: getLocationDetailsInputSchema,
  requiredScopes: ["locations.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,
  async execute(ctx, _input, { ghl }) {
    try {
      const data = await ghl.request("GET", `/locations/${ctx.locationId}`);
      return { ok: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `Error al obtener detalles de la ubicación: ${message}` };
    }
  },
};

export const skills = [getLocationDetails];
