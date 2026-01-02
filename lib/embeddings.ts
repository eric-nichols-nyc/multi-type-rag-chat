import { OpenAIEmbeddings } from '@langchain/openai';
import { sql } from './db';

const embeddings = new OpenAIEmbeddings({
  openAIApiKey: process.env.OPENAI_API_KEY,
  modelName: 'text-embedding-3-small',
});

export async function generateEmbedding(text: string): Promise<number[]> {
  const embedding = await embeddings.embedQuery(text);
  return embedding;
}

export async function storeChunkWithEmbedding(
  noteId: number,
  content: string,
  chunkIndex: number
): Promise<void> {
  const embedding = await generateEmbedding(content);

  await sql`
    INSERT INTO note_chunks (note_id, content, embedding, chunk_index)
    VALUES (${noteId}, ${content}, ${JSON.stringify(embedding)}, ${chunkIndex})
  `;
}

export async function findSimilarChunks(
  query: string,
  noteId: number,
  limit: number = 5
): Promise<Array<{ content: string; similarity: number }>> {
  const queryEmbedding = await generateEmbedding(query);

  const results = await sql`
    SELECT
      content,
      1 - (embedding <=> ${JSON.stringify(queryEmbedding)}::vector) as similarity
    FROM note_chunks
    WHERE note_id = ${noteId}
    ORDER BY embedding <=> ${JSON.stringify(queryEmbedding)}::vector
    LIMIT ${limit}
  `;

  return results.map((row: any) => ({
    content: row.content,
    similarity: row.similarity,
  }));
}
