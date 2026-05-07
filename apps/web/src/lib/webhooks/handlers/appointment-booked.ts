import { WebhookHandler, WebhookHandlerContext, WebhookPayload } from "./types";
import { logger } from "@/lib/logger";

type AppointmentBookedPayload = WebhookPayload & {
  contactId?: unknown;
  startTime?: unknown;
};

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value : undefined;
}

/**
 * Handler para citas agendadas (calendario).
 */
export class AppointmentBookedHandler implements WebhookHandler {
  public eventType = "appointmentBooked";

  async handle(payload: AppointmentBookedPayload, context: WebhookHandlerContext): Promise<void> {
    const { locationId } = context;
    const startTime = asString(payload.startTime) || "desconocida";
    
    logger.info({ 
      locationId, 
      contactId: asString(payload.contactId),
      startTime
    }, `Appointment booked for: ${startTime}`);
    
    // Aquí se podría disparar un briefing proactivo para que el agente
    // prepare al usuario para la cita.
  }
}
