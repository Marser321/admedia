import { db } from "@/lib/db";
import { webhookEvents } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { WebhookHandler, WebhookHandlerContext } from "./handlers/types";
import { ProactiveHandler } from "./handlers/proactive";
import { ContactCreateHandler } from "./handlers/contact-create";
import { OpportunityStatusHandler } from "./handlers/opportunity-status";
import { AppointmentBookedHandler } from "./handlers/appointment-booked";
import { logger } from "@/lib/logger";

type DispatcherOptions = {
  registerDefaults?: boolean;
};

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

  /**
   * Procesa un evento guardado.
   */
  async dispatch(eventId: string): Promise<void> {
    const results = await db.select().from(webhookEvents).where(eq(webhookEvents.id, eventId));
    const event = results[0];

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
      await db.update(webhookEvents)
        .set({ status: "ignored", processedAt: new Date() })
        .where(eq(webhookEvents.id, eventId));
      return;
    }

    try {
      const payload = JSON.parse(event.payload);
      const context: WebhookHandlerContext = {
        locationId: event.locationId,
        timestamp: event.receivedAt,
      };

      await handler.handle(payload, context);

      await db.update(webhookEvents)
        .set({ 
          status: "processed", 
          processedAt: new Date(),
          attempts: (event.attempts || 0) + 1 
        })
        .where(eq(webhookEvents.id, eventId));

      logger.info(`Successfully processed webhook ${event.type} for ${event.locationId}`);

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error({ err: errorMessage, eventId }, `Error processing webhook ${event.type}`);

      await db.update(webhookEvents)
        .set({ 
          status: "failed", 
          lastError: errorMessage,
          attempts: (event.attempts || 0) + 1 
        })
        .where(eq(webhookEvents.id, eventId));
      
      throw error;
    }
  }
}

// Singleton export
export const webhookDispatcher = new WebhookDispatcher();
