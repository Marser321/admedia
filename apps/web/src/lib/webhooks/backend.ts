import { isInsForgeConfigured } from "@/lib/insforge/client";

export function shouldUseInsForgeWebhooks(): boolean {
  return process.env.WEBHOOK_BACKEND === "insforge" && isInsForgeConfigured();
}
