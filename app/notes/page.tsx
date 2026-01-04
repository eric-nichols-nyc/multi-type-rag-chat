'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FileText } from 'lucide-react';
import { YoutubeVideoUpload } from '@/components/youtube-video-upload';
import { PdfUpload } from '@/components/pdf-upload';
import { TextPaste } from '@/components/text-paste';
import { WebScrape } from '@/components/web-scrape';
import { BrightDataWebScrape } from '@/components/brightdata-web-scrape';

interface Note {
  id: number;
  title: string;
  content: string;
  tags: string[];
  source_id: string | null;
  source_type: string | null;
  summary: string | null;
  created_at: string;
  updated_at: string;
}

type UploadType = 'youtube' | 'pdf' | 'text' | 'web' | 'web-brightdata' | null;

export default function NotesPage() {
  const router = useRouter();
  const [notes, setNotes] = useState<Note[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [uploadType, setUploadType] = useState<UploadType>(null);

  useEffect(() => {
    fetchNotes(selectedTag || undefined);
  }, [selectedTag]);

  const fetchNotes = async (tag?: string) => {
    setIsLoading(true);
    try {
      const url = tag ? `/api/notes?tag=${encodeURIComponent(tag)}` : '/api/notes';
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        setNotes(data);
      }
    } catch (error) {
      console.error('Error fetching notes:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleProcessed = (data: { id: number; title: string; summary: string }) => {
    setUploadType(null);
    fetchNotes(selectedTag || undefined);
    router.push(`/notes/${data.id}`);
  };

  // Get all unique tags from notes
  const allTags = Array.from(
    new Set(notes.flatMap((note) => note.tags || []))
  ).sort();

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <main className="min-h-screen bg-background">
      <div className="container mx-auto py-8 px-4">
        <div className="mb-8">
          <div className="mb-4">
            <h1 className="text-4xl font-bold mb-2">Notes</h1>
            <p className="text-muted-foreground">
              Create and manage your notes from YouTube videos, PDF documents, web pages, or pasted text
            </p>
          </div>

          {/* Tag Filter */}
          <div className="flex gap-2 flex-wrap mb-6">
            <Button
              variant={selectedTag === null ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelectedTag(null)}
            >
              All
            </Button>
            {allTags.map((tag) => (
              <Button
                key={tag}
                variant={selectedTag === tag ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedTag(tag)}
              >
                {tag}
              </Button>
            ))}
          </div>

          {/* Add Content Section */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Add New Content</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2 flex-wrap">
                <Button
                  variant={uploadType === 'youtube' ? 'default' : 'outline'}
                  onClick={() => setUploadType(uploadType === 'youtube' ? null : 'youtube')}
                >
                  Add YouTube Video
                </Button>
                <Button
                  variant={uploadType === 'pdf' ? 'default' : 'outline'}
                  onClick={() => setUploadType(uploadType === 'pdf' ? null : 'pdf')}
                >
                  Upload PDF
                </Button>
                <Button
                  variant={uploadType === 'web' ? 'default' : 'outline'}
                  onClick={() => setUploadType(uploadType === 'web' ? null : 'web')}
                >
                  Scrape Web Page with Firecrawl
                </Button>
                <Button
                  variant={uploadType === 'text' ? 'default' : 'outline'}
                  onClick={() => setUploadType(uploadType === 'text' ? null : 'text')}
                >
                  Paste Text
                </Button>
                <Button
                  variant={uploadType === 'web-brightdata' ? 'default' : 'outline'}
                  onClick={() => setUploadType(uploadType === 'web-brightdata' ? null : 'web-brightdata')}
                >
                  Scrape with Bright Data
                </Button>
              </div>

              {uploadType === 'youtube' && (
                <div className="mt-4">
                  <YoutubeVideoUpload onVideoProcessed={handleProcessed} />
                </div>
              )}

              {uploadType === 'pdf' && (
                <div className="mt-4">
                  <PdfUpload onPdfProcessed={handleProcessed} />
                </div>
              )}

              {uploadType === 'web' && (
                <div className="mt-4">
                  <WebScrape onWebProcessed={handleProcessed} />
                </div>
              )}

              {uploadType === 'text' && (
                <div className="mt-4">
                  <TextPaste onTextProcessed={handleProcessed} />
                </div>
              )}

              {uploadType === 'web-brightdata' && (
                <div className="mt-4">
                  <BrightDataWebScrape onWebProcessed={handleProcessed} />
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {isLoading ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Loading notes...</p>
          </div>
        ) : notes.length === 0 ? (
          <Card className="text-center py-12">
            <CardContent>
              <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="text-muted-foreground">
                No notes yet. Add a YouTube video, upload a PDF, scrape a web page, or paste text to get started!
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {notes.map((note) => (
              <Card
                key={note.id}
                className="cursor-pointer hover:shadow-lg transition-shadow"
                onClick={() => router.push(`/notes/${note.id}`)}
              >
                <CardHeader>
                  <CardTitle className="line-clamp-2">{note.title}</CardTitle>
                  <div className="flex items-center gap-2 mt-1">
                    <p className="text-xs text-muted-foreground">
                      {formatDate(note.updated_at)}
                    </p>
                    {note.tags && note.tags.length > 0 && (
                      <div className="flex gap-1 flex-wrap">
                        {note.tags.map((tag) => (
                          <span
                            key={tag}
                            className="text-xs px-2 py-0.5 bg-muted rounded"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground line-clamp-3">
                    {note.summary || note.content}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}