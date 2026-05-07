/**
 * Core Bridge — conecta la web app con @inteligencia/core.
 *
 * Factory que crea un AgentRuntime por request, usando:
 * - Gemini API keys del entorno
 * - System prompt de SOUL.md
 * - SkillsRegistry con skills formales + legacy bridge
 * - GhlClient con el locationId de la sesión
 * - LessonStore FTS5 opcional para RAG
 *
 * Diseño: el registry y el system prompt se inicializan una vez (singleton).
 * El GhlClient y el SessionContext se crean por request (multi-tenant).
 *
 * Si faltan credenciales GHL, el runtime funciona en modo conversacional
 * (sin tools GHL, solo Gemini).
 */

import path from "node:path";

import {
  createAgentRuntime,
  type AgentRuntime,
  type ChatMessage,
  loadAgentPersona,
  createGhlClient,
  type GhlClient,
  SkillsRegistry,
  createSkillsRegistry,
  type SessionContext,
  type SkillDeps,
  type LessonStore,
  allFormalSkills,
  createFtsLessonStore,
  createPgVectorLessonStore,
  createGeminiEmbeddingProvider,
  createAgentRegistry,
} from "@inteligencia/core";
import { sqlite } from "./db";
import { logger } from "./logger";

// ─── Tipos ────────────────────────────────────────────────────

export interface WebSessionInfo {
  userId: string;
  role: "internal" | "client";
  locationId: string;
  ghlApiKey?: string | null;
  scopes?: string[];
}

interface CoreBridgeConfig {
  geminiApiKeys: string[];
  ghlApiKey: string | null;
  ghlBaseUrl: string;
  ghlApiVersion: string;
  defaultLocationId: string;
  assetsDir: string;
}

// ─── Singleton state (inicializado una vez por proceso) ───────

let cachedConfig: CoreBridgeConfig | null = null;
let cachedSystemPrompt: string | null = null;
let cachedRegistry: SkillsRegistry | null = null;
let cachedLessonStore: LessonStore | null = null;

/**
 * Invalida toda la caché del core bridge.
 * Útil cuando se cambian credenciales en runtime.
 */
export function resetCoreBridgeCache(): void {
  cachedConfig = null;
  cachedSystemPrompt = null;
  cachedRegistry = null;
  // Nota: el lessonStore mantiene un pool Postgres si está en modo pgvector.
  // Llamar `cachedLessonStore.close()` (cuando exista el método) antes de descartar
  // requeriría un type narrow — por ahora dejamos GC para FTS y aceptamos un pool
  // huérfano en hot-reload de pgvector. En producción el reset es raro.
  cachedLessonStore = null;
  logger.info("Core bridge cache invalidated");
}

function getConfig(): CoreBridgeConfig {
  if (cachedConfig) return cachedConfig;

  const geminiKeysRaw = process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY || "";
  const geminiApiKeys = geminiKeysRaw
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);

  const ghlApiKey = process.env.GHL_API_KEY || null;
  const ghlBaseUrl = process.env.GHL_BASE_URL || "https://services.leadconnectorhq.com";
  const ghlApiVersion = process.env.GHL_API_VERSION || "2021-07-28";
  const defaultLocationId = process.env.GHL_LOCATION_ID || "";

  // Assets dir: resolve from monorepo root (two levels up from apps/web)
  const assetsDir =
    process.env.AGENT_ASSETS_DIR ||
    path.resolve(process.cwd(), "../../assets/agent");

  cachedConfig = {
    geminiApiKeys,
    ghlApiKey,
    ghlBaseUrl,
    ghlApiVersion,
    defaultLocationId,
    assetsDir,
  };

  return cachedConfig;
}

function getSystemPrompt(): string {
  const { cacheGet, cacheSet } = require("./cache");
  const cached = cacheGet("persona:prompt");
  if (cached) return cached;

  if (cachedSystemPrompt) return cachedSystemPrompt;
  const config = getConfig();
  cachedSystemPrompt = loadAgentPersona(config.assetsDir);
  
  cacheSet("persona:prompt", cachedSystemPrompt, 300000); // 5 min
  return cachedSystemPrompt;
}

function getRegistry(): SkillsRegistry {
  if (cachedRegistry) return cachedRegistry;

  const config = getConfig();
  const registry = createSkillsRegistry();

  // 1. Register formal skills first
  for (const skill of allFormalSkills) {
    try {
      registry.register(skill);
    } catch {
      // Skip duplicates silently (some skills may have overlapping names)
    }
  }

  logger.info({ skillCount: registry.list().length }, "Core bridge registry loaded");

  cachedRegistry = registry;
  return cachedRegistry;
}

function getLessonStore(): LessonStore {
  if (cachedLessonStore) return cachedLessonStore;

  const config = getConfig();
  // Priorizar pgvector si POSTGRES_URL está presente, de lo contrario fts
  const driver = process.env.LESSON_STORE || (process.env.POSTGRES_URL ? "pgvector" : "fts");

  if (driver === "pgvector" && process.env.POSTGRES_URL) {
    const firstKey = config.geminiApiKeys[0];
    if (!firstKey) {
      // Sin Gemini no hay embeddings — caemos a FTS5 con warn si hay sqlite
      logger.warn("LESSON_STORE=pgvector without GEMINI_API_KEYS; falling back to FTS5 if available");
      if (sqlite) {
        cachedLessonStore = createFtsLessonStore(sqlite);
        return cachedLessonStore;
      }
      throw new Error("No GEMINI_API_KEYS provided for pgvector embeddings and SQLite not available for fallback.");
    }
    const embeddingProvider = createGeminiEmbeddingProvider(firstKey);
    cachedLessonStore = createPgVectorLessonStore({
      connectionString: process.env.POSTGRES_URL,
      embeddingProvider,
    });
    logger.info({ driver: "pgvector" }, "Core bridge lesson store initialized");
  } else {
    if (!sqlite) {
      // Si estamos en modo Postgres y no hay sqlite, debemos forzar pgvector o fallar
      if (process.env.POSTGRES_URL) {
        logger.info("SQLite not available, trying pgvector fallback with POSTGRES_URL");
        const firstKey = config.geminiApiKeys[0];
        if (firstKey) {
          const embeddingProvider = createGeminiEmbeddingProvider(firstKey);
          cachedLessonStore = createPgVectorLessonStore({
            connectionString: process.env.POSTGRES_URL,
            embeddingProvider,
          });
          return cachedLessonStore;
        }
      }
      throw new Error("SQLite not available for FTS lesson store and pgvector fallback failed.");
    }
    cachedLessonStore = createFtsLessonStore(sqlite);
    logger.info({ driver: "fts5" }, "Core bridge lesson store initialized");
  }

  return cachedLessonStore;
}

// ─── Factory: runtime por request ─────────────────────────────

/**
 * Crea un GhlClient para la sesión actual.
 * Si no hay GHL_API_KEY, devuelve null (modo conversacional).
 */
function createGhlClientForSession(
  session: WebSessionInfo,
): GhlClient | null {
  const config = getConfig();
  const locationId =
    session.locationId || config.defaultLocationId;

  const apiKey = session.ghlApiKey || config.ghlApiKey;

  if (!locationId || !apiKey) return null;

  return createGhlClient({
    apiKey,
    baseUrl: config.ghlBaseUrl,
    apiVersion: config.ghlApiVersion,
    locationId,
  });
}

/**
 * Crea un AgentRuntime configurado para una sesión web específica.
 *
 * @returns El runtime, o null si no hay Gemini API keys configuradas.
 */
export function createWebRuntime(
  session: WebSessionInfo,
  agentId?: string,
  onToolCall?: (name: string, args: unknown, result: unknown) => Promise<void>
): AgentRuntime | null {
  const config = getConfig();

  if (config.geminiApiKeys.length === 0) {
    logger.warn("Core runtime unavailable: missing GEMINI_API_KEYS");
    return null;
  }

  const ghl = createGhlClientForSession(session);

  const sessionContext: SessionContext = {
    userId: session.userId,
    role: session.role === "internal" ? "internal" : "client",
    locationId: session.locationId || config.defaultLocationId || "no-location",
    scopes: session.scopes,
  };

  // If no GHL client, create a dummy that throws clear errors
  const ghlDep: GhlClient = ghl ?? {
    locationId: sessionContext.locationId,
    async request() {
      throw new Error(
        "GHL API no configurada. Agrega GHL_API_KEY en las variables de entorno.",
      );
    },
  };

  const deps: SkillDeps = { ghl: ghlDep, assetsDir: config.assetsDir };
  const agentProfile = agentId ? createAgentRegistry().getAgent(agentId) : undefined;

  return createAgentRuntime({
    apiKeys: config.geminiApiKeys,
    systemPrompt: getSystemPrompt(),
    skillsRegistry: getRegistry(),
    skillDeps: deps,
    sessionContext,
    agentProfile,
    lessonStore: getLessonStore(),
    modelName: "gemini-2.5-flash",
    maxIterations: 15,
    onToolCall,
  });
}

/**
 * Verifica si el core engine está disponible (tiene al menos Gemini keys).
 */
export function isCoreAvailable(): boolean {
  return getConfig().geminiApiKeys.length > 0;
}

/**
 * Verifica si GHL está configurado.
 */
export function isGhlConfigured(): boolean {
  const config = getConfig();
  return !!config.ghlApiKey && !!config.defaultLocationId;
}

// Re-export ChatMessage type for the API route
export type { ChatMessage };
