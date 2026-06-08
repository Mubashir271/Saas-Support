import { CohereClient } from 'cohere-ai';
import { env } from '../config/env';

const cohere = new CohereClient({ token: env.COHERE_API_KEY });

const BATCH_SIZE = 96;

function extractEmbeddings(embeddings: unknown): number[][] {
  // Cohere v7: when embeddingTypes=['float'] is set, returns { float: number[][] }
  // Without embeddingTypes, returns number[][] directly
  if (Array.isArray(embeddings)) {
    return embeddings as number[][];
  }
  if (embeddings && typeof embeddings === 'object' && 'float' in embeddings) {
    return (embeddings as { float: number[][] }).float;
  }
  throw new Error(`Unexpected Cohere embed response format: ${JSON.stringify(embeddings)?.slice(0, 100)}`);
}

export async function embedDocuments(texts: string[]): Promise<number[][]> {
  const results: number[][] = [];

  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);
    const response = await cohere.embed({
      texts: batch,
      model: 'embed-english-v3.0',
      inputType: 'search_document',
    });
    results.push(...extractEmbeddings(response.embeddings));
  }

  return results;
}

export async function embedQuery(text: string): Promise<number[]> {
  const response = await cohere.embed({
    texts: [text],
    model: 'embed-english-v3.0',
    inputType: 'search_query',
  });

  return extractEmbeddings(response.embeddings)[0];
}
