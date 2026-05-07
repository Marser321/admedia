import { WebhookHandler, WebhookHandlerContext, WebhookPayload } from "./types";
import { logger } from "@/lib/logger";

type ContactCreatePayload = WebhookPayload & {
  id?: unknown;
  firstName?: unknown;
  lastName?: unknown;
};

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value : undefined;
}

/**
 * Handler específico para creación de contactos.
 */
export class ContactCreateHandler implements WebhookHandler {
  public eventType = "contactCreate";

  async handle(payload: ContactCreatePayload, context: WebhookHandlerContext): Promise<void> {
    const { locationId } = context;
    const firstName = asString(payload.firstName) || "";
    const lastName = asString(payload.lastName) || "";
    const contactName = `${firstName} ${lastName}`.trim() || "Desconocido";
    
    logger.info({ locationId, contactId: asString(payload.id) }, `Processing new contact: ${contactName}`);
    
    // Aquí se podrían disparar automatizaciones específicas
    // o enriquecimiento de datos en el futuro.
  }
}
