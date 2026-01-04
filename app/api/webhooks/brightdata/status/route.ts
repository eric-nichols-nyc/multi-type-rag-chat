import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

// In-memory store for status updates by snapshot ID
const statusStore = new Map<string, any>();

// In-memory idempotency (use DB in production)
const processedSnapshotIds = new Set();

// GET handler to retrieve status by snapshotId
export async function GET(req: NextRequest) {
  try {
    console.log('=== GET Status Request ===');
    const { searchParams } = new URL(req.url);
    const snapshotId = searchParams.get('snapshotId');
    console.log('Requested snapshotId:', snapshotId);
    console.log('Total statuses in store:', statusStore.size);
    console.log('All snapshotIds in store:', Array.from(statusStore.keys()));

    if (!snapshotId) {
      console.log('ERROR: No snapshotId provided in request');
      return NextResponse.json(
        { error: 'Snapshot ID is required' },
        { status: 400 }
      );
    }

    const status = statusStore.get(snapshotId);
    console.log('Status found for snapshotId:', snapshotId, status ? 'YES' : 'NO');

    if (!status) {
      console.log('Status not found, returning not_found response');
      return NextResponse.json({
        snapshotId,
        status: 'not_found',
        message: 'No status updates received yet for this snapshot',
      });
    }

    console.log('Returning status data:', JSON.stringify(status, null, 2));
    console.log('========================');
    return NextResponse.json(status);
  } catch (error: any) {
    console.error('Error retrieving status:', error);
    console.error('Error stack:', error.stack);
    return NextResponse.json(
      { error: error.message || 'Failed to retrieve status' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    console.log('=== POST Request Received ===');
    console.log('Timestamp:', new Date().toISOString());

    // Parse the request payload
    const payload = await req.json();

    console.log("PAYLOAD + ", payload)

    // Log the full payload for debugging
    console.log('Full Payload:', JSON.stringify(payload, null, 2));
    console.log('Payload keys:', Object.keys(payload));
    console.log('================================');

    // Check if this is a polling request (has snapshotId but no status) or a webhook (has status and snapshot_id)
    const { status, dataset_id, snapshotId } = payload;

    // If it's a polling request (has snapshotId but no status from Bright Data)
    // if (snapshotId && !status && !snapshot_id) {
    //   console.log('=== Polling Request ===');
    //   console.log('Requested snapshotId:', snapshotId);
    //   console.log('Total statuses in store:', statusStore.size);
    //   console.log('All snapshotIds in store:', Array.from(statusStore.keys()));

    //   const storedStatus = statusStore.get(snapshotId);
    //   console.log('Status found for snapshotId:', snapshotId, storedStatus ? 'YES' : 'NO');

    //   if (!storedStatus) {
    //     console.log('Status not found, returning not_found response');
    //     return NextResponse.json({
    //       snapshotId,
    //       status: 'not_found',
    //       message: 'No status updates received yet for this snapshot',
    //     });
    //   }

    //   console.log('Returning status data:', JSON.stringify(storedStatus, null, 2));
    //   console.log('========================');
    //   return NextResponse.json(storedStatus);
    // }

    // Otherwise, it's a webhook from Bright Data
    console.log('=== Bright Data Webhook ===');

    console.log('--- Extracted Information ---');
    console.log(`Status: ${status}`);
    console.log(`Snapshot ID: ${snapshotId}`);
    console.log(`Dataset ID: ${dataset_id}`);
    console.log('----------------------------');

    if (!snapshotId) {
      console.error('ERROR: Missing snapshot_id in payload');
      return NextResponse.json(
        { error: 'Missing snapshot_id' },
        { status: 400 }
      );
    }
    let snapshot_id = snapshotId

    // Idempotency: skip if already processed
    if (processedSnapshotIds.has(snapshotId)) {
      console.log(`Snapshot ${snapshot_id} already processed, skipping`);
      return NextResponse.json({ message: 'Already processed', snapshot_id });
    }

    // Handle different statuses
    if (status === 'done') {
      console.log(`Status is 'done' - Fetching results for snapshot: ${snapshot_id}`);

      // Fetch results from Bright Data API
      const apiKey = process.env.BRIGHT_DATA_API_KEY;
      if (!apiKey) {
        console.error('ERROR: BRIGHT_DATA_API_KEY not configured');
        return NextResponse.json(
          { error: 'API key not configured' },
          { status: 500 }
        );
      }

      try {
        const resultRes = await fetch(
          `https://api.brightdata.com/datasets/v3/snapshot/${snapshot_id}?format=json`,
          {
            headers: {
              Authorization: `Bearer ${apiKey}`,
            },
          }
        );


        console.log('afsafasfsadfsafsdfasfs =======', resultRes)
        if (!resultRes.ok) {
          const errorText = await resultRes.text();
          console.error('Error fetching results from Bright Data:', errorText);
          processedSnapshotIds.delete(snapshot_id); // Allow retry
          return NextResponse.json(
            { error: 'Failed to fetch results' },
            { status: 500 }
          );
        }

        const resultData = await resultRes.json();

        console.log('Fetched results for snapshot:', snapshot_id);
        console.log('Results data keys:', Object.keys(resultData));
        console.log('Results preview:', JSON.stringify(resultData, null, 2).substring(0, 500));

        // Store status and results
        const statusData = {
          snapshotId: snapshot_id,
          status: 'done',
          datasetId: dataset_id,
          results: resultData,
          timestamp: new Date().toISOString(),
          fullPayload: payload,
        };

        statusStore.set(snapshot_id, statusData);
        processedSnapshotIds.add(snapshot_id);
        console.log('Status and results stored for snapshotId:', snapshot_id);

        return NextResponse.json({
          message: 'Results fetched',
          snapshot_id,
        });
      } catch (error: any) {
        console.error('Error fetching results:', error?.response?.data || error.message);
        processedSnapshotIds.delete(snapshot_id); // Allow retry
        return NextResponse.json(
          { error: 'Failed to fetch results' },
          { status: 500 }
        );
      }
    } else if (status === 'in_progress') {
      console.log(`Snapshot in progress: ${snapshot_id}`);

      // Store in-progress status
      const statusData = {
        snapshotId: snapshot_id,
        status: 'in_progress',
        datasetId: dataset_id,
        timestamp: new Date().toISOString(),
        fullPayload: payload,
      };

      statusStore.set(snapshot_id, statusData);
      console.log('In-progress status stored for snapshotId:', snapshot_id);

      return NextResponse.json({
        message: 'Job in progress',
        snapshot_id,
      });
    } else if (status === 'failed') {
      console.error(`Dataset job failed for snapshot_id: ${snapshot_id}`);

      // Store failed status
      const statusData = {
        snapshotId: snapshot_id,
        status: 'failed',
        datasetId: dataset_id,
        timestamp: new Date().toISOString(),
        fullPayload: payload,
      };

      statusStore.set(snapshot_id, statusData);
      processedSnapshotIds.add(snapshot_id);
      console.log('Failed status stored for snapshotId:', snapshot_id);

      return NextResponse.json({
        message: 'Job failed',
        snapshot_id,
      });
    } else {
      console.log(`Unknown status: ${status}`);

      // Store unknown status
      const statusData = {
        snapshotId: snapshot_id,
        status: status || 'unknown',
        datasetId: dataset_id,
        timestamp: new Date().toISOString(),
        fullPayload: payload,
      };

      statusStore.set(snapshot_id, statusData);

      return NextResponse.json({
        error: 'Unknown status',
        status,
        snapshot_id,
      }, { status: 400 });
    }
  } catch (error: any) {
    console.error('Error processing Bright Data status webhook:', error);
    console.error('Error stack:', error.stack);
    // Still return 200 to prevent Bright Data from retrying
    return NextResponse.json({
      received: true,
      error: error.message
    });
  }
}

