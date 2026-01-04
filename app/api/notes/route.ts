import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { chunkText } from '@/lib/youtube';
import { storeChunkWithEmbedding } from '@/lib/embeddings';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const tag = searchParams.get('tag');

    let notes;
    if (tag) {
      // Filter by tag
      notes = await sql`
        SELECT id, title, content, tags, source_id, source_type, summary, file_url, created_at, updated_at
        FROM notes
        WHERE ${tag} = ANY(tags)
        ORDER BY updated_at DESC
      `;
    } else {
      // Get all notes
      notes = await sql`
        SELECT id, title, content, tags, source_id, source_type, summary, file_url, created_at, updated_at
        FROM notes
        ORDER BY updated_at DESC
      `;
    }

    return NextResponse.json(notes);
  } catch (error: any) {
    console.error('Error fetching notes:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch notes' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { title, content, tags = [] } = await req.json();

    if (!title || !content) {
      return NextResponse.json(
        { error: 'Title and content are required' },
        { status: 400 }
      );
    }

    // Ensure tags is an array
    const tagsArray = Array.isArray(tags) ? tags : tags.split(',').map((t: string) => t.trim()).filter(Boolean);

    const result = await sql`
      INSERT INTO notes (title, content, tags)
      VALUES (${title}, ${content}, ${tagsArray}::TEXT[])
      RETURNING id, title, content, tags, source_id, source_type, summary, created_at, updated_at
    `;

    const noteId = result[0].id;

    // Chunk the note content and store with embeddings
    const chunks = chunkText(content, 1000, 200);
    for (let i = 0; i < chunks.length; i++) {
      await storeChunkWithEmbedding(noteId, chunks[i], i);
    }

    return NextResponse.json(
      { ...result[0], chunksProcessed: chunks.length },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Error creating note:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to create note' },
      { status: 500 }
    );
  }
}

