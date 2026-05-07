import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { GET as health } from "@/app/api/health/route";
import { GET as ready } from "@/app/api/ready/route";

describe("health and readiness", () => {
  const originalGeminiKeys = process.env.GEMINI_API_KEYS;
  const originalGhlKey = process.env.GHL_API_KEY;
  const originalGhlLocation = process.env.GHL_LOCATION_ID;

  beforeEach(() => {
    delete process.env.GEMINI_API_KEYS;
    delete process.env.GHL_API_KEY;
    delete process.env.GHL_LOCATION_ID;
  });

  afterEach(() => {
    if (originalGeminiKeys === undefined) delete process.env.GEMINI_API_KEYS;
    else process.env.GEMINI_API_KEYS = originalGeminiKeys;

    if (originalGhlKey === undefined) delete process.env.GHL_API_KEY;
    else process.env.GHL_API_KEY = originalGhlKey;

    if (originalGhlLocation === undefined) delete process.env.GHL_LOCATION_ID;
    else process.env.GHL_LOCATION_ID = originalGhlLocation;
  });

  it("keeps /api/health as liveness without integration secrets", async () => {
    const res = await health();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.kind).toBe("liveness");
    expect(data.checks.gemini).toBeUndefined();
    expect(data.checks.ghl).toBeUndefined();
  });

  it("reports /api/ready as degraded when integration secrets are missing", async () => {
    const res = await ready();
    expect(res.status).toBe(503);
    const data = await res.json();
    expect(data.kind).toBe("readiness");
    expect(data.checks.gemini.ok).toBe(false);
    expect(data.checks.ghl.ok).toBe(false);
  });
});
