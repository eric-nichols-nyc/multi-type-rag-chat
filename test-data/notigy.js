// pages/api/datasets-notify.js

import axios from 'axios';

const API_KEY = process.env.BRIGHTDATA_API_KEY;
const SECRET_TOKEN = process.env.BRIGHTDATA_WEBHOOK_SECRET;

// In-memory idempotency (use DB in production)
const processedSnapshotIds = new Set();

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

  // Optional: Verify secret (if you include it in your webhook_data)
  const bodyToken = req.body?.hook_data?.token;
  if (SECRET_TOKEN && bodyToken !== SECRET_TOKEN) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { status, snapshot_id, dataset_id } = req.body;

  if (!snapshot_id) return res.status(400).json({ error: 'Missing snapshot_id' });

  // Idempotency: skip if already processed
  if (processedSnapshotIds.has(snapshot_id)) {
    return res.status(200).json({ message: 'Already processed' });
  }
  processedSnapshotIds.add(snapshot_id);

  // Handle status
  if (status === 'done') {
    // Fetch results if needed (optional, since endpoint webhook delivers full data)
    try {
      const resultRes = await axios.get(
        `https://api.brightdata.com/datasets/v3/snapshot/${snapshot_id}?format=json`,
        {
          headers: {
            Authorization: `Bearer ${API_KEY}`,
          },
        }
      );
      // Process/store resultRes.data as needed
      console.log('Fetched results for snapshot:', snapshot_id, resultRes.data);
      return res.status(200).json({ message: 'Results fetched', snapshot_id });
    } catch (error) {
      // Retry/backoff logic can be added here
      console.error('Error fetching results:', error?.response?.data || error.message);
      processedSnapshotIds.delete(snapshot_id); // Allow retry
      return res.status(500).json({ error: 'Failed to fetch results' });
    }
  } else if (status === 'in_progress') {
    // Optionally handle in-progress status
    console.log(`Snapshot in progress: ${snapshot_id}`);
    return res.status(200).json({ message: 'Job in progress', snapshot_id });
  } else if (status === 'failed') {
    // Handle failure
    console.error(`Dataset job failed for snapshot_id: ${snapshot_id}`);
    return res.status(200).json({ message: 'Job failed', snapshot_id });
  } else {
    return res.status(400).json({ error: 'Unknown status' });
  }
}
//{"error":"Unknown status","snapshot_id":"s_mk02gfjlcmru2jitn"}