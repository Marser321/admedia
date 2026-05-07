import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "@/app/api/admin/stats/trends/route";
import { getAuthedSession } from "@/lib/auth-guard";
import { db } from "@/lib/db";
import { actionLogs, requestMetrics, skillUsageMetrics } from "@/lib/db/schema";

vi.mock("@/lib/auth-guard", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth-guard")>("@/lib/auth-guard");
  return {
    ...actual,
    getAuthedSession: vi.fn(),
  };
});

describe("GET /api/admin/stats/trends", () => {
  beforeEach(async () => {
    vi.mocked(getAuthedSession).mockResolvedValue({
      userId: "admin",
      role: "internal",
      locationId: null,
    });
    await db.delete(requestMetrics);
    await db.delete(skillUsageMetrics);
    await db.delete(actionLogs);
  });

  it("returns empty analytics payload for internal users with no data", async () => {
    const res = await GET(new Request("http://localhost/api/admin/stats/trends"));

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      requests: [],
      skills: [],
      breakdown: [],
      impact: { totalActions: 0, timeSavedMin: 0 },
    });
  });

  it("groups request metrics by millisecond timestamps and filters by locationId", async () => {
    const now = new Date();
    const today = now.toISOString().split("T")[0];

    await db.insert(requestMetrics).values([
      {
        id: "req_success",
        reqId: "r1",
        endpoint: "/api/chat",
        method: "POST",
        status: 200,
        durationMs: 100,
        locationId: "loc_A",
        createdAt: now,
      },
      {
        id: "req_error",
        reqId: "r2",
        endpoint: "/api/chat",
        method: "POST",
        status: 500,
        durationMs: 300,
        locationId: "loc_A",
        createdAt: now,
      },
      {
        id: "req_other_location",
        reqId: "r3",
        endpoint: "/api/chat",
        method: "POST",
        status: 200,
        durationMs: 50,
        locationId: "loc_B",
        createdAt: now,
      },
    ]);

    const res = await GET(new Request("http://localhost/api/admin/stats/trends?locationId=loc_A&days=7"));

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.requests).toEqual([
      {
        date: today,
        total: 2,
        success: 1,
        error: 1,
        avgDuration: 200,
      },
    ]);
  });

  it("returns skills, breakdown, and impact metrics", async () => {
    const today = new Date().toISOString().split("T")[0];
    await db.insert(skillUsageMetrics).values([
      {
        id: "skill_1",
        skillName: "ghl_contacts",
        date: today,
        invocations: 3,
        successCount: 2,
        errorCount: 1,
        totalDurationMs: 300,
      },
    ]);
    await db.insert(actionLogs).values([
      {
        id: "act_1",
        locationId: "loc_A",
        type: "TOOL_EXEC",
        status: "success",
        createdAt: new Date(),
      },
    ]);

    const res = await GET(new Request("http://localhost/api/admin/stats/trends?locationId=loc_A&days=900"));

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.skills).toEqual([{ date: today, invocations: 3, success: 2, error: 1 }]);
    expect(data.breakdown).toEqual([{ skillName: "ghl_contacts", invocations: 3, success: 2, error: 1 }]);
    expect(data.impact).toEqual({ totalActions: 1, timeSavedMin: 5 });
  });

  it("rejects client users", async () => {
    vi.mocked(getAuthedSession).mockResolvedValue({
      userId: "client",
      role: "client",
      locationId: "loc_A",
    });

    const res = await GET(new Request("http://localhost/api/admin/stats/trends"));

    expect(res.status).toBe(403);
  });
});
