'use client';

import { useState } from 'react';
import { VideoUpload } from '@/components/video-upload';
import { VideoList } from '@/components/video-list';
import { ChatInterface } from '@/components/chat-interface';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function Home() {
  const [selectedVideo, setSelectedVideo] = useState<{
    noteId: number;
    summary: string;
  } | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const handleVideoProcessed = (data: { id: number; title: string; summary: string }) => {
    setSelectedVideo({
      noteId: data.id,
      summary: data.summary || '',
    });
    setRefreshTrigger((prev) => prev + 1);
  };

  const handleSelectVideo = (noteId: number, summary: string) => {
    setSelectedVideo({ noteId, summary });
  };

  return (
    <main className="min-h-screen bg-background">
      <div className="container mx-auto py-8 px-4">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2">YouTube RAG Chatbot</h1>
          <p className="text-muted-foreground">
            Add YouTube videos and chat with their transcripts using AI
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Left Column */}
          <div className="space-y-6">
            <VideoUpload onVideoProcessed={handleVideoProcessed} />
            <VideoList
              onSelectVideo={handleSelectVideo}
              refreshTrigger={refreshTrigger}
            />
          </div>

          {/* Right Column - Chat */}
          <div>
            {selectedVideo ? (
              <Card>
                <CardHeader>
                  <CardTitle>Chat with Video</CardTitle>
                </CardHeader>
                <CardContent>
                  <ChatInterface
                    noteId={selectedVideo.noteId}
                    summary={selectedVideo.summary}
                  />
                </CardContent>
              </Card>
            ) : (
              <Card className="h-full flex items-center justify-center">
                <CardContent className="text-center py-12">
                  <p className="text-muted-foreground">
                    Select or add a video to start chatting
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
