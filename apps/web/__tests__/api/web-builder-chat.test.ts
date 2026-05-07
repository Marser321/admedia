import { describe, it, expect, vi } from "vitest";
import { POST } from "@/app/api/web-builder/chat/route";
import { AuthError, getAuthedSession } from "@/lib/auth-guard";

describe("POST /api/web-builder/chat", () => {
  it("returns 401 without an authenticated session", async () => {
    vi.mocked(getAuthedSession).mockRejectedValue(new AuthError("No autorizado", 401));

    const res = await POST(new Request("http://localhost/api/web-builder/chat", {
      method: "POST",
    }));

    expect(res.status).toBe(401);
  });

  it("keeps the demo fallback for authenticated users", async () => {
    vi.mocked(getAuthedSession).mockResolvedValue({
      userId: "u1",
      role: "client",
      locationId: "loc_1",
    });

    const res = await POST(new Request("http://localhost/api/web-builder/chat", {
      method: "POST",
    }));

    expect(res.status).toBe(503);
  });
});
