import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { GET as autoLessonCron } from "@/app/api/cron/auto-lesson/route";
import { GET as dailyBriefingCron } from "@/app/api/cron/daily-briefing/route";
import { GET as skillGapCron } from "@/app/api/cron/skill-gap-detection/route";

vi.mock("@/lib/skill-suggestions/detector", () => ({
  runGapDetection: vi.fn().mockResolvedValue({
    errorPatternsFound: 0,
    conversationsAnalyzed: 0,
    newSuggestions: 0,
  }),
}));

describe("cron auth", () => {
  const originalCronSecret = process.env.CRON_SECRET;
  const originalGeminiKeys = process.env.GEMINI_API_KEYS;

  beforeEach(() => {
    process.env.CRON_SECRET = "test-cron-secret";
    process.env.GEMINI_API_KEYS = "fake-gemini-key";
  });

  afterEach(() => {
    if (originalCronSecret === undefined) {
      delete process.env.CRON_SECRET;
    } else {
      process.env.CRON_SECRET = originalCronSecret;
    }

    if (originalGeminiKeys === undefined) {
      delete process.env.GEMINI_API_KEYS;
    } else {
      process.env.GEMINI_API_KEYS = originalGeminiKeys;
    }
  });

  it("rejects all cron endpoints when CRON_SECRET is missing", async () => {
    delete process.env.CRON_SECRET;

    for (const handler of [autoLessonCron, dailyBriefingCron, skillGapCron]) {
      const res = await handler(new Request("http://localhost/api/cron/test"));
      expect(res.status).toBe(503);
    }
  });

  it("rejects all cron endpoints with an invalid bearer token", async () => {
    for (const handler of [autoLessonCron, dailyBriefingCron, skillGapCron]) {
      const res = await handler(new Request("http://localhost/api/cron/test", {
        headers: { authorization: "Bearer wrong" },
      }));
      expect(res.status).toBe(401);
    }
  });

  it("allows cron handlers to continue with the correct bearer token", async () => {
    const authedReq = new Request("http://localhost/api/cron/test", {
      headers: { authorization: "Bearer test-cron-secret" },
    });

    const autoLessonRes = await autoLessonCron(authedReq.clone());
    expect(autoLessonRes.status).toBe(200);

    const skillGapRes = await skillGapCron(authedReq.clone());
    expect(skillGapRes.status).toBe(200);

    const dailyBriefingRes = await dailyBriefingCron(authedReq.clone());
    expect(dailyBriefingRes.status).toBe(200);
  });
});
