import { describe, it, expect, vi } from "vitest";
import { GET } from "@/app/api/admin/stats/route";
import { getAuthedSession } from "@/lib/auth-guard";

vi.mock("@/lib/auth-guard", async () => {
  const actual = await vi.importActual<any>("@/lib/auth-guard");
  return {
    ...actual,
    getAuthedSession: vi.fn(),
  };
});

describe("GET /api/admin/stats Smoke Test", () => {
  it("should return 200 for internal users", async () => {
    vi.mocked(getAuthedSession).mockResolvedValue({
      userId: "admin",
      role: "internal",
      locationId: null,
    });

    const res = await GET(new Request("http://localhost/api/admin/stats"));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toHaveProperty("totalConversations");
  });

  it("should return 403 for clients", async () => {
    vi.mocked(getAuthedSession).mockResolvedValue({
      userId: "client1",
      role: "client",
      locationId: "loc_1",
    });

    const res = await GET(new Request("http://localhost/api/admin/stats"));
    // Depending on handleAuthError/getAuthedSession implementation, 
    // it might throw AuthError which results in 403.
    expect(res.status).toBe(403);
  });
});
