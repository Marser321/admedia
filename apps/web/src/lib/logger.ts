import pino from "pino";

const isDev = process.env.NODE_ENV !== "production";

/**
 * Logger estructurado para la Web App (Phase 25).
 * Usa Pino para logs JSON en producción y pino-pretty en desarrollo.
 */
export const logger = pino({
  level: process.env.LOG_LEVEL || (isDev ? "debug" : "info"),
  ...(isDev && {
    transport: {
      target: "pino-pretty",
      options: { 
        colorize: true, 
        translateTime: "HH:MM:ss Z",
        ignore: "pid,hostname"
      },
    },
  }),
  base: {
    env: process.env.NODE_ENV,
    ver: "0.1.0-perf",
  },
  // Redacción de datos sensibles (Security Hardening compliance)
  redact: [
    "req.headers.authorization", 
    "*.apiKey", 
    "*.password", 
    "*.token", 
    "*.access_token", 
    "*.refresh_token",
    "ghlAccessToken",
    "ghlRefreshToken"
  ],
});

/**
 * Crea un logger hijo con contexto de request para trazabilidad.
 */
export function requestLogger(meta: { reqId?: string; userId?: string; locationId?: string }) {
  return logger.child(meta);
}
