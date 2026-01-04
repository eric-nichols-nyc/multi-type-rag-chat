'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, FileText } from 'lucide-react';
import { UploadButton } from '@uploadthing/react';
import type { OurFileRouter } from '@/app/api/uploadthing/core';

interface PdfUploadProps {
  onPdfProcessed: (data: { id: number; title: string; summary: string }) => void;
}

export function PdfUpload({ onPdfProcessed }: PdfUploadProps) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');

  const handleUploadComplete = async (res: { url: string; name: string }[]) => {
    if (!res || res.length === 0) {
      setError('Upload failed');
      return;
    }

    const uploadedFile = res[0];
    setError('');
    setIsProcessing(true);

    try {
      // Download the file from UploadThing URL and process it
      const fileResponse = await fetch(uploadedFile.url);
      const fileBlob = await fileResponse.blob();
      const file = new File([fileBlob], uploadedFile.name, { type: 'application/pdf' });

      const formData = new FormData();
      formData.append('file', file);

      // Include the UploadThing URL in the form data
      formData.append('fileUrl', uploadedFile.url);

      const response = await fetch('/api/process-pdf', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to process PDF');
      }

      onPdfProcessed({
        id: data.id,
        title: data.title,
        summary: data.summary,
      });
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
          <FileText className="h-5 w-5" />
          Upload PDF Document
        </CardTitle>
        <CardDescription>
          Upload a PDF file to extract text and create a note
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <UploadButton<OurFileRouter>
            endpoint="pdfUploader"
            onClientUploadComplete={handleUploadComplete}
            onUploadError={(error: Error) => {
              setError(`Upload failed: ${error.message}`);
            }}
            onUploadBegin={(name) => {
              setIsProcessing(true);
              setError('');
            }}
          />
          {isProcessing && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Uploading and processing PDF...</span>
            </div>
          )}
          {error && (
            <p className="text-sm text-destructive">{error}</p>
          )}
          <p className="text-xs text-muted-foreground">
            Note: This may take a minute to extract text and generate embeddings.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
