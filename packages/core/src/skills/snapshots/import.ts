import { z } from "zod";
import yaml from "js-yaml";
import { snapshotCatalogSchema, type SnapshotCatalog } from "./deploy.js";
import type { Skill } from "../types.js";

export const importExternalSnapshotInputSchema = z.object({
  url: z.string().url().describe("URL del archivo YAML/JSON del snapshot a importar."),
  nameOverride: z.string().optional().describe("Nombre opcional para el snapshot importado."),
});

export type ImportExternalSnapshotInput = z.infer<typeof importExternalSnapshotInputSchema>;

/**
 * Skill: import_external_snapshot — Descarga y valida un snapshot desde una URL.
 */
export const importExternalSnapshot: Skill<ImportExternalSnapshotInput, { snapshot: SnapshotCatalog }> = {
  name: "import_external_snapshot",
  description: "Importa un snapshot desde una URL externa (GitHub, Gist, etc.) y lo valida.",
  inputSchema: importExternalSnapshotInputSchema,
  requiredScopes: [],
  requiredRole: "internal",
  confirmBeforeWrite: false,

  async execute(_ctx, input) {
    const { url, nameOverride } = input;

    try {
      const response = await fetch(url);
      if (!response.ok) {
        return { ok: false, error: `Error al descargar snapshot: ${response.status} ${response.statusText}` };
      }

      const text = await response.text();
      let parsed: any;

      // Intentar parsear como JSON primero, luego YAML
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = yaml.load(text);
      }

      if (!parsed || typeof parsed !== "object") {
        return { ok: false, error: "El contenido descargado no es un JSON o YAML válido." };
      }

      // Validar contra el schema oficial
      const validated = snapshotCatalogSchema.safeParse(parsed);
      if (!validated.success) {
        const issues = validated.error.errors
          .map((e) => `${e.path.join(".") || "(root)"}: ${e.message}`)
          .join("; ");
        return { ok: false, error: `El snapshot importado no cumple con el esquema: ${issues}` };
      }

      const snapshot = validated.data;
      if (nameOverride) snapshot.name = nameOverride;

      return {
        ok: true,
        data: { snapshot },
      };
    } catch (err: any) {
      return { ok: false, error: `Error inesperado durante la importación: ${err.message}` };
    }
  },
};

export const skills = [importExternalSnapshot];
