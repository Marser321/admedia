import { describe, it, expect, vi } from "vitest";
import { GET, POST } from "@/app/api/admin/smoke/route";
import { getAuthedSession } from "@/lib/auth-guard";

vi.mock("@/lib/auth-guard", async () => {
  const actual = await vi.importActual<any>("@/lib/auth-guard");
  return {
    ...actual,
    getAuthedSession: vi.fn(),
  };
});

describe("POST /api/admin/smoke Smoke Test", () => {
  it("returns the canonical smoke summary shape for internal sessions", async () => {
    vi.mocked(getAuthedSession).mockResolvedValue({
      userId: "admin",
      role: "internal",
      locationId: "loc_1",
    });

    const res = await GET(new Request("http://localhost/api/admin/smoke"));
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.summary).toEqual({
      total: expect.any(Number),
      ok: expect.any(Number),
      errored: expect.any(Number),
      skipped: expect.any(Number),
      timestamp: expect.any(String),
      locationId: expect.any(String),
    });
    expect(Array.isArray(data.results)).toBe(true);
  });

  it("should reject unauthorized sessions", async () => {
    vi.mocked(getAuthedSession).mockRejectedValue(new Error("Unauthorized"));
    const res = await POST(new Request("http://localhost/api/admin/smoke", { method: "POST" }));
    // Based on the catch block in the route
    expect(res.status).toBe(500);
  });

  it("should reject non-internal roles", async () => {
    vi.mocked(getAuthedSession).mockResolvedValue({
      userId: "u1",
      role: "client",
      locationId: "loc_1",
    });
    const res = await POST(new Request("http://localhost/api/admin/smoke", { method: "POST" }));
    expect(res.status).toBe(403);
  });
});
