/**
 * Client for the HELM server's /api/ask SSE stream. Yields events as they arrive; the caller
 * decides what to do with text and tool calls (see dispatch.ts).
 */
export type AskEvent =
  | { type: 'text'; delta: string }
  | { type: 'tool'; name: string; input: Record<string, unknown> }
  | { type: 'tool_error'; name: string; error: string }
  | { type: 'done'; stopReason: string | null; text: string }
  | { type: 'error'; message: string }

export interface AskTurn {
  role: 'user' | 'mira'
  text: string
}

export async function* ask(messages: AskTurn[], context: Record<string, unknown>, signal?: AbortSignal): AsyncGenerator<AskEvent> {
  const res = await fetch('/api/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, context }),
    signal,
  })
  if (!res.ok || !res.body) {
    yield { type: 'error', message: `server ${res.status}` }
    return
  }
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    let idx: number
    while ((idx = buf.indexOf('\n\n')) >= 0) {
      const frame = buf.slice(0, idx)
      buf = buf.slice(idx + 2)
      const line = frame.split('\n').find((l) => l.startsWith('data: '))
      if (!line) continue
      try {
        yield JSON.parse(line.slice(6)) as AskEvent
      } catch {
        yield { type: 'error', message: 'bad frame' }
      }
    }
  }
}

export interface Health {
  ok: boolean
  anthropic: boolean
  model: string
}

export async function health(): Promise<Health | null> {
  try {
    const res = await fetch('/api/health')
    if (!res.ok) return null
    return (await res.json()) as Health
  } catch {
    return null
  }
}
