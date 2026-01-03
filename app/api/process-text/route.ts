import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { chunkText } from '@/lib/youtube';
import { storeChunkWithEmbedding } from '@/lib/embeddings';
import { ChatOpenAI } from '@langchain/openai';
import { createSummaryPrompt } from '@/lib/ai/prompts';
import crypto from 'crypto';

export async function POST(req: NextRequest) {
  try {
    const { text, title: providedTitle } = await req.json();

    if (!text || typeof text !== 'string' || !text.trim()) {
      return NextResponse.json(
        { error: 'Text content is required' },
        { status: 400 }
      );
    }

    const textContent = text.trim();

    // Generate text ID from content hash
    const textHash = crypto.createHash('sha256').update(textContent).digest('hex');
    const textId = textHash.substring(0, 16);

    // Check if text already exists (by content hash)
    const existingNote = await sql`
      SELECT * FROM notes
      WHERE source_id = ${textId}
      AND (source_type = 'text' OR 'text' = ANY(tags))
    `;

    if (existingNote.length > 0) {
      return NextResponse.json({
        id: existingNote[0].id,
        title: existingNote[0].title,
        summary: existingNote[0].summary,
        message: 'Text already processed',
      });
    }

    // Use provided title or generate from first line of text
    const title = providedTitle?.trim() ||
      textContent.split('\n')[0].slice(0, 100).trim() ||
      'Untitled Note';

    // Generate summary using LangChain
    const llm = new ChatOpenAI({
      modelName: 'gpt-4-turbo-preview',
      temperature: 0.3,
    });

    const summaryPrompt = createSummaryPrompt(textContent);
    const summaryResponse = await llm.invoke(summaryPrompt);
    const summary = summaryResponse.content.toString();

    // Store as note with text tag
    const result = await sql`
      INSERT INTO notes (title, content, tags, source_id, source_type, summary)
      VALUES (${title}, ${textContent}, ARRAY['text']::TEXT[], ${textId}, 'text', ${summary})
      RETURNING id, title, content, tags, source_id, source_type, summary, created_at, updated_at
    `;

    const noteId = result[0].id;

    // Chunk the text
    const chunks = chunkText(textContent, 1000, 200);

    // Store chunks with embeddings
    for (let i = 0; i < chunks.length; i++) {
      await storeChunkWithEmbedding(noteId, chunks[i], i);
    }

    return NextResponse.json({
      id: noteId,
      title: result[0].title,
      summary,
      chunksProcessed: chunks.length,
      message: 'Text processed successfully',
    });
  } catch (error: any) {
    console.error('Error processing text:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to process text' },
      { status: 500 }
    );
  }
}
