import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "@/app/api/cases/route";
import { db } from "@/lib/db";
import { conversations, users } from "@/lib/db/schema";
import { getAuthedSession } from "@/lib/auth-guard";

describe("/api/cases Multi-tenant Isolation", () => {
  beforeEach(async () => {
    await db.delete(conversations);
    await db.delete(users);
    
    // Seed users
    await db.insert(users).values([
      { id: "u1", email: "clientA@test.com", role: "client", locationId: "loc_A" },
      { id: "u2", email: "clientB@test.com", role: "client", locationId: "loc_B" },
    ]);
  });

  it("client in loc_A should ONLY see their own cases", async () => {
    try {
      await db.insert(conversations).values([
        { id: "c1", userId: "u1", locationId: "loc_A", title: "Case A" },
        { id: "c2", userId: "u2", locationId: "loc_B", title: "Case B" },
      ]);
    } catch (e: any) {
      console.error("Insert error:", e.message, e.cause);
      throw e;
    }

    vi.mocked(getAuthedSession).mockResolvedValue({
      userId: "u1",
      role: "client",
      locationId: "loc_A",
    });

    const res = await GET(new Request("http://localhost/api/cases"));
    const data = await res.json();

    expect(data.cases).toHaveLength(1);
    expect(data.cases[0].title).toBe("Case A");
  });

  it("internal user should see all cases or filter by locationId", async () => {
    await db.insert(conversations).values([
      { id: "c1", userId: "u1", locationId: "loc_A", title: "Case A" },
      { id: "c2", userId: "u2", locationId: "loc_B", title: "Case B" },
    ]);

    vi.mocked(getAuthedSession).mockResolvedValue({
      userId: "admin",
      role: "internal",
      locationId: null,
    });

    // All cases
    const resAll = await GET(new Request("http://localhost/api/cases"));
    const dataAll = await resAll.json();
    expect(dataAll.cases).toHaveLength(2);

    // Filtered
    const resFiltered = await GET(new Request("http://localhost/api/cases?locationId=loc_A"));
    const dataFiltered = await resFiltered.json();
    expect(dataFiltered.cases).toHaveLength(1);
    expect(dataFiltered.cases[0].locationId).toBe("loc_A");
  });
});
