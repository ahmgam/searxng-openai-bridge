export default {
  async fetch(request, env, ctx) {
    const OPENAI_API_KEY = env.OPENAI_API_KEY;
    const OPENAI_SEARCH_URL = env.OPENAI_SEARCH_URL;
    const OPENAI_SEARCH_MODEL= env.OPENAI_SEARCH_MODEL;
    // Only allow POST (SearxNG usually supports GET too, but we normalize)
    if (request.method !== "POST" && request.method !== "GET") {
      return new Response("Method not allowed", { status: 405 });
    }

    let query;

    if (request.method === "GET") {
      const url = new URL(request.url);
      query = url.searchParams.get("q");
    } else {
      const body = await request.json().catch(() => ({}));
      query = body.q || body.query;
    }

    if (!query) {
      return new Response(JSON.stringify({ error: "Missing query" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Build OpenAI search request
    const openaiPayload = {
      query: query,
      model: OPENAI_SEARCH_MODEL,
      // optionally add filters / config here
    };

    const openaiResp = await fetch(OPENAI_SEARCH_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(openaiPayload),
    });

    if (!openaiResp.ok) {
      const text = await openaiResp.text();
      return new Response(text, { status: openaiResp.status });
    }

    const data = await openaiResp.json();

    // 🔁 Transform OpenAI response → SearxNG-like format
    const results = (data.data || []).map((item) => ({
      title: item.title || item.name || "No title",
      url: item.url || item.link || "",
      content: item.snippet || item.description || "",
      engine: "openai",
    }));

    const searxLikeResponse = {
      query: query,
      number_of_results: results.length,
      results: results,
    };

    return new Response(JSON.stringify(searxLikeResponse), {
      headers: {
        "Content-Type": "application/json",
      },
    });
  },
};
