import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { POST } from "@/app/api/settings/ghl/route";
import { getAuthedSession } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { decryptSecret } from "@/lib/crypto";

describe("POST /api/settings/ghl", () => {
  const originalEncryptionKey = process.env.SECRETS_ENCRYPTION_KEY;

  beforeEach(async () => {
    process.env.SECRETS_ENCRYPTION_KEY = "test-encryption-key-32-bytes";
    await db.delete(users);
    vi.mocked(getAuthedSession).mockReset();
  });

  afterEach(() => {
    if (originalEncryptionKey === undefined) {
      delete process.env.SECRETS_ENCRYPTION_KEY;
    } else {
      process.env.SECRETS_ENCRYPTION_KEY = originalEncryptionKey;
    }
  });

  it("encrypts the GHL API key before persisting it", async () => {
    await db.insert(users).values({
      id: "u1",
      email: "client@example.com",
      role: "client",
      locationId: "loc_1",
    });
    vi.mocked(getAuthedSession).mockResolvedValue({
      userId: "u1",
      role: "client",
      locationId: "loc_1",
    });

    const res = await POST(new Request("http://localhost/api/settings/ghl", {
      method: "POST",
      body: JSON.stringify({ ghlApiKey: "plain-secret", locationId: "loc_1" }),
    }));

    expect(res.status).toBe(200);
    const user = await db.query.users.findFirst({ where: eq(users.id, "u1") });
    expect(user?.ghlAccessToken).toBeDefined();
    expect(user?.ghlAccessToken).not.toBe("plain-secret");
    expect(decryptSecret(user!.ghlAccessToken!)).toBe("plain-secret");
  });

  it("rejects client attempts to save a different locationId", async () => {
    vi.mocked(getAuthedSession).mockResolvedValue({
      userId: "u1",
      role: "client",
      locationId: "loc_1",
    });

    const res = await POST(new Request("http://localhost/api/settings/ghl", {
      method: "POST",
      body: JSON.stringify({ ghlApiKey: "plain-secret", locationId: "loc_2" }),
    }));

    expect(res.status).toBe(403);
  });

  it("allows internal users to save settings for a target location", async () => {
    await db.insert(users).values({
      id: "admin",
      email: "admin@example.com",
      role: "internal",
      locationId: null,
    });
    vi.mocked(getAuthedSession).mockResolvedValue({
      userId: "admin",
      role: "internal",
      locationId: null,
    });

    const res = await POST(new Request("http://localhost/api/settings/ghl", {
      method: "POST",
      body: JSON.stringify({ ghlApiKey: "admin-secret", locationId: "loc_any" }),
    }));

    expect(res.status).toBe(200);
    const user = await db.query.users.findFirst({ where: eq(users.id, "admin") });
    expect(user?.locationId).toBe("loc_any");
  });
});
