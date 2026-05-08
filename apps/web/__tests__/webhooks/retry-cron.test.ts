import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { GET } from "@/app/api/cron/webhooks/retry/route";
import { db } from "@/lib/db";
import { webhookEvents } from "@/lib/db/schema";
import { webhookDispatcher } from "@/lib/webhooks/dispatcher";

vi.mock("@/lib/webhooks/dispatcher", () => ({
  webhookDispatcher: {
    dispatch: vi.fn().mockResolvedValue(undefined),
  },
}));

function authedRequest(token = "test-cron-secret"): Request {
  return new Request("http://localhost/api/cron/webhooks/retry", {
    headers: { authorization: `Bearer ${token}` },
  });
}

describe("GET /api/cron/webhooks/retry", () => {
  const originalCronSecret = process.env.CRON_SECRET;

  beforeEach(async () => {
    vi.clearAllMocks();
    process.env.CRON_SECRET = "test-cron-secret";
    await db.delete(webhookEvents);
  });

  afterEach(() => {
    if (originalCronSecret === undefined) {
      delete process.env.CRON_SECRET;
    } else {
      process.env.CRON_SECRET = originalCronSecret;
    }
  });

  it("fails closed when CRON_SECRET is missing", async () => {
    delete process.env.CRON_SECRET;

    const res = await GET(new Request("http://localhost/api/cron/webhooks/retry"));

    expect(res.status).toBe(503);
  });

  it("rejects an invalid bearer token", async () => {
    const res = await GET(authedRequest("wrong"));

    expect(res.status).toBe(401);
  });

  it("retries only failed events with attempts below 3 and limits the batch to 10", async () => {
    for (let i = 0; i < 12; i++) {
      await db.insert(webhookEvents).values({
        id: `retry_${i}`,
        type: "ContactCreate",
        locationId: "loc_retry",
        payload: JSON.stringify({ type: "ContactCreate", locationId: "loc_retry" }),
        status: "failed",
        attempts: i === 11 ? 3 : 1,
      });
    }
    await db.insert(webhookEvents).values({
      id: "pending_skip",
      type: "ContactCreate",
      locationId: "loc_retry",
      payload: JSON.stringify({ type: "ContactCreate", locationId: "loc_retry" }),
      status: "pending",
      attempts: 0,
    });

    const res = await GET(authedRequest());

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.summary).toEqual({
      attempted: 10,
      succeeded: 10,
      failed: 0,
      details: [],
    });
    expect(webhookDispatcher.dispatch).toHaveBeenCalledTimes(10);
    expect(webhookDispatcher.dispatch).not.toHaveBeenCalledWith("retry_11");
    expect(webhookDispatcher.dispatch).not.toHaveBeenCalledWith("pending_skip");
  });

  it("reports failed retry attempts in the summary", async () => {
    vi.mocked(webhookDispatcher.dispatch).mockRejectedValueOnce(new Error("retry failed"));
    await db.insert(webhookEvents).values({
      id: "retry_fail",
      type: "ContactCreate",
      locationId: "loc_retry",
      payload: JSON.stringify({ type: "ContactCreate", locationId: "loc_retry" }),
      status: "failed",
      attempts: 1,
    });

    const res = await GET(authedRequest());

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.summary).toEqual({
      attempted: 1,
      succeeded: 0,
      failed: 1,
      details: [{ id: "retry_fail", error: "retry failed" }],
    });
  });

  it("processes pending queued events", async () => {
    await db.insert(webhookEvents).values({
      id: "pending_process",
      type: "ContactCreate",
      locationId: "loc_retry",
      payload: JSON.stringify({ type: "ContactCreate", locationId: "loc_retry" }),
      status: "pending",
      attempts: 0,
    });

    const res = await GET(authedRequest());

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.summary).toEqual({
      attempted: 1,
      succeeded: 1,
      failed: 0,
      details: [],
    });
    expect(webhookDispatcher.dispatch).toHaveBeenCalledWith("pending_process");
  });
});
