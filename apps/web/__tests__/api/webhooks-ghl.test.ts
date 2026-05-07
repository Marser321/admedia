import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { generateKeyPairSync, sign } from "node:crypto";
import { POST } from "@/app/api/webhooks/ghl/route";
import { webhookDispatcher } from "@/lib/webhooks/dispatcher";

vi.mock("@/lib/webhooks/dispatcher", () => ({
  webhookDispatcher: {
    ingest: vi.fn().mockResolvedValue("event_1"),
    dispatch: vi.fn().mockResolvedValue(undefined),
  },
}));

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

describe("POST /api/webhooks/ghl", () => {
  const originalPublicKey = process.env.GHL_WEBHOOK_ED25519_PUBLIC_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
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
    delete process.env.TEST_GHL_WEBHOOK_PRIVATE_KEY;
  });

  it("accepts a valid X-GHL-Signature", async () => {
    const body = JSON.stringify({ type: "ContactCreate", locationId: "loc_1" });
    const res = await POST(signedRequest(body, process.env.TEST_GHL_WEBHOOK_PRIVATE_KEY!));

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
  });

  it("accepts location.id as alternate location source", async () => {
    const body = JSON.stringify({ type: "ContactCreate", location: { id: "loc_nested" } });
    const res = await POST(signedRequest(body, process.env.TEST_GHL_WEBHOOK_PRIVATE_KEY!));

    expect(res.status).toBe(200);
    expect(webhookDispatcher.ingest).toHaveBeenCalledWith(
      "ContactCreate",
      "loc_nested",
      { type: "ContactCreate", location: { id: "loc_nested" } },
      expect.any(String),
    );
  });

  it("rejects missing signatures", async () => {
    const res = await POST(new Request("http://localhost/api/webhooks/ghl", {
      method: "POST",
      body: JSON.stringify({ type: "ContactCreate", locationId: "loc_1" }),
    }));

    expect(res.status).toBe(401);
  });

  it("rejects invalid signatures", async () => {
    const res = await POST(new Request("http://localhost/api/webhooks/ghl", {
      method: "POST",
      headers: { "x-ghl-signature": Buffer.from("bad-signature").toString("base64") },
      body: JSON.stringify({ type: "ContactCreate", locationId: "loc_1" }),
    }));

    expect(res.status).toBe(401);
  });

  it("rejects a valid signature when locationId is missing", async () => {
    const body = JSON.stringify({ type: "ContactCreate" });
    const res = await POST(signedRequest(body, process.env.TEST_GHL_WEBHOOK_PRIVATE_KEY!));

    expect(res.status).toBe(400);
  });

  it("rejects invalid JSON with 400 after signature verification", async () => {
    const body = "{not-json";
    const res = await POST(signedRequest(body, process.env.TEST_GHL_WEBHOOK_PRIVATE_KEY!));

    expect(res.status).toBe(400);
  });
});
