import "dotenv/config";
import { z } from "zod";
import path from "node:path";

const csvList = z
  .string()
  .default("")
  .transform((s) => s.split(",").map((k) => k.trim()).filter(Boolean));

const envSchema = z.object({
  // Telegram (opcional — no requerido para la web app)
  TELEGRAM_BOT_TOKEN: z.string().optional(),
  ADMIN_CHAT_ID: z.string().optional(),

  GEMINI_API_KEYS: csvList,
  GEMINI_API_KEY: z.string().optional(),

  GHL_API_KEY: z.string().min(1, "GHL_API_KEY requerido"),
  GHL_LOCATION_ID: z.string().min(1, "GHL_LOCATION_ID requerido"),
  GHL_BASE_URL: z.string().url().default("https://services.leadconnectorhq.com"),
  GHL_API_VERSION: z.string().default("2021-07-28"),

  WEBHOOK_PORT: z.coerce.number().int().positive().default(3000),

  AGENT_ASSETS_DIR: z.string().optional(),

  // Web app (opcionales — solo cuando corre apps/web)
  DATABASE_URL: z.string().optional(),
  NEXTAUTH_SECRET: z.string().optional(),
  NEXTAUTH_URL: z.string().url().optional(),
  GHL_CLIENT_ID: z.string().optional(),
  GHL_CLIENT_SECRET: z.string().optional(),
});

export type AppConfig = {
  /** Undefined when running as web app without Telegram. */
  telegramBotToken: string | undefined;
  adminChatId: string | null;
  geminiApiKeys: string[];
  ghl: {
    apiKey: string;
    locationId: string;
    baseUrl: string;
    apiVersion: string;
  };
  webhookPort: number;
  assetsDir: string;
  /** Web-specific config (populated when DATABASE_URL is set). */
  web?: {
    databaseUrl: string;
    nextAuthSecret: string;
    nextAuthUrl?: string;
    ghlClientId?: string;
    ghlClientSecret?: string;
  };
};

let cached: AppConfig | null = null;

export function loadConfig(): AppConfig {
  if (cached) return cached;

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const errors = parsed.error.errors.map((e) => `  - ${e.path.join(".")}: ${e.message}`).join("\n");
    throw new Error(`Configuración inválida:\n${errors}`);
  }

  const env = parsed.data;
  const fallbackKey = env.GEMINI_API_KEY ? [env.GEMINI_API_KEY] : [];
  const geminiApiKeys = env.GEMINI_API_KEYS.length > 0 ? env.GEMINI_API_KEYS : fallbackKey;

  const defaultAssetsDir = path.resolve(process.cwd(), "assets/agent");
  const assetsDir = env.AGENT_ASSETS_DIR
    ? path.resolve(env.AGENT_ASSETS_DIR)
    : defaultAssetsDir;

  cached = {
    telegramBotToken: env.TELEGRAM_BOT_TOKEN,
    adminChatId: env.ADMIN_CHAT_ID ?? null,
    geminiApiKeys,
    ghl: {
      apiKey: env.GHL_API_KEY,
      locationId: env.GHL_LOCATION_ID,
      baseUrl: env.GHL_BASE_URL,
      apiVersion: env.GHL_API_VERSION,
    },
    webhookPort: env.WEBHOOK_PORT,
    assetsDir,
    ...(env.DATABASE_URL && env.NEXTAUTH_SECRET
      ? {
          web: {
            databaseUrl: env.DATABASE_URL,
            nextAuthSecret: env.NEXTAUTH_SECRET,
            nextAuthUrl: env.NEXTAUTH_URL,
            ghlClientId: env.GHL_CLIENT_ID,
            ghlClientSecret: env.GHL_CLIENT_SECRET,
          },
        }
      : {}),
  };

  return cached;
}

export function resetConfigCache(): void {
  cached = null;
}

