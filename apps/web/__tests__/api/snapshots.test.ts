import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET as getList } from "@/app/api/snapshots/list/route";
import { POST as customizeSnapshot } from "@/app/api/snapshots/[id]/customize/route";
import { getAuthedSession } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { customSnapshots } from "@/lib/db/schema";

vi.mock("@/lib/auth-guard", async () => {
  const actual = await vi.importActual<any>("@/lib/auth-guard");
  return {
    ...actual,
    getAuthedSession: vi.fn(),
  };
});

describe("Snapshots API Smoke Tests", () => {
  beforeEach(async () => {
    await db.delete(customSnapshots);
  });

  describe("GET /api/snapshots/list", () => {
    it("should return a list of snapshots", async () => {
      vi.mocked(getAuthedSession).mockResolvedValue({
        userId: "u1",
        role: "internal",
        locationId: null,
      });

      const res = await getList(new Request("http://localhost/api/snapshots/list"));
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.snapshots.length).toBeGreaterThan(0); // Should have base YAML ones
    });
  });

  describe("POST /api/snapshots/[id]/customize", () => {
    it("should return 200 and custom snapshot on success", async () => {
      vi.mocked(getAuthedSession).mockResolvedValue({
        userId: "u1",
        role: "client",
        locationId: "loc_1",
      });

      const body = JSON.stringify({
        name: "My Custom Snapshot",
        description: "Customized",
        schema: {
          name: "My Custom Snapshot Schema",
          description: "Internal description",
          version: 1,
          custom_fields: []
        }
      });

      // We use a known ID from the YAML catalog like "migratorio"
      const res = await customizeSnapshot(
        new Request("http://localhost/api/snapshots/migratorio/customize", { method: "POST", body }),
        { params: Promise.resolve({ id: "migratorio" }) } as any
      );

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.ok).toBe(true);
    });
  });
});
