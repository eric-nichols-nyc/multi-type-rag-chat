import { NextRequest } from 'next/server';
import { streamText } from 'ai';
import { openai } from '@ai-sdk/openai';
import { findSimilarChunks } from '@/lib/embeddings';
import { createChatSystemPrompt } from '@/lib/ai/prompts';

export const runtime = 'edge';

export async function POST(req: NextRequest) {
  try {
    const { messages, noteId } = await req.json();

    if (!messages || messages.length === 0) {
      return new Response('Messages are required', { status: 400 });
    }

    if (!noteId) {
      return new Response('Note ID is required', { status: 400 });
    }

    const noteIdNum = typeof noteId === 'string' ? parseInt(noteId) : noteId;
    if (isNaN(noteIdNum)) {
      return new Response('Invalid note ID', { status: 400 });
    }

    // Get the last user message
    const lastMessage = messages[messages.length - 1];
    const userQuery = lastMessage.content;

    // Find relevant chunks using vector similarity search
    const relevantChunks = await findSimilarChunks(userQuery, noteIdNum, 5);
    // Build context from relevant chunks
    const context = relevantChunks
      .map((chunk, idx) => `[Chunk ${idx + 1}]: ${chunk.content}`)
      .join('\n\n');

    // Create enhanced system message with context
    const systemMessage = {
      role: 'system',
      content: createChatSystemPrompt(context),
    };

    // Prepare messages for the LLM
    const llmMessages = [
      systemMessage,
      ...messages.slice(0, -1), // All previous messages except the last
      lastMessage,
    ];

    // Stream the response using ai SDK
    const result = await streamText({
      model: openai('gpt-4-turbo-preview') as any,
      messages: llmMessages as any,
      temperature: 0.7,
    });

    return result.toDataStreamResponse();
  } catch (error: any) {
    console.error('Chat error:', error);
    return new Response(error.message || 'An error occurred', { status: 500 });
  }
}
