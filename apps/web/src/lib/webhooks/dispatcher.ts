import { db } from "@/lib/db";
import { webhookEvents } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { WebhookHandler, WebhookHandlerContext } from "./handlers/types";
import { ProactiveHandler } from "./handlers/proactive";
import { ContactCreateHandler } from "./handlers/contact-create";
import { OpportunityStatusHandler } from "./handlers/opportunity-status";
import { AppointmentBookedHandler } from "./handlers/appointment-booked";
import { logger } from "@/lib/logger";
import { webhookEventsRepository, type JsonValue } from "@/lib/data";
import { shouldUseInsForgeWebhooks } from "./backend";

type DispatcherOptions = {
  registerDefaults?: boolean;
};

type PersistedWebhookEvent = {
  id: string;
  type: string;
  locationId: string;
  payload: Record<string, unknown>;
  receivedAt: Date;
  attempts: number;
};

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function toDate(value: unknown): Date {
  if (value instanceof Date) return value;
  if (typeof value === "string" || typeof value === "number") return new Date(value);
  return new Date();
}

/**
 * Dispatcher central de webhooks.
 * Encargado de persistir el evento y luego procesarlo de forma asíncrona.
 */
export class WebhookDispatcher {
  private handlers: Map<string, WebhookHandler> = new Map();

  constructor(options: DispatcherOptions = {}) {
    const { registerDefaults = true } = options;
    if (!registerDefaults) return;

    this.register(new ProactiveHandler());
    this.register(new ContactCreateHandler());
    this.register(new OpportunityStatusHandler());
    this.register(new AppointmentBookedHandler());
  }

  /**
   * Registra un nuevo handler en el dispatcher.
   */
  register(handler: WebhookHandler) {
    this.handlers.set(handler.eventType.toLowerCase(), handler);
    logger.debug(`Registered webhook handler for: ${handler.eventType}`);
  }

  /**
   * Persiste el evento en la DB (Ack fast).
   */
  async ingest(
    type: string,
    locationId: string,
    payload: Record<string, unknown>,
    signature?: string,
  ): Promise<string> {
    const id = crypto.randomUUID();
    if (shouldUseInsForgeWebhooks()) {
      await webhookEventsRepository.create({
        id,
        type,
        location_id: locationId,
        payload: payload as JsonValue,
        signature,
      });
      return id;
    }

    await db.insert(webhookEvents).values({
      id,
      type,
      locationId,
      payload: JSON.stringify(payload),
      signature,
      status: "pending",
    });

    return id;
  }

  private async loadEvent(eventId: string): Promise<PersistedWebhookEvent | null> {
    if (shouldUseInsForgeWebhooks()) {
      const event = await webhookEventsRepository.getById(eventId);
      if (!event) return null;

      return {
        id: String(event.id),
        type: String(event.type),
        locationId: String(event.location_id),
        payload: asRecord(event.payload),
        receivedAt: toDate(event.received_at),
        attempts: typeof event.attempts === "number" ? event.attempts : Number(event.attempts || 0),
      };
    }

    const results = await db.select().from(webhookEvents).where(eq(webhookEvents.id, eventId));
    const event = results[0];
    if (!event) return null;

    return {
      id: event.id,
      type: event.type,
      locationId: event.locationId,
      payload: JSON.parse(event.payload),
      receivedAt: event.receivedAt,
      attempts: event.attempts || 0,
    };
  }

  /**
   * Procesa un evento guardado.
   */
  async dispatch(eventId: string): Promise<void> {
    const event = await this.loadEvent(eventId);

    if (!event) {
      logger.error(`Webhook event ${eventId} not found for dispatch`);
      return;
    }

    let handler = this.handlers.get(event.type.toLowerCase());

    // Si no hay handler específico, usamos el ProactiveHandler como fallback
    if (!handler) {
      handler = this.handlers.get("proactive_analysis");
    }

    if (!handler) {
      logger.warn(`No handler (not even proactive) found for event type: ${event.type}. Ignoring.`);
      if (shouldUseInsForgeWebhooks()) {
        await webhookEventsRepository.markIgnored(eventId);
        return;
      }
      await db.update(webhookEvents)
        .set({ status: "ignored", processedAt: new Date() })
        .where(eq(webhookEvents.id, eventId));
      return;
    }

    try {
      const context: WebhookHandlerContext = {
        locationId: event.locationId,
        timestamp: event.receivedAt,
      };

      await handler.handle(event.payload, context);

      if (shouldUseInsForgeWebhooks()) {
        await webhookEventsRepository.markProcessed(eventId, event.attempts);
        logger.info(`Successfully processed webhook ${event.type} for ${event.locationId}`);
        return;
      }

      await db.update(webhookEvents)
        .set({ 
          status: "processed", 
          processedAt: new Date(),
          attempts: event.attempts + 1
        })
        .where(eq(webhookEvents.id, eventId));

      logger.info(`Successfully processed webhook ${event.type} for ${event.locationId}`);

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error({ err: errorMessage, eventId }, `Error processing webhook ${event.type}`);

      if (shouldUseInsForgeWebhooks()) {
        await webhookEventsRepository.markFailed(eventId, event.attempts, errorMessage);
        throw error;
      }

      await db.update(webhookEvents)
        .set({ 
          status: "failed", 
          lastError: errorMessage,
          attempts: event.attempts + 1
        })
        .where(eq(webhookEvents.id, eventId));
      
      throw error;
    }
  }
}

// Singleton export
export const webhookDispatcher = new WebhookDispatcher();
