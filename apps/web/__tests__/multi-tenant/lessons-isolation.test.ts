import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET, POST } from "@/app/api/lessons/route";
import { db } from "@/lib/db";
import { lessons } from "@/lib/db/schema";
import { getAuthedSession } from "@/lib/auth-guard";

describe("/api/lessons Multi-tenant Isolation", () => {
  beforeEach(async () => {
    // Clear the in-memory database before each test
    await db.delete(lessons);
  });

  it("client in loc_A should ONLY see their own lessons and cross-tenant ones", async () => {
    // 1. Seed data
    await db.insert(lessons).values([
      { id: "1", title: "Lesson A", problem: "P", locationId: "loc_A", visibility: "private" },
      { id: "2", title: "Lesson B", problem: "P", locationId: "loc_B", visibility: "private" },
      { id: "3", title: "Global Lesson", problem: "P", locationId: null, visibility: "cross-tenant" },
    ]);

    // 2. Mock session as client from loc_A
    vi.mocked(getAuthedSession).mockResolvedValue({
      userId: "u1",
      role: "client",
      locationId: "loc_A",
    });

    // 3. Execute request
    const res = await GET(new Request("http://localhost/api/lessons"));
    const data = await res.json();

    // 4. Assert
    expect(data.lessons).toHaveLength(2);
    const titles = data.lessons.map((l: any) => l.title);
    expect(titles).toContain("Lesson A");
    expect(titles).toContain("Global Lesson");
    expect(titles).not.toContain("Lesson B");
  });

  it("internal user should see ALL lessons", async () => {
    await db.insert(lessons).values([
      { id: "1", title: "Lesson A", problem: "P", locationId: "loc_A", visibility: "private" },
      { id: "2", title: "Lesson B", problem: "P", locationId: "loc_B", visibility: "private" },
    ]);

    vi.mocked(getAuthedSession).mockResolvedValue({
      userId: "admin",
      role: "internal",
      locationId: null,
    });

    const res = await GET(new Request("http://localhost/api/lessons"));
    const data = await res.json();

    expect(data.lessons).toHaveLength(2);
  });

  it("client in loc_A should be FORBIDDEN to create a lesson for loc_B", async () => {
    vi.mocked(getAuthedSession).mockResolvedValue({
      userId: "u1",
      role: "client",
      locationId: "loc_A",
    });

    const body = JSON.stringify({
      action: "create",
      lesson: { title: "Hacker Lesson", problem: "P", locationId: "loc_B" },
    });

    const res = await POST(new Request("http://localhost/api/lessons", { method: "POST", body }));
    expect(res.status).toBe(403);
  });

  it("client should be FORBIDDEN to approve lessons", async () => {
    vi.mocked(getAuthedSession).mockResolvedValue({
      userId: "u1",
      role: "client",
      locationId: "loc_A",
    });

    const body = JSON.stringify({
      action: "approve",
      lessonId: "any-id",
    });

    const res = await POST(new Request("http://localhost/api/lessons", { method: "POST", body }));
    expect(res.status).toBe(403);
  });
});
