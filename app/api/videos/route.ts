import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function GET() {
  try {
    // Get all notes with youtube tag
    const videos = await sql`
      SELECT id, title, content, tags, source_id, source_type, summary, created_at, updated_at
      FROM notes
      WHERE source_type = 'youtube' OR 'youtube' = ANY(tags)
      ORDER BY created_at DESC
    `;

    return NextResponse.json({ videos });
  } catch (error: any) {
    console.error('Error fetching videos:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch videos' },
      { status: 500 }
    );
  }
}
