// pages/api/brightdata-webhook.js

import axios from 'axios';

const CUSTOMER_ID = 'hl_0b974442'; // Your Bright Data account ID
const ZONE = '<your_zone_name>';   // e.g., 'web_unlocker1'
const API_KEY = process.env.BRIGHTDATA_API_KEY; // Store securely in .env
const SECRET_TOKEN = process.env.BRIGHTDATA_WEBHOOK_SECRET; // Optional, for verification

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  // Basic verification (token in header or payload)
  const headerToken = req.headers['x-brightdata-token'];
  const bodyToken = req.body?.hook_data?.token;
  if (SECRET_TOKEN && headerToken !== SECRET_TOKEN && bodyToken !== SECRET_TOKEN) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { status, response_id, request_url, hook_data } = req.body;

  if (!response_id) {
    return res.status(400).json({ error: 'Missing response_id' });
  }

  // Fetch the result from Bright Data
  try {
    const resultRes = await axios.get(
      `https://api.brightdata.com/unblocker/get_result`,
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

    // You can now process or store resultRes.data as needed
    // For demo, just log and return a success response
    console.log('Bright Data result:', resultRes.data);

    return res.status(200).json({
      message: 'Webhook received and result fetched',
      status,
      response_id,
      result: resultRes.data,
    });
  } catch (error) {
    console.error('Error fetching result:', error?.response?.data || error.message);
    return res.status(500).json({ error: 'Failed to fetch result from Bright Data' });
  }
}
