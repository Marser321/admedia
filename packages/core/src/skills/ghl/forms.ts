/**
 * Skills GHL: Forms — lectura de formularios.
 *
 * La API GHL no expone creación programática de forms.
 * Gap documentado en docs/ghl_api_gaps.md.
 *
 * Migración 1:1 desde tools.ts: getForms.
 */

import { z } from "zod";
import type { Skill } from "../types.js";

export const listFormsInputSchema = z.object({}).describe(
  "Sin parámetros. Lista todos los formularios de captación.",
);

export const listForms: Skill = {
  name: "list_forms",
  description: "Listar todos los formularios de captación de leads en GHL.",
  inputSchema: listFormsInputSchema,
  requiredScopes: ["forms.readonly"],
  requiredRole: "any",
  confirmBeforeWrite: false,

  async execute(ctx, _input, { ghl }) {
    try {
      const data = await ghl.request("GET", `/forms`, null, {
        locationId: ctx.locationId,
      });
      return { ok: true, data };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `No se pudieron listar los formularios: ${message}` };
    }
  },
};

export const skills = [listForms];
