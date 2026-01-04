'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Globe } from 'lucide-react';

interface BrightDataWebScrapeProps {
  onWebProcessed: (data: { id: number; title: string; summary: string }) => void;
}

export function BrightDataWebScrape({ onWebProcessed }: BrightDataWebScrapeProps) {
  const router = useRouter();
  const [url, setUrl] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [currentSnapshotId, setCurrentSnapshotId] = useState<string | null>(null);
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Clean up polling on unmount
  useEffect(() => {
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, []);

  // Poll for note ID every second and redirect when ready
  useEffect(() => {
    if (!currentSnapshotId) return;

    // Clear any existing interval
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
    }

    // Start polling for note ID
    pollingIntervalRef.current = setInterval(async () => {
      try {
        const response = await fetch(`/api/brightdata-note/${currentSnapshotId}`);
        const data = await response.json();
        console.log('Polling note ID response:', data);

        if (data.ready && data.noteId) {
          // Note is ready! Stop polling and redirect
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current);
            pollingIntervalRef.current = null;
          }

          // Call the callback to update parent and redirect
          onWebProcessed({
            id: data.noteId,
            title: '', // Will be loaded from the note page
            summary: '', // Will be loaded from the note page
          });
        }
      } catch (err) {
        console.error('Error polling note ID:', err);
      }
    }, 1000); // Poll every second

    // Cleanup on unmount or when snapshotId changes
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
    };
  }, [currentSnapshotId, onWebProcessed]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) {
      setError('Please enter a URL');
      return;
    }

    setError('');
    setSuccess('');
    setIsProcessing(true);

    // Clear any existing polling
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
    }
    setCurrentSnapshotId(null);

    try {
      const response = await fetch('/api/process-web-brightdata', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url: url.trim() }),
      });

      const data = await response.json();

      console.log('data = ', data)

      if (!response.ok) {
        throw new Error(data.error || 'Failed to trigger Bright Data scraping');
      }

      const snapshotId = data.snapshotId;
      if (snapshotId) {
        setCurrentSnapshotId(snapshotId);
        setSuccess(`Scraping job triggered! Polling status every second with snapshot ID: ${snapshotId}`);
      } else {
        setSuccess(`Scraping job triggered! ${data.note || 'Processing is asynchronous.'}`);
      }
      setUrl('');

      // Note: Since processing is async, we can't immediately call onWebProcessed
      // The webhook will handle storing the data when it's ready
      // User will need to refresh or we could implement polling
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Globe className="h-5 w-5" />
          Scrape Web Page (Bright Data)
        </CardTitle>
        <CardDescription>
          Enter a URL to scrape content using Bright Data
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex gap-2">
            <Input
              type="url"
              placeholder="https://example.com/article"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              disabled={isProcessing}
              required
            />
            <Button type="submit" disabled={isProcessing || !url.trim()}>
              {isProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Triggering...
                </>
              ) : (
                'Scrape'
              )}
            </Button>
          </div>
          {error && (
            <p className="text-sm text-destructive">{error}</p>
          )}
          {success && (
            <p className="text-sm text-green-600">{success}</p>
          )}
          <p className="text-xs text-muted-foreground">
            Note: Processing is asynchronous. The webhook will process the data when scraping is complete. Check server logs for webhook updates.
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
