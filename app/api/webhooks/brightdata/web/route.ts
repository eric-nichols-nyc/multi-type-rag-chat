import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    // Parse the webhook payload from Bright Data
    const payload = await req.json();

    // Phase 1: Log the entire payload for inspection
    console.log('=== Bright Data Webhook Received ===');
    console.log('Full Payload:', JSON.stringify(payload, null, 2));
    console.log('===================================');

    // Log key fields separately for easier inspection
    if (payload.url) {
      console.log('URL:', payload.url);
    }
    if (payload.content) {
      console.log('Content length:', payload.content.length);
      console.log('Content preview:', payload.content.substring(0, 200));
    }
    if (payload.text) {
      console.log('Text length:', payload.text.length);
      console.log('Text preview:', payload.text.substring(0, 200));
    }
    if (payload.markdown) {
      console.log('Markdown length:', payload.markdown.length);
      console.log('Markdown preview:', payload.markdown.substring(0, 200));
    }
    if (payload.html) {
      console.log('HTML length:', payload.html.length);
      console.log('HTML preview:', payload.html.substring(0, 200));
    }
    if (payload.title) {
      console.log('Title:', payload.title);
    }
    if (payload.metadata) {
      console.log('Metadata:', JSON.stringify(payload.metadata, null, 2));
    }

    // Log all top-level keys to understand the structure
    console.log('Payload keys:', Object.keys(payload));

    // Return 200 OK to acknowledge receipt
    return NextResponse.json({
      received: true,
      message: 'Webhook received and logged. Check server logs for details.'
    });
  } catch (error: any) {
    console.error('Error processing Bright Data webhook:', error);
    // Still return 200 to prevent Bright Data from retrying
    return NextResponse.json({
      received: true,
      error: error.message
    });
  }
}

