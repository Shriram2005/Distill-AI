import { scrape, validateUrl, ServiceError } from '../lib/scrape.js';
import { summarizePage } from '../lib/gemini.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Use POST to summarize a webpage.' });
  }
  try {
    if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') throw new ServiceError(415, 'Send the URL as JSON.');
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch { throw new ServiceError(400, 'Invalid JSON.'); }
    }
    const url = validateUrl(body?.url);
    const key = process.env.GEMINI_API_KEY;
    if (!key) throw new ServiceError(503, 'Gemini is not configured yet. Add GEMINI_API_KEY to the server environment and restart or redeploy.');
    const page = await scrape(url.href);
    const summary = await summarizePage(page, key);
    return res.status(200).json({ title: page.title, url: page.url, summary });
  } catch (error) {
    return res.status(error instanceof ServiceError ? error.status : 500).json({
      error: error instanceof ServiceError ? error.message : 'Could not complete the summary. Please try again.'
    });
  }
}
