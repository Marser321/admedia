import { describe, it, expect, vi, beforeEach } from "vitest";
import { WebhookDispatcher } from "@/lib/webhooks/dispatcher";
import { db } from "@/lib/db";
import { webhookEvents } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import type { WebhookHandler } from "@/lib/webhooks/handlers/types";

// Mock del logger para no ensuciar el output
vi.mock("@/lib/logger", () => ({
  logger: {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
  },
}));

describe("WebhookDispatcher", () => {
  const mockPayload = { type: "ContactCreate", contact: { id: "123" } };
  const locationId = "test-location-id";

  beforeEach(async () => {
    await db.delete(webhookEvents);
  });

  it("should ingest events and persist them in DB", async () => {
    const webhookDispatcher = new WebhookDispatcher({ registerDefaults: false });
    const eventId = await webhookDispatcher.ingest("ContactCreate", locationId, mockPayload);
    
    expect(eventId).toBeDefined();

    const results = await db.select().from(webhookEvents).where(eq(webhookEvents.id, eventId));
    const persisted = results[0];

    expect(persisted).toBeDefined();
    expect(persisted?.type).toBe("ContactCreate");
    expect(persisted?.status).toBe("pending");
  });

  it("should fallback to proactive_analysis if no specific handler found", async () => {
    const webhookDispatcher = new WebhookDispatcher({ registerDefaults: false });
    const mockHandler: WebhookHandler = {
      eventType: "proactive_analysis",
      handle: vi.fn().mockResolvedValue(undefined),
    };
    webhookDispatcher.register(mockHandler);

    const eventId = await webhookDispatcher.ingest("UnknownEvent", locationId, mockPayload);
    await webhookDispatcher.dispatch(eventId);

    expect(mockHandler.handle).toHaveBeenCalled();
    
    const results = await db.select().from(webhookEvents).where(eq(webhookEvents.id, eventId));
    const processed = results[0];
    expect(processed?.status).toBe("processed");
    expect(processed?.attempts).toBe(1);
    expect(processed?.processedAt).toBeInstanceOf(Date);
  });

  it("should process a specific handler without using fallback", async () => {
    const webhookDispatcher = new WebhookDispatcher({ registerDefaults: false });
    const mockHandler: WebhookHandler = {
      eventType: "ContactCreate",
      handle: vi.fn().mockResolvedValue(undefined),
    };
    webhookDispatcher.register(mockHandler);

    const eventId = await webhookDispatcher.ingest("ContactCreate", locationId, mockPayload);
    await webhookDispatcher.dispatch(eventId);

    expect(mockHandler.handle).toHaveBeenCalledWith(
      mockPayload,
      expect.objectContaining({ locationId, timestamp: expect.any(Date) }),
    );

    const [processed] = await db.select().from(webhookEvents).where(eq(webhookEvents.id, eventId));
    expect(processed?.status).toBe("processed");
  });

  it("should mark an event as failed and increment attempts when handler fails", async () => {
    const webhookDispatcher = new WebhookDispatcher({ registerDefaults: false });
    const mockHandler: WebhookHandler = {
      eventType: "ContactCreate",
      handle: vi.fn().mockRejectedValue(new Error("handler exploded")),
    };
    webhookDispatcher.register(mockHandler);

    const eventId = await webhookDispatcher.ingest("ContactCreate", locationId, mockPayload);
    await expect(webhookDispatcher.dispatch(eventId)).rejects.toThrow("handler exploded");

    const [failed] = await db.select().from(webhookEvents).where(eq(webhookEvents.id, eventId));
    expect(failed?.status).toBe("failed");
    expect(failed?.attempts).toBe(1);
    expect(failed?.lastError).toBe("handler exploded");
  });

  it("should mark an event as ignored when no handler or fallback exists", async () => {
    const webhookDispatcher = new WebhookDispatcher({ registerDefaults: false });

    const eventId = await webhookDispatcher.ingest("UnknownEvent", locationId, mockPayload);
    await webhookDispatcher.dispatch(eventId);

    const [ignored] = await db.select().from(webhookEvents).where(eq(webhookEvents.id, eventId));
    expect(ignored?.status).toBe("ignored");
    expect(ignored?.processedAt).toBeInstanceOf(Date);
  });
});
