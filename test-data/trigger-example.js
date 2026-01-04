const axios = require('axios');

const API_KEY = process.env.BRIGHTDATA_API_KEY;
const CUSTOMER_ID = 'hl_0b974442';
const ZONE = '<your_zone_name>';
const WEBHOOK_URL = 'https://yourdomain.com/api/brightdata-webhook';
const WEBHOOK_SECRET = process.env.BRIGHTDATA_WEBHOOK_SECRET;

async function triggerUnlockerJob() {
  const payload = {
    url: 'https://example.com',
    webhook_url: WEBHOOK_URL,
    webhook_data: { token: WEBHOOK_SECRET, custom_id: 'job-123' }
  };

  try {
    const response = await axios.post(
      'https://api.brightdata.com/request',
      payload,
      {
        headers: {
          Authorization: `Bearer ${API_KEY}`,
          'Content-Type': 'application/json'
        },
        params: {
          customer: CUSTOMER_ID,
          zone: ZONE
        }
      }
    );
    console.log('Unlocker job triggered:', response.data);
  } catch (err) {
    console.error('Error triggering job:', err.response?.data || err.message);
  }
}

triggerUnlockerJob();
