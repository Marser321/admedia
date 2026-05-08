import { createClient, type InsForgeClient } from "@insforge/sdk";

export type InsForgeAppClient = InsForgeClient;

export function getInsForgeBaseUrl(): string {
  return process.env.NEXT_PUBLIC_INSFORGE_BASE_URL || process.env.INSFORGE_BASE_URL || "";
}

export function getInsForgeAnonKey(): string {
  return process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY || process.env.INSFORGE_ANON_KEY || "";
}

export function isInsForgeConfigured(): boolean {
  return Boolean(getInsForgeBaseUrl() && getInsForgeAnonKey());
}

export function createInsForgeClient(accessToken?: string | null): InsForgeAppClient {
  const baseUrl = getInsForgeBaseUrl();
  const anonKey = getInsForgeAnonKey();

  if (!baseUrl || !anonKey) {
    throw new Error("InsForge is not configured. Set NEXT_PUBLIC_INSFORGE_BASE_URL and NEXT_PUBLIC_INSFORGE_ANON_KEY.");
  }

  return createClient({
    baseUrl,
    anonKey,
    edgeFunctionToken: accessToken || undefined,
    isServerMode: true,
  });
}
