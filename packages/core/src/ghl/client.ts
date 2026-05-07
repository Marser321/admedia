import type { AppConfig } from "../config.js";
import { logger } from "../logger.js";

export type GhlRequestParams = Record<string, string | number | boolean | null | undefined>;

export interface GhlClient {
  request<T = unknown>(
    method: string,
    endpoint: string,
    body?: unknown,
    params?: GhlRequestParams,
  ): Promise<T>;
  readonly locationId: string;
}

/**
 * Configuración de retry para el cliente GHL.
 * Backoff exponencial con jitter para evitar thundering herd.
 */
const RETRY_CONFIG = {
  maxAttempts: 3,
  baseDelayMs: 500,
  retryableStatuses: new Set([429, 500, 502, 503, 504]),
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createGhlClient(config: AppConfig["ghl"] & { locationId: string }): GhlClient {
  async function request<T = unknown>(
    method: string,
    endpoint: string,
    body: unknown = null,
    params: GhlRequestParams = {},
  ): Promise<T> {
    const url = new URL(`${config.baseUrl}${endpoint}`);
    for (const [key, value] of Object.entries(params)) {
      if (value !== null && value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }

    const options: RequestInit = {
      method,
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        Version: config.apiVersion,
        "Content-Type": "application/json",
      },
    };
    if (body !== null && body !== undefined) {
      options.body = JSON.stringify(body);
    }

    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= RETRY_CONFIG.maxAttempts; attempt++) {
      try {
        logger.info({ method, endpoint, attempt }, "🔗 GHL Request");
        const res = await fetch(url.toString(), options);

        if (res.status === 204) return { success: true } as T;

        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          const error = new GhlApiError(
            `GHL ${res.status}: ${JSON.stringify(data)}`,
            res.status,
            data,
          );

          // Retry on transient errors
          if (RETRY_CONFIG.retryableStatuses.has(res.status) && attempt < RETRY_CONFIG.maxAttempts) {
            const delay = RETRY_CONFIG.baseDelayMs * Math.pow(2, attempt - 1) + Math.random() * 200;
            logger.warn({ status: res.status, delay: Math.round(delay) }, "⏳ GHL error, retrying...");
            await sleep(delay);
            lastError = error;
            continue;
          }

          throw error;
        }

        return data as T;
      } catch (err: unknown) {
        if (err instanceof GhlApiError) {
          throw err; // Already handled above
        }

        // Network errors — retry
        const error = err instanceof Error ? err : new Error(String(err));
        lastError = error;

        if (attempt < RETRY_CONFIG.maxAttempts) {
          const delay = RETRY_CONFIG.baseDelayMs * Math.pow(2, attempt - 1);
          logger.warn({ err: error.message, delay }, "⏳ GHL network error, retrying...");
          await sleep(delay);
          continue;
        }

        throw new GhlApiError(`GHL network error: ${error.message}`, 0, null);
      }
    }

    throw lastError || new Error("GHL request failed after retries");
  }

  return {
    request,
    locationId: config.locationId,
  };
}

/**
 * Error específico de la API de GHL.
 * Incluye status code y body para debugging.
 */
export class GhlApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly responseBody: unknown,
  ) {
    super(message);
    this.name = "GhlApiError";
  }
}
