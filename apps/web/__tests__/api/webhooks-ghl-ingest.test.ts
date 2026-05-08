import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { generateKeyPairSync, sign } from "node:crypto";
import { POST } from "@/app/api/webhooks/ghl/route";
import { db } from "@/lib/db";
import { webhookEvents } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

function signedRequest(body: string, privateKey: string): Request {
  const signature = sign(null, Buffer.from(body, "utf8"), privateKey).toString("base64");
  return new Request("http://localhost/api/webhooks/ghl", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-ghl-signature": signature,
    },
    body,
  });
}

describe("POST /api/webhooks/ghl ingest integration", () => {
  const originalPublicKey = process.env.GHL_WEBHOOK_ED25519_PUBLIC_KEY;
  const originalGeminiKey = process.env.GEMINI_API_KEY;
  const originalGeminiKeys = process.env.GEMINI_API_KEYS;

  beforeEach(async () => {
    await db.delete(webhookEvents);
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEYS;

    const { publicKey, privateKey } = generateKeyPairSync("ed25519", {
      publicKeyEncoding: { type: "spki", format: "pem" },
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
    });
    process.env.GHL_WEBHOOK_ED25519_PUBLIC_KEY = publicKey;
    process.env.TEST_GHL_WEBHOOK_PRIVATE_KEY = privateKey;
  });

  afterEach(() => {
    if (originalPublicKey === undefined) {
      delete process.env.GHL_WEBHOOK_ED25519_PUBLIC_KEY;
    } else {
      process.env.GHL_WEBHOOK_ED25519_PUBLIC_KEY = originalPublicKey;
    }

    if (originalGeminiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalGeminiKey;
    }

    if (originalGeminiKeys === undefined) {
      delete process.env.GEMINI_API_KEYS;
    } else {
      process.env.GEMINI_API_KEYS = originalGeminiKeys;
    }

    delete process.env.TEST_GHL_WEBHOOK_PRIVATE_KEY;
  });

  it("persists a signed event for cron retry processing", async () => {
    const body = JSON.stringify({
      type: "ContactCreate",
      locationId: "loc_e2e",
      id: "contact_1",
      firstName: "Ada",
      lastName: "Lovelace",
    });

    const res = await POST(signedRequest(body, process.env.TEST_GHL_WEBHOOK_PRIVATE_KEY!));

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toEqual({ success: true, eventId: expect.any(String), status: "queued" });

    const [event] = await db.select().from(webhookEvents).where(eq(webhookEvents.id, data.eventId));
    expect(event).toBeDefined();
    expect(event?.type).toBe("ContactCreate");
    expect(event?.locationId).toBe("loc_e2e");
    expect(event?.signature).toEqual(expect.any(String));
    expect(event?.status).toBe("pending");
  });
});
