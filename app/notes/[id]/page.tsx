'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { NoteChatInterface } from '@/components/note-chat-interface';
import { ArrowLeft } from 'lucide-react';

// Dynamically import PdfViewer with SSR disabled
const PdfViewer = dynamic(() => import('@/components/pdf-viewer').then(mod => ({ default: mod.PdfViewer })), {
  ssr: false,
  loading: () => <div className="flex items-center justify-center h-full">Loading PDF viewer...</div>
});

// Dynamically import ReactMarkdown (only needed for non-PDF notes)
const ReactMarkdown = dynamic(() => import('react-markdown'), {
  ssr: false,
});

interface Note {
  id: number;
  title: string;
  content: string;
  summary: string | null;
  source_type: string | null;
  source_id: string | null;
  file_url: string | null;
  created_at: string;
  updated_at: string;
}

export default function NoteDetailPage() {
  const params = useParams();
  const router = useRouter();
  const noteId = params.id as string;
  const [note, setNote] = useState<Note | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (noteId) {
      fetchNote();
    }
  }, [noteId]);

  const fetchNote = async () => {
    try {
      const response = await fetch(`/api/notes/${noteId}`);
      if (response.ok) {
        const data = await response.json();
        setNote(data);
      } else {
        console.error('Failed to fetch note');
      }
    } catch (error) {
      console.error('Error fetching note:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (isLoading) {
    return (
      <main className="min-h-screen bg-background">
        <div className="container mx-auto py-8 px-4">
          <div className="text-center py-12">
            <p className="text-muted-foreground">Loading note...</p>
          </div>
        </div>
      </main>
    );
  }

  if (!note) {
    return (
      <main className="min-h-screen bg-background">
        <div className="container mx-auto py-8 px-4">
          <div className="text-center py-12">
            <p className="text-muted-foreground">Note not found</p>
            <Button
              onClick={() => router.push('/notes')}
              className="mt-4"
              variant="outline"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Notes
            </Button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background">
      <div className="container mx-auto py-8 px-4">
        <div className="mb-6">
          <Button
            onClick={() => router.push('/notes')}
            variant="ghost"
            className="mb-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Notes
          </Button>
        </div>

        <div className="grid gap-6 lg:grid-cols-2 h-[calc(100vh-180px)]">
          {/* Left: Note Content */}
          <div className="flex flex-col min-h-0">
            <Card className="flex-1 flex flex-col min-h-0">
              <CardHeader className="flex-shrink-0">
                <CardTitle className="text-2xl">{note.title}</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Updated: {formatDate(note.updated_at)}
                </p>
              </CardHeader>
              <CardContent className="flex-1 overflow-y-auto min-h-0 p-0">
                {note.source_type === 'pdf' ? (
                  <PdfViewer
                    height="100%"
                    fileUrl={note.file_url || `/api/notes/${note.id}/pdf`}
                  />
                ) : (
                  <div className="p-6 prose prose-sm max-w-none dark:prose-invert">
                    <ReactMarkdown>{note.summary || note.content}</ReactMarkdown>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right: Chat Interface */}
          <div className="flex flex-col min-h-0">
            <Card className="flex-1 flex flex-col min-h-0">
              <CardHeader className="flex-shrink-0">
                <CardTitle>Chat about this note</CardTitle>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col min-h-0 p-0">
                <NoteChatInterface noteId={note.id} />
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </main>
  );
}

