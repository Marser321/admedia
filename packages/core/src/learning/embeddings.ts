import { GoogleGenerativeAI } from "@google/generative-ai";

export interface EmbeddingProvider {
  embed(text: string): Promise<number[]>;
}

export function createGeminiEmbeddingProvider(apiKey: string, modelName: string = "text-embedding-004"): EmbeddingProvider {
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: modelName });

  return {
    async embed(text: string) {
      const result = await model.embedContent(text);
      return result.embedding.values;
    }
  };
}
