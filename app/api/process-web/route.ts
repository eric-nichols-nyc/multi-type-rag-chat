import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { chunkText } from '@/lib/youtube';
import { storeChunkWithEmbedding } from '@/lib/embeddings';
import { ChatOpenAI } from '@langchain/openai';
import { createSummaryPrompt } from '@/lib/ai/prompts';
import crypto from 'crypto';
import Firecrawl from '@mendable/firecrawl-js';

export const runtime = 'nodejs';

async function scrapeWebsite(url: string): Promise<string> {
  const apiKey = process.env.FIRECRAWL_API_KEY;

  if (!apiKey) {
    throw new Error(
      'FireCrawl API key is not configured. Please set FIRECRAWL_API_KEY environment variable.'
    );
  }

  try {
    const app = new Firecrawl({ apiKey });

    // Scrape the website and get markdown content
    const scrapeResult = await app.scrape(url, {
      formats: ['markdown'],
    });

    if (!scrapeResult.markdown || scrapeResult.markdown.trim().length === 0) {
      throw new Error(
        'Failed to extract content from the website. The page may be empty or inaccessible.'
      );
    }

    return scrapeResult.markdown;
  } catch (error) {
    console.error('Error scraping website:', error);
    if (error instanceof Error) {
      // Provide more helpful error messages
      if (error.message.includes('API key')) {
        throw new Error('FireCrawl API key is invalid or missing.');
      }
      if (error.message.includes('timeout') || error.message.includes('ETIMEDOUT')) {
        throw new Error('Request timed out. The website may be slow or unreachable.');
      }
      if (error.message.includes('404') || error.message.includes('not found')) {
        throw new Error('Website not found. Please check the URL.');
      }
      throw new Error(`Failed to scrape website: ${error.message}`);
    }
    throw new Error('Failed to scrape website. Please try again later.');
  }
}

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
    const { url } = await req.json();

    if (!url || typeof url !== 'string' || url.trim().length === 0) {
      return NextResponse.json(
        { error: 'URL is required' },
        { status: 400 }
      );
    }

    // Validate URL format
    let validUrl: string;
    try {
      const urlObj = new URL(url.trim());
      if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') {
        return NextResponse.json(
          { error: 'URL must use http:// or https:// protocol' },
          { status: 400 }
        );
      }
      validUrl = urlObj.toString();
    } catch {
      return NextResponse.json(
        { error: 'Invalid URL format' },
        { status: 400 }
      );
    }

    // Generate web page ID from URL hash
    const urlHash = crypto.createHash('sha256').update(validUrl).digest('hex');
    const webId = urlHash.substring(0, 16);

    // Check if URL already exists
    const existingNote = await sql`
      SELECT * FROM notes
      WHERE source_id = ${webId}
      AND (source_type = 'web' OR 'web' = ANY(tags))
    `;

    if (existingNote.length > 0) {
      return NextResponse.json({
        id: existingNote[0].id,
        title: existingNote[0].title,
        summary: existingNote[0].summary,
        message: 'URL already processed',
      });
    }

    // Scrape the website
    const markdownContent = await scrapeWebsite(validUrl);

    if (!markdownContent || markdownContent.trim().length === 0) {
      return NextResponse.json(
        { error: 'Could not extract content from the website' },
        { status: 400 }
      );
    }

    // Generate title from URL
    const title = extractTitleFromUrl(validUrl);

    // Generate summary using LangChain
    const llm = new ChatOpenAI({
      modelName: 'gpt-4-turbo-preview',
      temperature: 0.3,
    });

    const summaryPrompt = createSummaryPrompt(markdownContent);
    const summaryResponse = await llm.invoke(summaryPrompt);
    const summary = summaryResponse.content.toString();

    // Store as note with web tag
    const result = await sql`
      INSERT INTO notes (title, content, tags, source_id, source_type, summary)
      VALUES (${title}, ${markdownContent}, ARRAY['web']::TEXT[], ${webId}, 'web', ${summary})
      RETURNING id, title, content, tags, source_id, source_type, summary, created_at, updated_at
    `;

    const noteId = result[0].id;

    // Chunk the markdown content
    const chunks = chunkText(markdownContent, 1000, 200);

    // Store chunks with embeddings
    for (let i = 0; i < chunks.length; i++) {
      await storeChunkWithEmbedding(noteId, chunks[i], i);
    }

    return NextResponse.json({
      id: noteId,
      title: result[0].title,
      summary,
      chunksProcessed: chunks.length,
      message: 'Web page processed successfully',
    });
  } catch (error: any) {
    console.error('Error processing web page:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to process web page' },
      { status: 500 }
    );
  }
}
