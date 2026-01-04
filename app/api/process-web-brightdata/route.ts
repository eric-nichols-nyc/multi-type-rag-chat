import { NextRequest, NextResponse } from 'next/server';
import { setSnapshotId } from '@/lib/brightdata-url-mapping';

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

    // Get Bright Data credentials
    const apiKey = process.env.BRIGHT_DATA_API_KEY;
    const datasetId = process.env.BRIGHT_DATA_DATASET_ID_WEB;

    if (!apiKey) {
      return NextResponse.json(
        { error: 'Bright Data API key is not configured. Please set BRIGHT_DATA_API_KEY environment variable.' },
        { status: 500 }
      );
    }

    if (!datasetId) {
      return NextResponse.json(
        { error: 'Bright Data Web Dataset ID is not configured. Please set BRIGHT_DATA_DATASET_ID_WEB environment variable.' },
        { status: 500 }
      );
    }

    // Get the base URL for the webhooks (from request)
    const protocol = req.headers.get('x-forwarded-proto') || 'https';
    const host = req.headers.get('host') || req.headers.get('x-forwarded-host');
    const webhookUrl = process.env.BRIGHT_DATA_WEBHOOK_URL!;
    const statusWebhookUrl = process.env.BRIGHT_DATA_WEBHOOK_URL!;

    // Call Bright Data API to trigger scraping
    // Include both notify (for completed data) and status webhook (for status updates)
    const brightDataUrl = `https://api.brightdata.com/datasets/v3/trigger?dataset_id=${datasetId}&endpoint=${encodeURIComponent(webhookUrl)}&notify=${encodeURIComponent(statusWebhookUrl)}&include_errors=true&format=json&uncompressed_webhook=true`;

    const response = await fetch(brightDataUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([{ url: validUrl }]),
    });

    if (!response.ok) {
      let errorText = await response.text();
      console.error('Bright Data API error:', errorText);

      // Try to parse the error JSON for better error messages
      let errorMessage = `Failed to trigger Bright Data scraping: ${response.statusText}`;
      try {
        const errorJson = JSON.parse(errorText);
        if (errorJson.error) {
          errorMessage = errorJson.error;
        }
        if (errorJson.errors && Array.isArray(errorJson.errors)) {
          const validationErrors = errorJson.errors.map((err: any) => {
            if (Array.isArray(err) && err.length >= 2) {
              return `${err[0]}: ${err[1]}`;
            }
            return JSON.stringify(err);
          }).join(', ');
          if (validationErrors) {
            errorMessage += ` - ${validationErrors}`;
          }
        }
        // Check if it's a YouTube-only dataset error
        if (errorText.includes('youtube') || errorText.includes('youtu.be')) {
          errorMessage += ' - This dataset appears to be configured for YouTube URLs only. Please check your BRIGHT_DATA_DATASET_ID environment variable and ensure it points to a web scraping dataset, not a YouTube dataset.';
        }
      } catch {
        // If parsing fails, use the raw error text
        errorMessage = errorText || errorMessage;
      }

      return NextResponse.json(
        { error: errorMessage },
        { status: response.status }
      );
    }

    const responseData = await response.json();
    console.log('Bright Data trigger response:', responseData);

    // Extract snapshot_id from response
    const snapshotId = responseData.snapshot_id || responseData.snapshotId || null;

    if (!snapshotId) {
      console.warn('No snapshot_id in Bright Data response:', responseData);
    } else {
      // Store URL -> snapshot_id mapping for later lookup
      setSnapshotId(validUrl, snapshotId);
      console.log(`Stored mapping: URL ${validUrl} -> snapshot_id ${snapshotId}`);
    }

    // Return success response
    return NextResponse.json({
      message: 'Scraping job triggered successfully',
      url: validUrl,
      title: extractTitleFromUrl(validUrl),
      snapshotId,
      note: 'Processing is asynchronous. The webhook will be called when scraping is complete.',
    });
  } catch (error: any) {
    console.error('Error triggering Bright Data scraping:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to trigger Bright Data scraping' },
      { status: 500 }
    );
  }
}

