import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { chunkText } from '@/lib/youtube';
import { storeChunkWithEmbedding } from '@/lib/embeddings';
import { ChatOpenAI } from '@langchain/openai';
import { createSummaryPrompt } from '@/lib/ai/prompts';
import crypto from 'crypto';
import { promises as fs } from 'node:fs';
import { randomUUID } from 'crypto';
import PDFParser from 'pdf2json';

export const runtime = 'nodejs';

// Helper to extract text from a single text object
function extractTextFromTextObject(text: unknown): string | null {
  if (!text || typeof text !== 'object') {
    return null;
  }
  const textObj = text as any;
  const textValue = textObj.R || textObj.T || textObj.text || textObj.content || textObj.str;
  return textValue && typeof textValue === 'string' ? textValue : null;
}

// Helper to extract text from a page
function extractTextFromPage(page: any): string[] {
  const textParts: string[] = [];

  // Try page.Texts array
  if (page.Texts && Array.isArray(page.Texts)) {
    for (const text of page.Texts) {
      const textValue = extractTextFromTextObject(text);
      if (textValue) {
        textParts.push(textValue);
      }
    }
  }

  // Try page.texts array (lowercase)
  if (page.texts && Array.isArray(page.texts)) {
    for (const text of page.texts) {
      const textValue = extractTextFromTextObject(text);
      if (textValue) {
        textParts.push(textValue);
      }
    }
  }

  // Try direct text property
  if (page.text && typeof page.text === 'string') {
    textParts.push(page.text);
  }

  // Try Text property (capital T)
  if (page.Text && typeof page.Text === 'string') {
    textParts.push(page.Text);
  }

  return textParts;
}

// Helper to extract text from form fields
function extractTextFromFormFields(formImage: any): string[] {
  const textParts: string[] = [];
  const pages = formImage?.Pages;
  if (!Array.isArray(pages)) {
    return textParts;
  }

  for (const page of pages) {
    const fields = page.Fields;
    if (!Array.isArray(fields)) {
      continue;
    }

    for (const field of fields) {
      if (field.value && typeof field.value === 'string') {
        textParts.push(field.value);
      }
    }
  }

  return textParts;
}

// Helper to try extracting text from JSON data as last resort
function extractTextFromJsonData(data: any): string | null {
  if (!data || typeof data !== 'object') {
    return null;
  }

  try {
    const dataStr = JSON.stringify(data);
    if (dataStr.length <= 100) {
      return null;
    }

    const textMatches = dataStr.match(/"([A-Za-z0-9\s]{10,})"/g);
    if (!textMatches || textMatches.length === 0) {
      return null;
    }

    const extracted = textMatches
      .map((m) => m.slice(1, -1))
      .filter((t) => t.length > 3)
      .join(' ');

    return extracted.trim().length > 0 ? extracted : null;
  } catch {
    return null;
  }
}

// Helper function to extract text from PDF pages structure
function extractTextFromPages(pdfParser: any): string {
  const textParts: string[] = [];
  const rawText = pdfParser.RawText ?? pdfParser.data ?? pdfParser;
  const pages = rawText.Pages ?? rawText.pages ?? [];

  for (const page of pages) {
    textParts.push(...extractTextFromPage(page));
  }

  // Try form fields if available
  if (rawText.formImage) {
    textParts.push(...extractTextFromFormFields(rawText.formImage));
  }

  // Also try accessing Pages directly from parser
  if (pdfParser.Pages && Array.isArray(pdfParser.Pages)) {
    for (const page of pdfParser.Pages) {
      textParts.push(...extractTextFromPage(page));
    }
  }

  return textParts.join(' ');
}

// Helper function to safely extract text from pdf2json parser
function extractTextFromParser(pdfParser: any): string {
  // Method 1: Try getRawTextContent()
  try {
    if (typeof pdfParser.getRawTextContent === 'function') {
      const rawText = pdfParser.getRawTextContent();
      if (typeof rawText === 'string' && rawText.length > 0 && rawText.length <= 50_000_000) {
        return rawText;
      }
    }
  } catch (error) {
    console.log('getRawTextContent() failed, trying alternatives:', error);
  }

  // Method 2: Try extracting from pages structure
  try {
    const extractedText = extractTextFromPages(pdfParser);
    if (extractedText.trim().length > 0) {
      return extractedText;
    }
  } catch (error) {
    console.log('extractTextFromPages() failed:', error);
  }

  // Method 3: Try accessing data property directly
  try {
    const data = pdfParser.data;
    const jsonText = extractTextFromJsonData(data);
    if (jsonText) {
      return jsonText;
    }
  } catch (error) {
    console.log('Direct data extraction failed:', error);
  }

  // Method 4: Try accessing FormImage and extracting from there
  try {
    if (pdfParser.FormImage) {
      const formText = extractTextFromFormFields({ Pages: pdfParser.FormImage.Pages ?? [] });
      if (formText.length > 0) {
        return formText.join(' ');
      }
    }
  } catch (error) {
    console.log('FormImage extraction failed:', error);
  }

  throw new Error(
    'Failed to extract text from PDF. The PDF may be image-based, encrypted, or have an unsupported structure.'
  );
}

async function getPdfText(file: File): Promise<string> {
  const fileName = randomUUID();
  const tempFilePath = `/tmp/${fileName}.pdf`;

  try {
    const fileBuffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(tempFilePath, fileBuffer);

    const result = await new Promise<string>((resolve, reject) => {
      type PDFParserInstance = {
        on: (event: string, callback: (data?: any) => void) => void;
        loadPDF: (path: string) => void;
      };
      const pdfParser = new (PDFParser as any)(null, 1) as PDFParserInstance;

      pdfParser.on('pdfParser_dataError', (errData?: { parserError?: string }) => {
        const errorMessage = errData?.parserError || 'Failed to parse PDF';
        reject(new Error(errorMessage));
      });

      pdfParser.on('pdfParser_dataReady', () => {
        try {
          const parsedText = extractTextFromParser(pdfParser);
          resolve(parsedText);
        } catch (error) {
          reject(error instanceof Error ? error : new Error('Failed to extract text from PDF'));
        }
      });

      pdfParser.loadPDF(tempFilePath);
    });

    return result;
  } finally {
    try {
      await fs.unlink(tempFilePath);
    } catch {
      // Ignore cleanup errors
    }
  }
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File;
    const fileUrl = formData.get('fileUrl') as string | null;

    if (!file) {
      return NextResponse.json(
        { error: 'PDF file is required' },
        { status: 400 }
      );
    }

    // Check file type
    if (file.type !== 'application/pdf') {
      return NextResponse.json(
        { error: 'File must be a PDF' },
        { status: 400 }
      );
    }

    // Generate PDF ID from file hash
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const pdfHash = crypto.createHash('sha256').update(buffer).digest('hex');
    const pdfId = pdfHash.substring(0, 16);

    // Check if PDF already exists
    const existingNote = await sql`
      SELECT * FROM notes
      WHERE source_id = ${pdfId}
      AND (source_type = 'pdf' OR 'pdf' = ANY(tags))
    `;

    if (existingNote.length > 0) {
      return NextResponse.json({
        id: existingNote[0].id,
        title: existingNote[0].title,
        summary: existingNote[0].summary,
        message: 'PDF already processed',
      });
    }

    // Extract text from PDF using pdf2json
    const pdfText = await getPdfText(file);

    if (!pdfText || pdfText.trim().length === 0) {
      return NextResponse.json(
        { error: 'Could not extract text from PDF. The PDF may be scanned or encrypted.' },
        { status: 400 }
      );
    }

    // Use filename as title (remove .pdf extension)
    const title = file.name.replace(/\.pdf$/i, '') || 'Untitled PDF';

    // Generate summary using LangChain
    const llm = new ChatOpenAI({
      modelName: 'gpt-4-turbo-preview',
      temperature: 0.3,
    });

    const summaryPrompt = createSummaryPrompt(pdfText);
    const summaryResponse = await llm.invoke(summaryPrompt);
    const summary = summaryResponse.content.toString();

    // Store as note with pdf tag and file_url
    const result = await sql`
      INSERT INTO notes (title, content, tags, source_id, source_type, summary, file_url)
      VALUES (${title}, ${pdfText}, ARRAY['pdf']::TEXT[], ${pdfId}, 'pdf', ${summary}, ${fileUrl || null})
      RETURNING id, title, content, tags, source_id, source_type, summary, file_url, created_at, updated_at
    `;

    const noteId = result[0].id;

    // Chunk the PDF text
    const chunks = chunkText(pdfText, 1000, 200);

    // Store chunks with embeddings
    for (let i = 0; i < chunks.length; i++) {
      await storeChunkWithEmbedding(noteId, chunks[i], i);
    }

    return NextResponse.json({
      id: noteId,
      title: result[0].title,
      summary,
      chunksProcessed: chunks.length,
      message: 'PDF processed successfully',
    });
  } catch (error: any) {
    console.error('Error processing PDF:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to process PDF' },
      { status: 500 }
    );
  }
}
