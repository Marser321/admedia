/**
 * Detector de Reformulaciones (Uroboros V2).
 * Identifica mensajes del usuario que sugieren que el asistente falló o no entendió.
 */

const REFORMULATION_MARKERS = [
  /no era eso/i, 
  /no es eso/i, 
  /te equivocaste/i, 
  /no, quer[ií]a/i,
  /eso no/i, 
  /no me serv[ií]/i, 
  /mal/i, 
  /otra vez/i,
  /not what i meant/i, 
  /no, i wanted/i,
  /wrong/i,
  /incorrecto/i,
  /error/i
];

export function detectReformulation(content: string): boolean {
  return REFORMULATION_MARKERS.some((rx) => rx.test(content));
}

/**
 * Busca reformulaciones en un rango de tiempo.
 * Analiza pares de mensajes (asistente -> usuario) donde el usuario corrige.
 */
export async function findReformulations(since: Date, db: any) {
  const { messages, actionLogs } = await import("../db/schema");
  const { and, eq, gte, sql } = await import("drizzle-orm");

  // Buscamos mensajes de usuarios que sigan a uno del asistente
  // y que contengan marcadores de reformulación.
  const hits = await db
    .select({
      conversationId: messages.conversationId,
      userMessage: messages.content,
      userMessageId: messages.id,
      createdAt: messages.createdAt
    })
    .from(messages)
    .where(and(eq(messages.role, "user"), gte(messages.createdAt, since)))
    .all();

  const results = [];

  for (const hit of hits) {
    if (detectReformulation(hit.userMessage)) {
      // Obtener el mensaje previo del asistente
      const prevAssistant = await db.query.messages.findFirst({
        where: and(
          eq(messages.conversationId, hit.conversationId),
          eq(messages.role, "assistant"),
          sql`${messages.createdAt} < ${hit.createdAt}`
        ),
        orderBy: (m: any, { desc }: any) => [desc(m.createdAt)]
      });

      if (prevAssistant) {
        results.push({
          conversationId: hit.conversationId,
          userMessageId: hit.userMessageId,
          assistantMessageId: prevAssistant.id,
          userContent: hit.userMessage,
          assistantContent: prevAssistant.content,
          createdAt: hit.createdAt
        });
      }
    }
  }

  return results;
}
