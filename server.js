import http from 'node:http';

const PORT = parseInt(process.env.PORT || '3000', 10);
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_SEARCH_URL = process.env.OPENAI_SEARCH_URL;
const OPENAI_SEARCH_MODEL = process.env.OPENAI_SEARCH_MODEL;

if (!OPENAI_API_KEY || !OPENAI_SEARCH_URL) {
  console.error('Missing required env: OPENAI_API_KEY, OPENAI_SEARCH_URL');
  process.exit(1);
}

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

  if (!query) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ error: 'Missing query' }));
  }

  const openaiPayload = {
    query,
    model: OPENAI_SEARCH_MODEL,
  };

  try {
    const openaiResp = await fetch(OPENAI_SEARCH_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(openaiPayload),
    });

    if (!openaiResp.ok) {
      const text = await openaiResp.text();
      res.writeHead(openaiResp.status, { 'Content-Type': 'text/plain' });
      return res.end(text);
    }

    const data = await openaiResp.json();

    const results = (data.data || []).map((item) => ({
      title: item.title || item.name || 'No title',
      url: item.url || item.link || '',
      content: item.snippet || item.description || '',
      engine: 'openai',
    }));

    const searxLikeResponse = {
      query,
      number_of_results: results.length,
      results,
    };

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(searxLikeResponse));
  } catch (err) {
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: err.message }));
  }
});

server.listen(PORT, () => {
  console.log(`SearXNG-OpenAI bridge listening on port ${PORT}`);
});
