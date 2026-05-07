import { GoogleGenerativeAI } from "@google/generative-ai";

export interface TextChunk {
  content: string;
  embedding: number[];
  chunkIndex: number;
}

/**
 * Divide un texto largo en fragmentos más pequeños (chunks) basados en párrafos.
 * Idealmente, cada chunk debería mantener el contexto semántico.
 */
export function chunkText(text: string, maxChunkSize: number = 1000): string[] {
  const paragraphs = text.split(/\n\s*\n/);
  const chunks: string[] = [];
  let currentChunk = "";

  for (const p of paragraphs) {
    if ((currentChunk.length + p.length) > maxChunkSize && currentChunk.length > 0) {
      chunks.push(currentChunk.trim());
      currentChunk = "";
    }
    currentChunk += p + "\n\n";
  }

  if (currentChunk.trim().length > 0) {
    chunks.push(currentChunk.trim());
  }

  return chunks;
}

/**
 * Genera un embedding vectorial para un texto dado utilizando text-embedding-004 de Gemini.
 */
export async function getEmbedding(text: string, apiKey: string): Promise<number[]> {
  const genAI = new GoogleGenerativeAI(apiKey);
  // text-embedding-004 is the recommended model for general text embeddings in Gemini
  const model = genAI.getGenerativeModel({ model: "text-embedding-004" });
  const result = await model.embedContent(text);
  return result.embedding.values;
}

/**
 * Ingesta un documento completo: lo fragmenta y obtiene los embeddings para cada fragmento.
 * Devuelve un array de chunks listos para ser guardados en la base de datos vectorial.
 */
export async function processDocumentForRag(text: string, apiKey: string): Promise<TextChunk[]> {
  const rawChunks = chunkText(text);
  const results: TextChunk[] = [];

  for (let i = 0; i < rawChunks.length; i++) {
    const content = rawChunks[i];
    if (!content) continue;
    
    // In a real production scenario, we'd batch these requests.
    const embedding = await getEmbedding(content, apiKey);
    results.push({
      content,
      embedding,
      chunkIndex: i,
    });
  }

  return results;
}
