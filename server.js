import http from 'node:http';

const PORT = parseInt(process.env.PORT || '3000', 10);
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_SEARCH_URL = process.env.OPENAI_SEARCH_URL;
const OPENAI_SEARCH_MODEL = process.env.OPENAI_SEARCH_MODEL;

if (!OPENAI_API_KEY || !OPENAI_SEARCH_URL) {
  console.error('Missing required env: OPENAI_API_KEY, OPENAI_SEARCH_URL');
  process.exit(1);
}

console.log('Config:', { PORT, OPENAI_SEARCH_URL, OPENAI_SEARCH_MODEL, keyPrefix: OPENAI_API_KEY?.slice(0, 12) + '...' });

function parseBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      try {
        resolve(JSON.parse(body));
      } catch {
        resolve({});
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  const { method, url } = req;

  console.log(`=> ${method} ${url}`);

  if (method !== 'POST' && method !== 'GET') {
    res.writeHead(405);
    return res.end('Method not allowed');
  }

  let query;

  if (method === 'GET') {
    const parsed = new URL(url, `http://${req.headers.host}`);
    query = parsed.searchParams.get('q');
  } else {
    const body = await parseBody(req);
    query = body.q || body.query;
  }

  console.log('Query:', query);

  if (!query) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ error: 'Missing query' }));
  }

  const openaiPayload = {
    query,
    model: OPENAI_SEARCH_MODEL,
  };

  console.log('Upstream payload:', JSON.stringify(openaiPayload));

  try {
    const upstreamUrl = OPENAI_SEARCH_URL;
    console.log('Fetching:', upstreamUrl);

    const openaiResp = await fetch(upstreamUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(openaiPayload),
    });

    console.log('Upstream status:', openaiResp.status);

    if (!openaiResp.ok) {
      const text = await openaiResp.text();
      console.log('Upstream error body:', text.slice(0, 1000));
      res.writeHead(openaiResp.status, { 'Content-Type': 'text/plain' });
      return res.end(text);
    }

    const data = await openaiResp.json();
    console.log('Upstream response keys:', Object.keys(data));
    console.log('Upstream response preview:', JSON.stringify(data).slice(0, 500));

    const rawItems = data.data || data.results || data.choices || data.documents || [];
    console.log('Raw items count:', rawItems.length);

    const results = rawItems.map((item) => ({
      title: item.title || item.name || item.document || 'No title',
      url: item.url || item.link || '',
      content: item.snippet || item.description || item.text || item.content || '',
      engine: 'openai',
    }));

    const searxLikeResponse = {
      query,
      number_of_results: results.length,
      results,
    };

    console.log('Response results count:', results.length);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(searxLikeResponse));
  } catch (err) {
    console.error('Fetch error:', err);
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: err.message }));
  }
});

server.listen(PORT, () => {
  console.log(`SearXNG-OpenAI bridge listening on port ${PORT}`);
});
