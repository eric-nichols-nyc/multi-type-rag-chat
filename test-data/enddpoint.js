// pages/api/datasets-endpoint.js

import { createWriteStream } from 'fs';
import path from 'path';

// Optional: Set a secret for verification
const SECRET_TOKEN = process.env.BRIGHTDATA_WEBHOOK_SECRET;

// If you expect very large payloads, increase the body size limit in Next.js config
export const config = {
  api: {
    bodyParser: {
      sizeLimit: '10mb', // Adjust as needed
    },
  },
};

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

  // Optional: Verify secret (if you include it in your webhook_data)
  const bodyToken = req.body?.hook_data?.token;
  if (SECRET_TOKEN && bodyToken !== SECRET_TOKEN) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  // Handle compressed payloads (if you use compressed_webhook)
  // For uncompressed, req.body is already parsed JSON/CSV
  // If you expect binary (compressed), use raw body parsing

  // Example: Save results to disk (for demo; use DB in production)
  const filePath = path.join(process.cwd(), 'results', `dataset_${Date.now()}.json`);
  const fs = require('fs');
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(req.body, null, 2));

  // Or process/store results as needed
  console.log('Received dataset results:', req.body);

  res.status(200).json({ message: 'Results received' });
}
