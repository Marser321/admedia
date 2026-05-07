import { WebhookHandler, WebhookHandlerContext, WebhookPayload } from "./types";
import { logger } from "@/lib/logger";

type OpportunityStatusPayload = WebhookPayload & {
  id?: unknown;
  status?: unknown;
};

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value : undefined;
}

/**
 * Handler para cambios de estado en oportunidades.
 */
export class OpportunityStatusHandler implements WebhookHandler {
  public eventType = "opportunityStatusUpdate";

  async handle(payload: OpportunityStatusPayload, context: WebhookHandlerContext): Promise<void> {
    const { locationId } = context;
    const status = asString(payload.status) || "Unknown";
    
    logger.info({ 
      locationId, 
      oppId: asString(payload.id), 
      status 
    }, `Opportunity status changed to: ${status}`);
    
    // Aquí se podría disparar el ProactiveAgent si el cambio es crítico (ej: 'lost')
  }
}
