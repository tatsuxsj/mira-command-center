/**
 * HELM server. Holds the Anthropic credentials and anything that must not run in the browser.
 *
 *   npm run server          (or `npm run dev`, which runs it beside Vite)
 *
 * Routes
 *   GET  /api/health        credentials present? model? registry age?
 *   POST /api/ask           SSE: Mira's answer as text deltas plus validated tool calls
 *   GET  /api/news          merged RSS items, cached ten minutes (?refresh=1 to force)
 *
 * Home Assistant proxy (/api/ha) lands with the live adapter; the token stays here.
 */
import { createServer } from 'node:http'
import { handleAsk, hasCredentials, MODEL, type AskBody } from './ask.ts'
import { getNews } from './news.ts'
import { registry } from './registry.ts'

const PORT = Number(process.env.PORT ?? 5181)

function json(res: import('node:http').ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify(body))
}

async function readBody(req: import('node:http').IncomingMessage): Promise<string> {
  let data = ''
  for await (const chunk of req) data += chunk
  return data
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host}`)
  try {
    if (req.method === 'GET' && url.pathname === '/api/health') {
      return json(res, 200, { ok: true, anthropic: hasCredentials, model: MODEL, registry: registry.generated, widgets: registry.widgets.length })
    }
    if (req.method === 'GET' && url.pathname === '/api/news') {
      return json(res, 200, await getNews(url.searchParams.get('refresh') === '1'))
    }
    if (req.method === 'POST' && url.pathname === '/api/ask') {
      const body = JSON.parse(await readBody(req)) as AskBody
      if (!Array.isArray(body.messages)) return json(res, 400, { error: 'messages required' })
      return await handleAsk({ messages: body.messages, context: body.context ?? {} }, res)
    }
    json(res, 404, { error: 'not found' })
  } catch (e) {
    console.error('[helm server]', e)
    if (!res.headersSent) json(res, 500, { error: e instanceof Error ? e.message : 'error' })
    else res.end()
  }
}).listen(PORT, () => {
  console.log(`[helm server] http://localhost:${PORT}  anthropic=${hasCredentials ? MODEL : 'no credentials'}  registry=${registry.widgets.length} widgets`)
})
