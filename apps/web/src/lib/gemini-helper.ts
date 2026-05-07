import { GoogleGenerativeAI } from "@google/generative-ai";

/**
 * Crea una función generadora de Gemini para ser usada por extractLesson o skills.
 * Reutiliza la configuración de claves del entorno (soporta rotación de claves).
 */
export function makeGeminiGenerator(modelName = "gemini-1.5-flash"): (prompt: string) => Promise<string> {
  const keysStr = process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY || "";
  const keys = keysStr.split(",").map((k) => k.trim()).filter(Boolean);
  
  if (keys.length === 0) {
    throw new Error("GEMINI_API_KEYS no está configurado en las variables de entorno.");
  }

  // Rotación básica: por ahora usamos la primera, pero el runtime del core tiene lógica más avanzada.
  // Para cron y tareas de background, una simple es suficiente.
  const genAI = new GoogleGenerativeAI(keys[0]);
  const model = genAI.getGenerativeModel({ model: modelName });

  return async (prompt: string) => {
    try {
      const result = await model.generateContent(prompt);
      const response = await result.response;
      return response.text();
    } catch (error) {
      console.error("[GeminiHelper] Error generating content:", error);
      throw error;
    }
  };
}
