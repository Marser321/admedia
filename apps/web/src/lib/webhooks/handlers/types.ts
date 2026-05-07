/**
 * Tipos base para los handlers de webhooks GHL.
 */

export interface WebhookHandlerContext {
  locationId: string;
  timestamp: Date;
}

export type WebhookPayload = Record<string, unknown>;

export interface WebhookHandler<T extends WebhookPayload = WebhookPayload> {
  /**
   * El tipo de evento que este handler puede procesar (ej: "contactCreate")
   */
  eventType: string;

  /**
   * Ejecución de la lógica del handler.
   */
  handle(payload: T, context: WebhookHandlerContext): Promise<void>;
}
