// pages/api/brightdata-webhook.js

import axios from 'axios';

const CUSTOMER_ID = 'hl_0b974442';
const ZONE = '<your_zone_name>'; // e.g., 'web_unlocker1'
const API_KEY = process.env.BRIGHTDATA_API_KEY;
const SECRET_TOKEN = process.env.BRIGHTDATA_WEBHOOK_SECRET; // Optional

// In-memory store for idempotency (use a DB in production)
const processedResponseIds = new Set();

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

  // Optional: Verify secret token (header or payload)
  const headerToken = req.headers['x-brightdata-token'];
  const bodyToken = req.body?.hook_data?.token;
  if (SECRET_TOKEN && headerToken !== SECRET_TOKEN && bodyToken !== SECRET_TOKEN) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { status, response_id, request_url, hook_data } = req.body;

  if (!response_id) return res.status(400).json({ error: 'Missing response_id' });

  // Idempotency: skip if already processed
  if (processedResponseIds.has(response_id)) {
    return res.status(200).json({ message: 'Already processed' });
  }

  // Mark as processed (in production, use a persistent store)
  processedResponseIds.add(response_id);

  // Handle status
  if (status === 'done') {
    // Fetch results from Bright Data
    try {
      const resultRes = await axios.get(
        'https://api.brightdata.com/unblocker/get_result',
        {
          params: {
            customer: CUSTOMER_ID,
            zone: ZONE,
            response_id,
          },
          headers: {
            Authorization: `Bearer ${API_KEY}`,
          },
        }
      );
      // Process resultRes.data as needed
      console.log('Result:', resultRes.data);
      return res.status(200).json({ message: 'Result fetched', result: resultRes.data });
    } catch (error) {
      // Retry logic: you can implement exponential backoff here
      console.error('Fetch error:', error?.response?.data || error.message);
      return res.status(500).json({ error: 'Failed to fetch result' });
    }
  } else if (status === 'failed') {
    // Handle failure
    console.error(`Unlocker job failed for response_id: ${response_id}`);
    return res.status(200).json({ message: 'Job failed', response_id });
  } else if (status === 'in_progress') {
    // Optionally handle in-progress status
    return res.status(200).json({ message: 'Job in progress', response_id });
  } else {
    return res.status(400).json({ error: 'Unknown status' });
  }
}
