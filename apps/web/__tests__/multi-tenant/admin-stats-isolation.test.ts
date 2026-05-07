import { describe, it, expect, vi } from "vitest";
import { GET } from "@/app/api/admin/stats/route";
import { getAuthedSession } from "@/lib/auth-guard";

describe("/api/admin/stats Role Isolation", () => {
  it("internal user should be able to access stats", async () => {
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

  it("client user should be FORBIDDEN to access admin stats", async () => {
    vi.mocked(getAuthedSession).mockResolvedValue({
      userId: "u1",
      role: "client",
      locationId: "loc_A",
    });

    const res = await GET(new Request("http://localhost/api/admin/stats"));
    expect(res.status).toBe(403);
  });
});
