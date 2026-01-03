import { NextRequest, NextResponse } from 'next/server';
import { getYouTubeTranscript, getYouTubeTranscriptWithTimestamps, extractVideoId, chunkText, getYouTubeVideoTitle } from '@/lib/youtube';
import { sql } from '@/lib/db';
import { storeChunkWithEmbedding } from '@/lib/embeddings';
import { ChatOpenAI } from '@langchain/openai';
import { createSummaryPrompt } from '@/lib/ai/prompts';

export async function POST(req: NextRequest) {
  try {
    const { videoUrl } = await req.json();

    if (!videoUrl) {
      return NextResponse.json(
        { error: 'Video URL is required' },
        { status: 400 }
      );
    }

    const videoId = extractVideoId(videoUrl);
    if (!videoId) {
      return NextResponse.json(
        { error: 'Invalid YouTube URL' },
        { status: 400 }
      );
    }

    // Check if video already exists (by source_id and source_type)
    const existingNote = await sql`
      SELECT * FROM notes
      WHERE source_id = ${videoId}
      AND (source_type = 'youtube' OR 'youtube' = ANY(tags))
    `;

    if (existingNote.length > 0) {
      return NextResponse.json({
        id: existingNote[0].id,
        title: existingNote[0].title,
        summary: existingNote[0].summary,
        message: 'Video already processed',
      });
    }

    // Fetch video title and transcript in parallel
    const [title, transcript, transcriptSegments] = await Promise.all([
      getYouTubeVideoTitle(videoUrl),
      getYouTubeTranscript(videoUrl),
      getYouTubeTranscriptWithTimestamps(videoUrl),
    ]);

    // Generate summary using LangChain
    const llm = new ChatOpenAI({
      modelName: 'gpt-4-turbo-preview',
      temperature: 0.3,
    });

    const summaryPrompt = createSummaryPrompt(transcript);

    const summaryResponse = await llm.invoke(summaryPrompt);
    const summary = summaryResponse.content.toString();

    // Store as note with youtube tag
    const result = await sql`
      INSERT INTO notes (title, content, tags, source_id, source_type, summary)
      VALUES (${title}, ${transcript}, ARRAY['youtube']::TEXT[], ${videoId}, 'youtube', ${summary})
      RETURNING id, title, content, tags, source_id, source_type, summary, created_at, updated_at
    `;

    const noteId = result[0].id;

    // Store transcript segments with timestamps (for display purposes)
    for (let i = 0; i < transcriptSegments.length; i++) {
      const segment = transcriptSegments[i];
      await sql`
        INSERT INTO transcript_segments (note_id, text, start_time, duration, segment_index)
        VALUES (${noteId}, ${segment.text}, ${segment.offset}, ${segment.duration}, ${i})
      `;
    }

    // Chunk the transcript for semantic search (no timestamps needed)
    const chunks = chunkText(transcript, 1000, 200);

    // Store chunks with embeddings (for semantic search)
    for (let i = 0; i < chunks.length; i++) {
      await storeChunkWithEmbedding(noteId, chunks[i], i);
    }

    return NextResponse.json({
      id: noteId,
      title: result[0].title,
      summary,
      chunksProcessed: chunks.length,
      segmentsProcessed: transcriptSegments.length,
      message: 'Video processed successfully',
    });
  } catch (error: any) {
    console.error('Error processing video:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to process video' },
      { status: 500 }
    );
  }
}
