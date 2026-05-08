import { makeTextGenerator } from "./text-generation";

/**
 * Compatibilidad hacia atras: las tareas de texto ahora usan la capa multi-proveedor.
 * El runtime conversacional con tools sigue usando Gemini directamente.
 */
export function makeGeminiGenerator(modelName = "gemini-1.5-flash"): (prompt: string) => Promise<string> {
  return makeTextGenerator({ geminiModel: modelName });
}

export { makeTextGenerator };
