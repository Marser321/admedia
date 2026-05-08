import { GoogleGenerativeAI } from "@google/generative-ai";
import { logger } from "./logger";

export type TextProviderName = "gemini" | "groq" | "openrouter";

export interface TextGenerationProvider {
  name: TextProviderName;
  isConfigured(): boolean;
  generate(prompt: string): Promise<string>;
}

type GeneratorOptions = {
  provider?: TextProviderName;
  fallbackOrder?: TextProviderName[];
  geminiModel?: string;
  groqModel?: string;
  openRouterModel?: string;
  timeoutMs?: number;
  maxOutputTokens?: number;
  fetchImpl?: typeof fetch;
};

type OpenAiCompatibleResponse = {
  choices?: Array<{
    message?: { content?: string | null };
    text?: string | null;
  }>;
};

const DEFAULT_FALLBACK_ORDER: TextProviderName[] = ["gemini", "groq", "openrouter"];

function parseProviderName(value: string | undefined, fallback: TextProviderName): TextProviderName {
  if (value === "gemini" || value === "groq" || value === "openrouter") return value;
  return fallback;
}

function parseFallbackOrder(value: string | undefined, preferred: TextProviderName): TextProviderName[] {
  const configured = (value || "")
    .split(",")
    .map((item) => item.trim())
    .filter((item): item is TextProviderName =>
      item === "gemini" || item === "groq" || item === "openrouter",
    );
  const ordered = configured.length > 0 ? configured : [preferred, ...DEFAULT_FALLBACK_ORDER];
  return [...new Set(ordered)];
}

function splitCsv(value: string | undefined): string[] {
  return (value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timeout: ReturnType<typeof setTimeout>;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeout = setTimeout(() => reject(new Error(`${label} timeout after ${timeoutMs}ms`)), timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timeout));
}

function createGeminiProvider(options: Required<Pick<GeneratorOptions, "geminiModel" | "timeoutMs" | "maxOutputTokens">>): TextGenerationProvider {
  const keys = splitCsv(process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY);

  return {
    name: "gemini",
    isConfigured: () => keys.length > 0,
    async generate(prompt: string) {
      if (keys.length === 0) throw new Error("GEMINI_API_KEYS no esta configurado.");
      let lastError: unknown;
      for (const key of keys) {
        try {
          const genAI = new GoogleGenerativeAI(key);
          const model = genAI.getGenerativeModel({
            model: options.geminiModel,
            generationConfig: { maxOutputTokens: options.maxOutputTokens },
          });
          const result = await withTimeout(model.generateContent(prompt), options.timeoutMs, "Gemini");
          return result.response.text();
        } catch (error) {
          lastError = error;
          logger.warn({ err: error instanceof Error ? error.message : String(error) }, "[TextGeneration] Gemini failed");
        }
      }
      throw lastError instanceof Error ? lastError : new Error(String(lastError));
    },
  };
}

function createOpenAiCompatibleProvider(
  name: "groq" | "openrouter",
  options: Required<Pick<GeneratorOptions, "groqModel" | "openRouterModel" | "timeoutMs" | "maxOutputTokens" | "fetchImpl">>,
): TextGenerationProvider {
  const apiKey = name === "groq" ? process.env.GROQ_API_KEY : process.env.OPENROUTER_API_KEY;
  const model = name === "groq" ? options.groqModel : options.openRouterModel;
  const url = name === "groq"
    ? "https://api.groq.com/openai/v1/chat/completions"
    : "https://openrouter.ai/api/v1/chat/completions";

  return {
    name,
    isConfigured: () => Boolean(apiKey),
    async generate(prompt: string) {
      if (!apiKey) throw new Error(`${name.toUpperCase()}_API_KEY no esta configurado.`);

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), options.timeoutMs);
      try {
        const response = await options.fetchImpl(url, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            ...(name === "openrouter" ? { "HTTP-Referer": process.env.NEXTAUTH_URL || "http://localhost:3000" } : {}),
          },
          signal: controller.signal,
          body: JSON.stringify({
            model,
            messages: [{ role: "user", content: prompt }],
            max_tokens: options.maxOutputTokens,
          }),
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          const detail = typeof data?.error?.message === "string" ? data.error.message : response.statusText;
          throw new Error(`${name} ${response.status}: ${detail}`);
        }

        const content = (data as OpenAiCompatibleResponse).choices?.[0]?.message?.content
          || (data as OpenAiCompatibleResponse).choices?.[0]?.text;
        if (!content) throw new Error(`${name} no devolvio contenido.`);
        return content;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          throw new Error(`${name} timeout after ${options.timeoutMs}ms`);
        }
        throw error;
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}

export function createTextGenerationProviders(options: GeneratorOptions = {}): TextGenerationProvider[] {
  const timeoutMs = options.timeoutMs ?? Number(process.env.AI_REQUEST_TIMEOUT_MS || 30000);
  const maxOutputTokens = options.maxOutputTokens ?? Number(process.env.AI_MAX_OUTPUT_TOKENS || 1200);
  const normalizedOptions = {
    geminiModel: options.geminiModel ?? process.env.GEMINI_MODEL ?? "gemini-1.5-flash",
    groqModel: options.groqModel ?? process.env.GROQ_MODEL ?? "qwen/qwen3-32b",
    openRouterModel: options.openRouterModel ?? process.env.OPENROUTER_MODEL ?? "openai/gpt-oss-120b:free",
    timeoutMs,
    maxOutputTokens,
    fetchImpl: options.fetchImpl ?? fetch,
  };

  return [
    createGeminiProvider(normalizedOptions),
    createOpenAiCompatibleProvider("groq", normalizedOptions),
    createOpenAiCompatibleProvider("openrouter", normalizedOptions),
  ];
}

export function makeTextGenerator(options: GeneratorOptions = {}): (prompt: string) => Promise<string> {
  const preferred = options.provider ?? parseProviderName(process.env.AI_TEXT_PROVIDER, "gemini");
  const fallbackOrder = options.fallbackOrder ?? parseFallbackOrder(process.env.AI_FALLBACK_ORDER, preferred);
  const providers = createTextGenerationProviders(options);
  const providerByName = new Map(providers.map((provider) => [provider.name, provider]));

  return async (prompt: string) => {
    const attempted: string[] = [];
    const errors: string[] = [];

    for (const providerName of fallbackOrder) {
      const provider = providerByName.get(providerName);
      if (!provider || !provider.isConfigured()) continue;
      attempted.push(providerName);
      try {
        return await provider.generate(prompt);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        errors.push(`${providerName}: ${message}`);
        logger.warn({ provider: providerName, err: message }, "[TextGeneration] Provider failed, trying fallback");
      }
    }

    if (attempted.length === 0) {
      throw new Error("No hay proveedor IA de texto configurado. Configura GEMINI_API_KEYS, GROQ_API_KEY u OPENROUTER_API_KEY.");
    }
    throw new Error(`Todos los proveedores IA fallaron: ${errors.join(" | ")}`);
  };
}
