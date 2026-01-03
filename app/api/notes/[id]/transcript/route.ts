import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const noteId = parseInt(params.id);

    if (isNaN(noteId)) {
      return NextResponse.json(
        { error: 'Invalid note ID' },
        { status: 400 }
      );
    }

    // Get transcript segments for this note
    const segments = await sql`
      SELECT id, note_id, text, start_time, duration, segment_index, created_at
      FROM transcript_segments
      WHERE note_id = ${noteId}
      ORDER BY segment_index ASC
    `;

    return NextResponse.json({ segments });
  } catch (error: any) {
    console.error('Error fetching transcript segments:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch transcript segments' },
      { status: 500 }
    );
  }
}
