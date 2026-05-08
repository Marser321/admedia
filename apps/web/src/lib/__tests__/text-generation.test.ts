import { afterEach, describe, expect, it, vi } from "vitest";
import { createTextGenerationProviders, makeTextGenerator } from "../text-generation";

describe("text generation providers", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("creates configured providers from env", () => {
    process.env.GROQ_API_KEY = "groq-key";
    delete process.env.OPENROUTER_API_KEY;
    delete process.env.GEMINI_API_KEYS;
    delete process.env.GEMINI_API_KEY;

    const providers = createTextGenerationProviders();
    expect(providers.find((p) => p.name === "groq")?.isConfigured()).toBe(true);
    expect(providers.find((p) => p.name === "openrouter")?.isConfigured()).toBe(false);
    expect(providers.find((p) => p.name === "gemini")?.isConfigured()).toBe(false);
  });

  it("parses OpenAI-compatible responses", async () => {
    process.env.GROQ_API_KEY = "groq-key";
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: "ok from groq" } }] }),
    });

    const generator = makeTextGenerator({
      provider: "groq",
      fallbackOrder: ["groq"],
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await expect(generator("hello")).resolves.toBe("ok from groq");
    expect(fetchImpl).toHaveBeenCalledWith(
      "https://api.groq.com/openai/v1/chat/completions",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("falls back when the first provider fails", async () => {
    process.env.GROQ_API_KEY = "groq-key";
    process.env.OPENROUTER_API_KEY = "openrouter-key";
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        statusText: "rate limited",
        json: async () => ({ error: { message: "rate limited" } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ choices: [{ message: { content: "ok from openrouter" } }] }),
      });

    const generator = makeTextGenerator({
      provider: "groq",
      fallbackOrder: ["groq", "openrouter"],
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await expect(generator("hello")).resolves.toBe("ok from openrouter");
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("returns a controlled error when no provider is configured", async () => {
    delete process.env.GEMINI_API_KEYS;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GROQ_API_KEY;
    delete process.env.OPENROUTER_API_KEY;

    const generator = makeTextGenerator({ fallbackOrder: ["groq", "openrouter"] });
    await expect(generator("hello")).rejects.toThrow(/No hay proveedor IA de texto configurado/);
  });

  it("returns a controlled timeout error", async () => {
    process.env.GROQ_API_KEY = "groq-key";
    const fetchImpl = vi.fn((_url, init) => new Promise((_resolve, reject) => {
      (init as RequestInit).signal?.addEventListener("abort", () => {
        const error = new Error("aborted");
        error.name = "AbortError";
        reject(error);
      });
    }));

    const generator = makeTextGenerator({
      provider: "groq",
      fallbackOrder: ["groq"],
      timeoutMs: 1,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await expect(generator("hello")).rejects.toThrow(/timeout/);
  });
});
