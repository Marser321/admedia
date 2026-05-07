/**
 * Carga y valida mcp_config.json.
 *
 * Decisión D-02: mcp_config.json es la fuente de verdad de capacidades GHL.
 * Cada skill declara requiredScopes que deben existir en este config.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";

const scopeSchema = z.object({
  description: z.string(),
  usedBy: z.array(z.string()),
});

const mcpConfigSchema = z.object({
  version: z.string(),
  description: z.string(),
  scopes: z.record(scopeSchema),
});

export type McpConfig = z.infer<typeof mcpConfigSchema>;

/**
 * Carga y valida mcp_config.json desde la ruta por defecto.
 * Lanza si el archivo no existe o no pasa validación zod.
 */
export function loadMcpConfig(configPath?: string): McpConfig {
  const filePath = configPath ?? resolve(__dirname, "mcp_config.json");
  const raw = readFileSync(filePath, "utf-8");
  const parsed = JSON.parse(raw);
  return mcpConfigSchema.parse(parsed);
}

/**
 * Valida que todos los scopes requeridos por una skill existan en mcp_config.
 * Retorna lista de scopes faltantes (vacía = todo ok).
 */
export function validateSkillScopes(
  config: McpConfig,
  skillName: string,
  requiredScopes: readonly string[],
): string[] {
  return requiredScopes.filter((scope) => !(scope in config.scopes));
}
