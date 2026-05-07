/**
 * Proactive Agent: Motor Ouroboros para Inteligencia CRM.
 * 
 * Este módulo permite que el agente inicie interacciones sin esperar
 * un prompt del usuario, basándose en eventos (webhooks) o cron jobs (daily briefings).
 */

import { GoogleGenerativeAI, type Part } from "@google/generative-ai";
export interface ProactiveEvent {
  type: "webhook" | "cron";
  source: string; // ej: "ContactCreated", "DailyBriefing"
  locationId: string;
  payload: unknown;
}

export interface ProactiveAgentOptions {
  apiKeys: string[];
  modelName?: string;
}

export class ProactiveAgent {
  private genAI: GoogleGenerativeAI;
  private modelName: string;

  constructor(options: ProactiveAgentOptions) {
    this.modelName = options.modelName || "gemini-2.5-flash";
    this.genAI = new GoogleGenerativeAI(options.apiKeys[0]); // Simple fallback para el Proactive
  }

  /**
   * Genera una alerta o mensaje proactivo basado en un evento, 
   * y usa el runtime normal para procesarlo.
   */
  async processEvent(event: ProactiveEvent): Promise<{ message: string; actionTaken: boolean }> {
    const prompt = this.buildPromptForEvent(event);
    
    // Invocamos a Gemini de forma aislada para ver si considera necesario alertar/actuar
    const model = this.genAI.getGenerativeModel({
      model: this.modelName,
      systemInstruction: `Eres el motor proactivo de Inteligencia GHL. Analiza este evento de la sub-cuenta. 
Si el evento requiere la atención inmediata del usuario, genera un mensaje claro y conciso avisándole y ofreciendo actuar.
Si el evento es irrelevante o ruido, responde exactamente con la palabra "IGNORE".`,
    });

    const response = await model.generateContent(prompt);
    const text = response.response.text().trim();

    if (text === "IGNORE" || text === "") {
      return { message: "Ignorado por el agente", actionTaken: false };
    }

    // Si el agente decidió que es relevante, devolvemos el mensaje.
    // El llamador de esta función es responsable de insertar el mensaje en el historial del chat
    // y de opcionalmente invocar al `AgentRuntime` real si se requieren tool calls.
    return { message: text, actionTaken: true };
  }

  /**
   * Generador de resúmenes diarios (Daily Briefings).
   * Simula el comportamiento del antiguo `sendDailyBriefing`.
   */
  async generateDailyBriefing(contextData: string): Promise<string> {
    const model = this.genAI.getGenerativeModel({
      model: this.modelName,
      systemInstruction: "Eres Inteligencia GHL. Escribe un reporte diario muy breve (max 3 puntos) basado en los datos proporcionados. Sé proactivo y ofrece acciones a realizar.",
    });

    const response = await model.generateContent(`Genera el briefing diario para la cuenta basada en estos datos:\n\n${contextData}`);
    return response.response.text().trim();
  }

  private buildPromptForEvent(event: ProactiveEvent): string {
    return `
Evento entrante:
- Tipo: ${event.type}
- Origen: ${event.source}
- Location ID: ${event.locationId}
- Payload: ${JSON.stringify(event.payload, null, 2)}

¿Debo interrumpir al usuario con una alerta sobre esto? Responde IGNORE si no.
`;
  }
}
