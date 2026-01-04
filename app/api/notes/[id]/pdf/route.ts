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

    // Get the note to check if it's a PDF and get file_url
    const notes = await sql`
      SELECT source_type, file_url
      FROM notes
      WHERE id = ${noteId}
    `;

    if (notes.length === 0 || notes[0].source_type !== 'pdf') {
      return NextResponse.json(
        { error: 'Note not found or is not a PDF' },
        { status: 404 }
      );
    }

    const fileUrl = notes[0].file_url;

    // If we have a file_url (from UploadThing), proxy it or redirect
    if (fileUrl) {
      try {
        // Fetch the file from UploadThing and return it
        const response = await fetch(fileUrl);
        if (!response.ok) {
          throw new Error('Failed to fetch PDF from UploadThing');
        }
        const blob = await response.blob();

        return new NextResponse(blob, {
          headers: {
            'Content-Type': 'application/pdf',
            'Content-Disposition': 'inline; filename="document.pdf"',
          },
        });
      } catch (error) {
        console.error('Error fetching PDF from UploadThing:', error);
        // Fall through to demo.pdf fallback
      }
    }

    // Fallback: serve demo.pdf if no file_url is stored
    const fs = await import('fs/promises');
    const path = await import('path');

    try {
      const pdfPath = path.join(process.cwd(), 'public', 'demo.pdf');
      const pdfBuffer = await fs.readFile(pdfPath);

      return new NextResponse(pdfBuffer, {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': 'inline; filename="document.pdf"',
        },
      });
    } catch (error) {
      // If demo.pdf doesn't exist, return 404
      return NextResponse.json(
        { error: 'PDF file not found' },
        { status: 404 }
      );
    }
  } catch (error: any) {
    console.error('Error fetching PDF:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch PDF' },
      { status: 500 }
    );
  }
}

