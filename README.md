# SearXNG-OpenAI Bridge

Proxies search queries to an OpenAI search endpoint and returns results in a SearXNG-compatible JSON format.

## Quick Start

```bash
cp .env.example .env   # set your OPENAI_API_KEY
docker compose up --build
```

## Environment Variables

| Variable             | Required | Default | Description                       |
|----------------------|----------|---------|-----------------------------------|
| `OPENAI_API_KEY`     | yes      | —       | OpenAI API key                    |
| `OPENAI_SEARCH_URL`  | yes      | —       | OpenAI search API endpoint        |
| `OPENAI_SEARCH_MODEL`| no       | —       | Model override (e.g. `gpt-4o`)    |
| `PORT`               | no       | `3000`  | Server port                       |

## API

### `POST /`

```json
{ "q": "what is the weather in Tokyo?" }
```

### `GET /?q=what+is+the+weather+in+Tokyo`

Both return a SearXNG-like response:

```json
{
  "query": "what is the weather in Tokyo?",
  "number_of_results": 5,
  "results": [
    { "title": "...", "url": "...", "content": "...", "engine": "openai" }
  ]
}
```

## Deploy

```bash
docker build -t searxng-openai-bridge .
docker run -p 3000:3000 \
  -e OPENAI_API_KEY=sk-... \
  -e OPENAI_SEARCH_URL=https://api.openai.com/v1/search \
  searxng-openai-bridge
```
