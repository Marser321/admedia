import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET, DELETE } from "@/app/api/snapshots/[id]/route";
import { db } from "@/lib/db";
import { customSnapshots } from "@/lib/db/schema";
import { getAuthedSession } from "@/lib/auth-guard";

describe("/api/snapshots/[id] Multi-tenant Isolation", () => {
  beforeEach(async () => {
    await db.delete(customSnapshots);
  });

  it("client should see BASE snapshots (no isolation for base)", async () => {
    vi.mocked(getAuthedSession).mockResolvedValue({
      userId: "u1",
      role: "client",
      locationId: "loc_A",
    });

    // We assume 'migratorio' exists in the YAML catalog
    const res = await GET(new Request("http://localhost/api/snapshots/migratorio"), {
      params: Promise.resolve({ id: "migratorio" }),
    });
    
    // If YAML catalog is empty in tests, it might return 404, but not 403.
    expect(res.status).not.toBe(403);
  });

  it("client in loc_A should NOT be able to load custom snapshot from loc_B", async () => {
    // Seed a custom snapshot for loc_B
    await db.insert(customSnapshots).values({
      id: "uuid-b",
      baseSnapshotId: "migratorio",
      baseVersion: 1,
      name: "Custom B",
      schemaJson: JSON.stringify({ name: "Custom B", version: 1 }),
      locationId: "loc_B",
      createdBy: "u2",
    });

    vi.mocked(getAuthedSession).mockResolvedValue({
      userId: "u1",
      role: "client",
      locationId: "loc_A",
    });

    const res = await GET(new Request("http://localhost/api/snapshots/custom:uuid-b"), {
      params: Promise.resolve({ id: "custom:uuid-b" }),
    });

    expect(res.status).toBe(403);
  });

  it("client in loc_A should NOT be able to DELETE custom snapshot from loc_B", async () => {
    await db.insert(customSnapshots).values({
      id: "uuid-b",
      baseSnapshotId: "migratorio",
      baseVersion: 1,
      name: "Custom B",
      schemaJson: JSON.stringify({ name: "Custom B", version: 1 }),
      locationId: "loc_B",
      createdBy: "u2",
    });

    vi.mocked(getAuthedSession).mockResolvedValue({
      userId: "u1",
      role: "client",
      locationId: "loc_A",
    });

    const res = await DELETE(new Request("http://localhost/api/snapshots/custom:uuid-b", {
      method: "DELETE",
      body: JSON.stringify({ confirmed: true }),
    }), {
      params: Promise.resolve({ id: "custom:uuid-b" }),
    });

    expect(res.status).toBe(403);
  });
});
