/**
 * Heurística para detectar si una conversación ha terminado.
 * 
 * Basado en PHASE-19:
 * 1. Inactividad (> 24h)
 * 2. Marcadores semánticos ("gracias", "listo", etc.)
 * 3. Inactividad moderada (> 1h) con señales de cierre.
 */

export type CloseReason = "explicit" | "inactivity" | "semantic" | "manual_admin";

export interface CloseSignal {
  shouldClose: boolean;
  reason: CloseReason | "none";
  confidence: number; // 0-1
  evidence: string[]; // Razones humano-legibles
}

export interface CloseDetectorInput {
  lastMessageAt: Date;
  messages: Array<{ role: string; content: string; createdAt: Date; toolCalls?: string | null }>;
  now: Date;
}

const SEMANTIC_CLOSE_MARKERS = [
  "gracias", "perfecto", "listo", "resuelto", "ya está", "entendido", 
  "muchas gracias", "excelente", "buenísimo", "ok", "vale", "listo el pollo",
  "estamos", "terminamos", "chao", "adiós", "hasta luego", "bye", "👍", "🚀"
];

export function detectClose({ lastMessageAt, messages, now }: CloseDetectorInput): CloseSignal {
  const evidence: string[] = [];
  const hoursSinceLast = (now.getTime() - lastMessageAt.getTime()) / (1000 * 60 * 60);

  // 1. Inactividad crítica (> 24h)
  if (hoursSinceLast >= 24) {
    return {
      shouldClose: true,
      reason: "inactivity",
      confidence: 1.0,
      evidence: [`Inactividad de ${Math.round(hoursSinceLast)} horas`],
    };
  }

  // 2. Análisis semántico del último mensaje del usuario
  const lastUserMessage = [...messages].reverse().find(m => m.role === "user");
  let semanticConfidence = 0;
  if (lastUserMessage) {
    const content = lastUserMessage.content.toLowerCase().trim();
    
    // Buscar marcadores con límites de palabra (\b) para mayor robustez
    const foundMarkers = SEMANTIC_CLOSE_MARKERS.filter(marker => {
      // Escapar caracteres especiales si los hay (como 👍)
      const escaped = marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`\\b${escaped}\\b`, 'i');
      return regex.test(content);
    });

    if (foundMarkers.length > 0) {
      semanticConfidence = 0.8;
      evidence.push(`Marcadores semánticos detectados: ${foundMarkers.join(", ")}`);
    }

    // Si es un mensaje muy corto con un marcador (ej: "gracias.")
    if (content.length < 20 && foundMarkers.length > 0) {
      semanticConfidence = 0.95;
    }
  }

  // 4. Silencio moderado (> 1h) + Señales semánticas
  if (hoursSinceLast >= 1 && semanticConfidence >= 0.8) {
    // Si además hubo tool calls exitosas recientemente, es un cierre casi seguro (D-LEARN)
    const recentToolCalls = messages.slice(-5).some(m => m.toolCalls && m.toolCalls !== "[]");
    const finalConfidence = recentToolCalls ? Math.min(1.0, semanticConfidence + 0.1) : semanticConfidence;
    
    if (recentToolCalls) {
      evidence.push("Tool calls detectadas en el contexto de cierre.");
    }

    return {
      shouldClose: true,
      reason: "semantic",
      confidence: finalConfidence,
      evidence,
    };
  }

  // 5. Conversación trivial (chitchat) prolongada
  // Si no hay tool calls en toda la conversación y hay señales semánticas,
  // cerramos pero con menor prioridad (confidence baja) para no saturar el RAG.
  const hasAnyTools = messages.some(m => m.toolCalls && m.toolCalls !== "[]");
  if (hoursSinceLast >= 2 && semanticConfidence >= 0.7 && !hasAnyTools) {
    return {
      shouldClose: true,
      reason: "semantic",
      confidence: 0.6,
      evidence: [...evidence, "Cierre semántico en conversación sin herramientas (baja prioridad)"],
    };
  }

  return {
    shouldClose: false,
    reason: "none",
    confidence: 0,
    evidence: [],
  };
}
