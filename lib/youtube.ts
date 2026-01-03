import { YoutubeTranscript } from 'youtube-transcript-plus';

export interface TranscriptSegment {
  text: string;
  offset: number;
  duration: number;
}

export async function getYouTubeTranscript(videoUrl: string): Promise<string> {
  try {
    // Extract video ID from URL
    const videoId = extractVideoId(videoUrl);

    if (!videoId) {
      throw new Error('Invalid YouTube URL');
    }

    // Fetch transcript
    const transcript = await YoutubeTranscript.fetchTranscript(videoId);

    // Combine all text segments
    const fullTranscript = transcript
      .map((segment: any) => segment.text)
      .join(' ');

    return fullTranscript;
  } catch (error) {
    console.error('Error fetching transcript:', error);
    throw new Error('Failed to fetch YouTube transcript. Make sure the video has captions available.');
  }
}

export async function getYouTubeTranscriptWithTimestamps(videoUrl: string): Promise<TranscriptSegment[]> {
  try {
    // Extract video ID from URL
    const videoId = extractVideoId(videoUrl);

    if (!videoId) {
      throw new Error('Invalid YouTube URL');
    }

    // Fetch transcript with timestamps
    const transcript = await YoutubeTranscript.fetchTranscript(videoId);

    // Convert to TranscriptSegment format (offset is in ms, convert to seconds)
    return transcript.map((segment: any) => ({
      text: segment.text,
      offset: segment.offset / 1000, // Convert ms to seconds
      duration: segment.duration / 1000, // Convert ms to seconds
    }));
  } catch (error) {
    console.error('Error fetching transcript:', error);
    throw new Error('Failed to fetch YouTube transcript. Make sure the video has captions available.');
  }
}

export function extractVideoId(url: string): string | null {
  // Handle various YouTube URL formats
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
    /^([a-zA-Z0-9_-]{11})$/ // Direct video ID
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }

  return null;
}

export async function getYouTubeVideoTitle(videoUrl: string): Promise<string> {
  try {
    const videoId = extractVideoId(videoUrl);
    if (!videoId) {
      throw new Error('Invalid YouTube URL');
    }

    // Use oEmbed API to get video title (no API key required)
    const oEmbedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(videoUrl)}&format=json`;
    const response = await fetch(oEmbedUrl);

    if (!response.ok) {
      throw new Error('Failed to fetch video metadata');
    }

    const data = await response.json();
    return data.title || videoUrl; // Fallback to URL if title not found
  } catch (error) {
    console.error('Error fetching YouTube video title:', error);
    // Fallback to video URL if we can't get the title
    return videoUrl;
  }
}

export function chunkText(text: string, chunkSize: number = 1000, overlap: number = 200): string[] {
  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    const end = Math.min(start + chunkSize, text.length);
    chunks.push(text.slice(start, end));
    start += chunkSize - overlap;
  }

  return chunks;
}

