import fs from "node:fs";
import path from "node:path";
import { logger } from "../logger.js";

/**
 * Carga el system prompt del agente desde SOUL.md.
 * Si no existe, devuelve un fallback mínimo.
 */
export function loadAgentPersona(assetsDir: string): string {
  const soulPath = path.join(assetsDir, "SOUL.md");
  try {
    return fs.readFileSync(soulPath, "utf-8");
  } catch {
    logger.warn({ soulPath }, "SOUL.md no encontrado, usando fallback");
    return "Eres Gravity.";
  }
}
