import { describe, it, expect, vi } from "vitest";
import { POST as deploySnapshot } from "@/app/api/snapshots/deploy/route";
import { DELETE as deleteSnapshot } from "@/app/api/snapshots/[id]/route";
import { getAuthedSession } from "@/lib/auth-guard";

describe("write route confirmation", () => {
  it("rejects snapshot deploy without explicit confirmation", async () => {
    vi.mocked(getAuthedSession).mockResolvedValue({
      userId: "admin",
      role: "internal",
      locationId: null,
    });

    const res = await deploySnapshot(new Request("http://localhost/api/snapshots/deploy", {
      method: "POST",
      body: JSON.stringify({ snapshotId: "migratorio" }),
    }));

    expect(res.status).toBe(409);
    const data = await res.json();
    expect(data.requiresConfirmation).toBe(true);
  });

  it("rejects custom snapshot delete without explicit confirmation", async () => {
    vi.mocked(getAuthedSession).mockResolvedValue({
      userId: "u1",
      role: "client",
      locationId: "loc_1",
    });

    const res = await deleteSnapshot(
      new Request("http://localhost/api/snapshots/custom:test-id", { method: "DELETE" }),
      { params: Promise.resolve({ id: "custom:test-id" }) },
    );

    expect(res.status).toBe(409);
    const data = await res.json();
    expect(data.requiresConfirmation).toBe(true);
  });
});
