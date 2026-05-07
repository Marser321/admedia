import { describe, it, expect, vi } from "vitest";
import { POST } from "@/app/api/admin/smoke/route";
import { getAuthedSession } from "@/lib/auth-guard";

vi.mock("@/lib/auth-guard", async () => {
  const actual = await vi.importActual<any>("@/lib/auth-guard");
  return {
    ...actual,
    getAuthedSession: vi.fn(),
  };
});

describe("POST /api/admin/smoke Smoke Test", () => {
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
