import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { chunkText } from '@/lib/youtube';
import { storeChunkWithEmbedding } from '@/lib/embeddings';
import { ChatOpenAI } from '@langchain/openai';
import { createSummaryPrompt } from '@/lib/ai/prompts';
import { setNoteId } from '@/lib/brightdata-note-mapping';
import { getSnapshotId } from '@/lib/brightdata-url-mapping';
import crypto from 'crypto';

export const runtime = 'nodejs';

function extractTitleFromUrl(url: string): string {
  try {
    const urlObj = new URL(url);
    // Get domain name
    const hostname = urlObj.hostname.replace('www.', '');
    // Capitalize first letter
    return hostname.charAt(0).toUpperCase() + hostname.slice(1);
  } catch {
    return 'Web Page';
  }
}

export async function POST(req: NextRequest) {
  try {
    // Parse the webhook payload from Bright Data
    const payload = await req.json();

    console.log('=== Bright Data Webhook Received ===');
    console.log('Full Payload:', JSON.stringify(payload, null, 2));
    console.log('Payload keys:', Object.keys(payload));
    console.log('===================================');

    // Check if this is a status update (not the actual data)
    if (payload.status && payload.snapshot_id) {
      console.log('Status update received:', payload.status, 'for snapshot:', payload.snapshot_id);

      // If status is "done", fetch the actual results from Bright Data
      if (payload.status === 'done') {
        const snapshotId = payload.snapshot_id;
        const apiKey = process.env.BRIGHT_DATA_API_KEY;

        if (!apiKey) {
          console.error('ERROR: BRIGHT_DATA_API_KEY not configured');
          return NextResponse.json({
            received: true,
            error: 'API key not configured'
          });
        }

        try {
          console.log(`Fetching results for snapshot: ${snapshotId}`);
          const resultRes = await fetch(
            `https://api.brightdata.com/datasets/v3/snapshot/${snapshotId}?format=json`,
            {
              headers: {
                Authorization: `Bearer ${apiKey}`,
              },
            }
          );

          if (!resultRes.ok) {
            const errorText = await resultRes.text();
            console.error('Error fetching results from Bright Data:', errorText);
            return NextResponse.json({
              received: true,
              error: 'Failed to fetch results'
            });
          }

          const resultData = await resultRes.json();
          console.log('Fetched results. Data type:', Array.isArray(resultData) ? 'array' : typeof resultData);
          console.log('Result data length:', Array.isArray(resultData) ? resultData.length : 'N/A');

          // Process the results (should be an array of scraped pages)
          if (Array.isArray(resultData) && resultData.length > 0) {
            // Process the first result (or all if needed)
            const scrapedData = resultData[0];
            console.log('Processing scraped data. Keys:', Object.keys(scrapedData));

            // Extract URL and content from scraped data
            const url = scrapedData.input?.url || scrapedData.url || '';
            const content = scrapedData.markdown || scrapedData.text || scrapedData.content || '';
            const title = scrapedData.page_title || scrapedData.title || '';

            if (!url) {
              console.error('ERROR: No URL found in scraped data');
              return NextResponse.json({
                received: true,
                error: 'No URL found in scraped data'
              });
            }

            if (!content || content.trim().length === 0) {
              console.error('ERROR: No content found in scraped data');
              return NextResponse.json({
                received: true,
                error: 'No content found in scraped data'
              });
            }

            // Continue with processing (validate URL, check for existing, store, etc.)
            // This will be handled in the code below
            // For now, we'll process it inline here
            return await processScrapedData(url, content, title, snapshotId);
          } else {
            console.error('ERROR: Result data is not an array or is empty');
            return NextResponse.json({
              received: true,
              error: 'Invalid result data format'
            });
          }
        } catch (error: any) {
          console.error('Error fetching results:', error?.message || error);
          return NextResponse.json({
            received: true,
            error: 'Failed to fetch results'
          });
        }
      } else {
        // Status is not "done", just acknowledge
        console.log(`Status is "${payload.status}", waiting for completion...`);
        return NextResponse.json({
          received: true,
          message: `Status: ${payload.status}`,
          snapshot_id: payload.snapshot_id
        });
      }
    }

    // If payload has direct data (fallback for direct webhook delivery)
    // Extract URL and content from payload
    const url = payload.url || payload.target_url || payload.input?.url || '';
    if (!url) {
      console.error('ERROR: No URL found in payload');
      return NextResponse.json({
        received: true,
        error: 'No URL found in payload'
      });
    }

    // Extract content - prefer markdown, then text, then content
    const content = payload.markdown || payload.text || payload.content || '';
    if (!content || content.trim().length === 0) {
      console.error('ERROR: No content found in payload');
      return NextResponse.json({
        received: true,
        error: 'No content found in payload'
      });
    }

    const title = payload.page_title || payload.title || '';
    const snapshotId = payload.snapshot_id || payload.delivery_id || null;

    // Process the data
    return await processScrapedData(url, content, title, snapshotId);
  } catch (error: any) {
    console.error('Error processing Bright Data webhook:', error);
    console.error('Error stack:', error.stack);
    // Still return 200 to prevent Bright Data from retrying
    return NextResponse.json({
      received: true,
      error: error.message
    });
  }
}

async function processScrapedData(
  url: string,
  content: string,
  title: string,
  snapshotId: string | null
) {
  try {

    // Validate URL format
    let validUrl: string;
    try {
      const urlObj = new URL(url.trim());
      if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') {
        console.error('ERROR: Invalid URL protocol');
        return NextResponse.json({
          received: true,
          error: 'URL must use http:// or https:// protocol'
        });
      }
      validUrl = urlObj.toString();
    } catch {
      console.error('ERROR: Invalid URL format');
      return NextResponse.json({
        received: true,
        error: 'Invalid URL format'
      });
    }

    // Generate web page ID from URL hash (same as process-web route)
    const urlHash = crypto.createHash('sha256').update(validUrl).digest('hex');
    const webId = urlHash.substring(0, 16);

    // Check if URL already exists
    const existingNote = await sql`
      SELECT * FROM notes
      WHERE source_id = ${webId}
      AND (source_type = 'web-brightdata' OR 'web' = ANY(tags))
    `;

    if (existingNote.length > 0) {
      console.log('URL already processed, returning existing note');
      const existingNoteId = existingNote[0].id;

      // Still try to map snapshot_id to note_id for redirect
      const mappedSnapshotId = snapshotId || getSnapshotId(validUrl);
      if (mappedSnapshotId) {
        setNoteId(mappedSnapshotId, existingNoteId);
        console.log(`Stored mapping: snapshot_id ${mappedSnapshotId} -> existing note_id ${existingNoteId}`);
      }

      return NextResponse.json({
        received: true,
        id: existingNoteId,
        title: existingNote[0].title,
        summary: existingNote[0].summary,
        message: 'URL already processed',
      });
    }

    // Generate title from URL or use provided title
    const finalTitle = title || extractTitleFromUrl(validUrl);

    // Generate summary using LangChain
    const llm = new ChatOpenAI({
      modelName: 'gpt-4-turbo-preview',
      temperature: 0.3,
    });

    const summaryPrompt = createSummaryPrompt(content);
    const summaryResponse = await llm.invoke(summaryPrompt);
    const summary = summaryResponse.content.toString();

    // Store as note with web tag and brightdata source type
    const result = await sql`
      INSERT INTO notes (title, content, tags, source_id, source_type, summary)
      VALUES (${finalTitle}, ${content}, ARRAY['web']::TEXT[], ${webId}, 'web-brightdata', ${summary})
      RETURNING id, title, content, tags, source_id, source_type, summary, created_at, updated_at
    `;

    const noteId = result[0].id;
    console.log('Note created with ID:', noteId);

    // Map snapshot_id to note_id for redirect
    const mappedSnapshotId = snapshotId || getSnapshotId(validUrl);
    if (mappedSnapshotId) {
      setNoteId(mappedSnapshotId, noteId);
      console.log(`Stored mapping: snapshot_id ${mappedSnapshotId} -> note_id ${noteId}`);
    } else {
      console.warn(`Could not find snapshot_id for URL: ${validUrl}`);
    }

    // Chunk the content
    const chunks = chunkText(content, 1000, 200);
    console.log('Created', chunks.length, 'chunks');

    // Store chunks with embeddings
    for (let i = 0; i < chunks.length; i++) {
      await storeChunkWithEmbedding(noteId, chunks[i], i);
    }

    console.log('Webhook processed successfully. Note ID:', noteId);

    // Return 200 OK to acknowledge receipt
    return NextResponse.json({
      received: true,
      id: noteId,
      title: result[0].title,
      summary,
      chunksProcessed: chunks.length,
      message: 'Web page processed and stored successfully'
    });
  } catch (error: any) {
    console.error('Error processing scraped data:', error);
    console.error('Error stack:', error.stack);
    return NextResponse.json({
      received: true,
      error: error.message
    });
  }
}

