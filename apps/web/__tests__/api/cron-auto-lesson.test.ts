import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "@/app/api/cron/auto-lesson/route";
import { db } from "@/lib/db";
import { conversations, lessons } from "@/lib/db/schema";
import { and, isNull, lt } from "drizzle-orm";

// Mocking extractLesson and Gemini Generator
vi.mock("@inteligencia/core", async () => {
  const actual = await vi.importActual<any>("@inteligencia/core");
  return {
    ...actual,
    extractLesson: vi.fn().mockResolvedValue({
      ok: true,
      lesson: {
        title: "Test Lesson",
        problem: "Test Problem",
        stepsApplied: [],
        skillsUsed: [],
        risks: [],
        tags: []
      }
    }),
  };
});

vi.mock("@/lib/text-generation", () => ({
  makeTextGenerator: () => vi.fn(),
}));

describe("GET /api/cron/auto-lesson Smoke Test", () => {
  beforeEach(async () => {
    process.env.CRON_SECRET = "test-cron-secret";
    await db.delete(conversations);
    await db.delete(lessons);
  });

  it("should process candidates and create lessons", async () => {
    // 1. Setup candidate conversation (lastMessageAt > 24h ago for inactivity trigger)
    const now = new Date();
    const twentyFiveHoursAgo = new Date(now.getTime() - 1000 * 60 * 60 * 25);
    
    await db.insert(conversations).values({
      id: "conv_1",
      userId: "u1",
      locationId: "loc_1",
      title: "Finished Conv",
      lastMessageAt: twentyFiveHoursAgo,
      createdAt: twentyFiveHoursAgo,
    });

    // 2. Call the cron endpoint
    const res = await GET(new Request("http://localhost/api/cron/auto-lesson", {
      headers: { authorization: "Bearer test-cron-secret" },
    }));
    const data = await res.json();
    expect(data.scanned).toBe(1);
    expect(data.extracted).toBe(1);

    // 3. Verify lesson created
    const createdLessons = await db.select().from(lessons);
    expect(createdLessons).toHaveLength(1);
    expect(createdLessons[0].sourceConversationId).toBe("conv_1");
  });

  it("should skip recent conversations", async () => {
    const now = new Date();
    const tenMinutesAgo = new Date(now.getTime() - 1000 * 60 * 10);
    const oneHourAgo = new Date(now.getTime() - 1000 * 60 * 60);
    
    await db.insert(conversations).values({
      id: "conv_active",
      userId: "u1",
      locationId: "loc_1",
      lastMessageAt: tenMinutesAgo,
      createdAt: tenMinutesAgo,
    });

    const res = await GET(new Request("http://localhost/api/cron/auto-lesson", {
      headers: { authorization: "Bearer test-cron-secret" },
    }));
    const data = await res.json();
    expect(data.extracted).toBe(0);
    expect(data.scanned).toBe(0); // lt oneHourAgo filters it out
  });
});
