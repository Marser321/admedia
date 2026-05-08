import { z } from "zod";
import type { Skill } from "../types.js";
import fs from "node:fs";
import path from "node:path";

// ─────────────────────────────────────────────────────────────────────
// 1. Schemas zod
// ─────────────────────────────────────────────────────────────────────

export const readBusinessContextInputSchema = z.object({});
export type ReadBusinessContextInput = z.infer<typeof readBusinessContextInputSchema>;

// ─────────────────────────────────────────────────────────────────────
// 2. Skill
// ─────────────────────────────────────────────────────────────────────

export const readBusinessContext: Skill<ReadBusinessContextInput, { context: string }> = {
  name: "read_business_context",
  description: "Lee el contexto de negocio profundo de la sub-cuenta (KNOWLEDGE.md).",
  inputSchema: readBusinessContextInputSchema,
  requiredScopes: [], // Operación interna de archivos, no requiere scopes GHL
  requiredRole: "any",
  confirmBeforeWrite: false,
  async execute(_ctx, _input, { assetsDir }) {
    if (!assetsDir) {
      return { ok: false, error: "Directorio de assets no configurado." };
    }

    const kbPath = path.join(assetsDir, "KNOWLEDGE.md");
    try {
      if (!fs.existsSync(kbPath)) {
        return { ok: false, error: "Archivo KNOWLEDGE.md no encontrado." };
      }
      const data = fs.readFileSync(kbPath, "utf-8");
      return { ok: true, data: { context: data } };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `Error al leer contexto de negocio: ${message}` };
    }
  },
};

export const skills = [readBusinessContext];
