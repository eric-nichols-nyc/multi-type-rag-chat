import { NextRequest, NextResponse } from 'next/server';
import { getNoteId } from '@/lib/brightdata-note-mapping';

export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  { params }: { params: { snapshotId: string } }
) {
  try {
    const snapshotId = params.snapshotId;

    if (!snapshotId) {
      return NextResponse.json(
        { error: 'Snapshot ID is required' },
        { status: 400 }
      );
    }

    const noteId = getNoteId(snapshotId);

    if (!noteId) {
      return NextResponse.json({
        snapshotId,
        noteId: null,
        ready: false,
        message: 'Note not ready yet. Webhook may still be processing.',
      });
    }

    return NextResponse.json({
      snapshotId,
      noteId,
      ready: true,
      message: 'Note is ready',
    });
  } catch (error: any) {
    console.error('Error retrieving note ID:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to retrieve note ID' },
      { status: 500 }
    );
  }
}

