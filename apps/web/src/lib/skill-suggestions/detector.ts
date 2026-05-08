import { db } from "../db";
import { actionLogs, messages, conversations, skillSuggestions } from "../db/schema";
import { and, eq, gte, sql, count, isNull, notInArray } from "drizzle-orm";
import { makeTextGenerator } from "../text-generation";
import { queryAll } from "../db/query-helpers";
import { logger } from "../logger";

type ErrorLogRow = {
  endpoint: string | null;
  result: string | null;
};

type CandidateConversationRow = {
  id: string;
  title: string | null;
  locationId: string;
};

/**
 * Detector de Gaps de Skills (Uroboros V2).
 * Analiza logs de errores y patrones de conversación para sugerir nuevas capacidades.
 */
export async function runGapDetection() {
  const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const results = {
    errorPatternsFound: 0,
    conversationsAnalyzed: 0,
    newSuggestions: 0
  };

  // 1. Detección por Errores Recurrentes en Action Logs
  // Buscamos errores que mencionen skills no encontradas o fallos de ejecución repetitivos.
    const errorLogs = await queryAll<ErrorLogRow>(db
      .select({
        endpoint: actionLogs.endpoint,
        result: actionLogs.result,
      })
      .from(actionLogs)
      .where(and(eq(actionLogs.status, "error"), gte(actionLogs.createdAt, oneWeekAgo)))
    );

    const errorMap = new Map<string, { endpoint: string | null; errorMsg: string; occurrences: number }>();
    for (const log of errorLogs) {
      const key = log.endpoint || "unknown";
      const current = errorMap.get(key) ?? { endpoint: log.endpoint, errorMsg: "", occurrences: 0 };
      current.occurrences++;
      current.errorMsg = `${current.errorMsg}\n${log.result || ""}`.trim();
      errorMap.set(key, current);
    }

    const errorPatterns = [...errorMap.values()].filter((pattern) => pattern.occurrences >= 3);

  for (const p of errorPatterns) {
    // Si el error parece ser por falta de una capacidad
    if (p.errorMsg.toLowerCase().includes("not found") || p.errorMsg.toLowerCase().includes("no registrada")) {
      await db.insert(skillSuggestions).values({
        description: `Error recurrente detectado en endpoint ${p.endpoint}. Los usuarios están intentando una acción que falla sistemáticamente.`,
        suggestedName: `fix_${p.endpoint?.replace(/\//g, '_').replace(/^_/, '') || 'unknown_skill'}`,
        ghlEndpointGuess: p.endpoint || undefined,
        userRequestExcerpt: "Detectado vía logs de error automáticos.",
        source: "error_pattern",
        occurrences: p.occurrences,
        status: "pending"
      }).onConflictDoUpdate({
        target: skillSuggestions.suggestedName,
        set: { occurrences: sql`${skillSuggestions.occurrences} + ${p.occurrences}` }
      });
      results.errorPatternsFound++;
      results.newSuggestions++;
    }
  }

  // 2. Detección por Conversaciones sin Tool Calls (Silencios de IA)
  // Conversaciones largas (>6 mensajes) donde el agente no usó ninguna tool.
  // Esto sugiere que el usuario pedía algo y el agente solo "charló" porque no tenía herramientas.
    const candidateConvsQuery = db
      .select({
        id: conversations.id,
        title: conversations.title,
        locationId: conversations.locationId
      })
      .from(conversations)
      .innerJoin(messages, eq(conversations.id, messages.conversationId))
      .where(gte(conversations.createdAt, oneWeekAgo))
      .groupBy(conversations.id)
      .having(sql`count(*) > 6`);

    const candidateConvs = await queryAll<CandidateConversationRow>(candidateConvsQuery);

  const generateFn = makeTextGenerator();

  for (const conv of candidateConvs) {
    results.conversationsAnalyzed++;
    
    // Verificar si tuvo action logs de tipo API_CALL o TOOL_EXEC
    const logs = await db.query.actionLogs.findMany({
      where: and(eq(actionLogs.conversationId, conv.id), notInArray(actionLogs.type, ["LLM_THOUGHT", "SYSTEM"])),
      limit: 1
    });

    if (logs.length === 0) {
      // Candidata perfecta: conversación larga sin uso de tools.
      // Usamos Gemini para analizar si faltó alguna capacidad.
      const msgs = await db.query.messages.findMany({
        where: eq(messages.conversationId, conv.id),
        orderBy: messages.createdAt
      });

      const historyText = (msgs as any[]).map((m: any) => `${m.role}: ${m.content}`).join("\n");
      
      const prompt = `
Analiza la siguiente conversación entre un usuario y un asistente de CRM GoHighLevel.
El asistente NO usó ninguna herramienta (tool) en toda la charla. 
¿Hay algo que el usuario pidió que requiera una capacidad técnica de automatización que el asistente no parece tener?

Si detectas un GAP de funcionalidad, responde únicamente con un JSON con este formato:
{
  "gap_detected": true,
  "description": "Breve descripción de la capacidad faltante",
  "suggested_name": "nombre_en_snake_case",
  "user_request_excerpt": "Cita del usuario"
}
Si no hay gap (es solo charla casual), responde: {"gap_detected": false}

CONVERSACIÓN:
${historyText}
      `;

      try {
        const response = await generateFn(prompt);
        const jsonMatch = response.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const analysis = JSON.parse(jsonMatch[0]);
          if (analysis.gap_detected) {
            await db.insert(skillSuggestions).values({
              description: analysis.description,
              suggestedName: analysis.suggested_name,
              userRequestExcerpt: analysis.user_request_excerpt,
              source: "no_tool_call_pattern",
              locationId: conv.locationId,
              status: "pending"
            }).onConflictDoUpdate({
              target: skillSuggestions.suggestedName,
              set: { occurrences: sql`${skillSuggestions.occurrences} + 1` }
            });
            results.newSuggestions++;
          }
        }
      } catch (err) {
        logger.warn({ err: err instanceof Error ? err.message : String(err), conversationId: conv.id }, "[GapDetector] Error analizando conversación");
      }
    }
  }

  return results;
}
