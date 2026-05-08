import { ProactiveAgent } from "@inteligencia/core";
import { db } from "@/lib/db";
import { conversations, messages, users, actionLogs } from "@/lib/db/schema";
import { eq, and, like } from "drizzle-orm";
import { WebhookHandler, WebhookHandlerContext, WebhookPayload } from "./types";
import { logger } from "@/lib/logger";
import { queryFirst } from "@/lib/db/query-helpers";

const PROACTIVE_CONVERSATION_TITLE_PREFIX = "🔔 Alertas Proactivas";

/**
 * Handler genérico que invoca al ProactiveAgent para analizar 
 * si el evento merece la atención del usuario.
 */
export class ProactiveHandler implements WebhookHandler {
  public eventType = "proactive_analysis"; // Este se llamará manualmente o para todos si no hay handler específico

  async handle(payload: WebhookPayload, context: WebhookHandlerContext): Promise<void> {
    const { locationId } = context;
    const eventType = typeof payload.type === "string" && payload.type.trim().length > 0
      ? payload.type
      : "Unknown";
    const startTime = Date.now();

    const geminiKey = process.env.GEMINI_API_KEYS?.split(",")[0]?.trim() || process.env.GEMINI_API_KEY;
    if (!geminiKey) {
      logger.warn({ locationId, eventType }, "Proactive analysis skipped: missing Gemini key");
      return;
    }

    const agent = new ProactiveAgent({ apiKeys: [geminiKey] });
    const result = await agent.processEvent({
      type: "webhook",
      source: eventType,
      locationId,
      payload,
    });

    // Registrar en actionLogs la decisión del agente (mantenemos compatibilidad)
    await db.insert(actionLogs).values({
      locationId,
      type: "SYSTEM",
      status: "success",
      method: "WEBHOOK",
      endpoint: eventType,
      params: JSON.stringify({ payloadKeys: Object.keys(payload) }),
      result: JSON.stringify({
        actionTaken: result.actionTaken,
        message: result.actionTaken ? result.message.slice(0, 200) : "IGNORED",
      }),
      duration: Date.now() - startTime,
    });

    if (!result.actionTaken) return;

    // Buscar usuario y conversación para alertar
    const userRow = await queryFirst<{ id: string }>(
      db.select({ id: users.id }).from(users).where(eq(users.locationId, locationId)).limit(1),
    );
    if (!userRow) return;

    let conv = await queryFirst<typeof conversations.$inferSelect>(db.select().from(conversations)
      .where(and(eq(conversations.locationId, locationId), like(conversations.title, `${PROACTIVE_CONVERSATION_TITLE_PREFIX}%`)))
      .limit(1));

    if (!conv) {
      const [inserted] = await db.insert(conversations).values({
        userId: userRow.id,
        locationId,
        title: PROACTIVE_CONVERSATION_TITLE_PREFIX,
      }).returning();
      conv = inserted;
    }

    if (!conv) return;

    await db.insert(messages).values({
      conversationId: conv.id,
      role: "assistant",
      content: `**[${eventType}]**\n\n${result.message}`,
    });

    await db.update(conversations).set({ lastMessageAt: new Date() }).where(eq(conversations.id, conv.id));
  }
}
