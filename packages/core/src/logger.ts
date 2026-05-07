import pino from "pino";

const isDev = process.env.NODE_ENV !== "production";

export const logger = pino({
  level: process.env.LOG_LEVEL || (isDev ? "debug" : "info"),
  transport: isDev
    ? {
        target: "pino-pretty",
        options: {
          colorize: true,
          ignore: "pid,hostname",
          translateTime: "HH:MM:ss Z",
        },
      }
    : undefined,
  base: {
    env: process.env.NODE_ENV,
    pkg: "@inteligencia/core",
  },
  redact: [
    "*.apiKey", 
    "*.password", 
    "*.token", 
    "*.access_token", 
    "*.refresh_token"
  ],
});

/**
 * Crea un logger hijo con contexto adicional (ej: locationId).
 */
export function createChildLogger(bindings: Record<string, any>) {
  return logger.child(bindings);
}
