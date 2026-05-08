import { z } from "zod";
import type { Skill } from "../types.js";

// ─────────────────────────────────────────────────────────────────────
// 1. Schemas zod
// ─────────────────────────────────────────────────────────────────────

export const getMediaLibraryInputSchema = z.object({});
export type GetMediaLibraryInput = z.infer<typeof getMediaLibraryInputSchema>;

// ─────────────────────────────────────────────────────────────────────
// 2. Skill
// ─────────────────────────────────────────────────────────────────────

export const getMediaLibrary: Skill<GetMediaLibraryInput, any> = {
  name: "get_media_library",
  description: "Consulta la librería multimedia de la sub-cuenta.",
  inputSchema: getMediaLibraryInputSchema,
  requiredScopes: ["medialibrary.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,
  async execute(ctx, _input, { ghl }) {
    try {
      const data = await ghl.request("GET", "/medias/files", null, {
        altType: "location",
        altId: ctx.locationId,
      });
      return { ok: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `Error al obtener librería multimedia: ${message}` };
    }
  },
};

export const skills = [getMediaLibrary];
