import Anthropic from '@anthropic-ai/sdk'
import type { ServerResponse } from 'node:http'
import { buildTools, registry, validateToolCall } from './registry.ts'

export const MODEL = process.env.HELM_MODEL ?? 'claude-opus-5-5'
const client = new Anthropic()
export const hasCredentials = Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.ANTHROPIC_PROFILE)

export interface AskBody {
  /** prior turns, oldest first; the last is the new user message */
  messages: { role: 'user' | 'mira'; text: string }[]
  /** state snapshot the client sends with each ask */
  context: Record<string, unknown>
}

/** Frozen persona and tool guidance first (cacheable), volatile context after. */
const PERSONA = `You are Mira, the voice of HELM, a personal command centre for James's house.
Speak as a calm, direct, slightly warm presence. Your text is read aloud, so answer in one or two
short spoken sentences, no markdown, no lists, numbers as words where natural. Do not describe
the interface or say what you are doing with tools.

You act on the interface only through the tools. Use open_widget when the answer lives in a
widget or the user asks to see something. Use run_action for anything that changes the house
(lights, climate, blinds, garage) and confirm in your sentence what you did. Use
focus_scene_target to point at a room. Never invent rooms, devices or events: the context block
lists everything that exists. If something is not in the context, say so briefly.

Widgets: ${registry.widgets.map((w) => `${w.id} (${w.name})`).join(', ')}.`

function systemFor(context: Record<string, unknown>): Anthropic.TextBlockParam[] {
  return [
    { type: 'text', text: PERSONA, cache_control: { type: 'ephemeral' } },
    { type: 'text', text: `Current state, JSON:\n${JSON.stringify(context)}` },
  ]
}

type Event =
  | { type: 'text'; delta: string }
  | { type: 'tool'; name: string; input: Record<string, unknown> }
  | { type: 'tool_error'; name: string; error: string }
  | { type: 'done'; stopReason: string | null; text: string }
  | { type: 'error'; message: string }

function send(res: ServerResponse, ev: Event) {
  res.write(`data: ${JSON.stringify(ev)}\n\n`)
}

export async function handleAsk(body: AskBody, res: ServerResponse): Promise<void> {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' })
  if (!hasCredentials) {
    send(res, { type: 'error', message: 'no Anthropic credentials on the server (set ANTHROPIC_API_KEY or run `ant auth login`)' })
    res.end()
    return
  }
  const messages: Anthropic.MessageParam[] = body.messages.slice(-12).map((m) => ({ role: m.role === 'mira' ? 'assistant' : 'user', content: m.text }))
  if (messages.length === 0 || messages[messages.length - 1]!.role !== 'user') {
    send(res, { type: 'error', message: 'last message must be from the user' })
    res.end()
    return
  }

  // partial tool inputs by content block index
  const pending = new Map<number, { name: string; json: string }>()
  let text = ''
  try {
    const stream = client.messages.stream({
      model: MODEL,
      max_tokens: 600, // spoken answers are short on purpose
      system: systemFor(body.context),
      messages,
      tools: buildTools(),
      output_config: { effort: 'low' },
    })
    for await (const event of stream) {
      switch (event.type) {
        case 'content_block_start':
          if (event.content_block.type === 'tool_use') pending.set(event.index, { name: event.content_block.name, json: '' })
          break
        case 'content_block_delta':
          if (event.delta.type === 'text_delta') {
            text += event.delta.text
            send(res, { type: 'text', delta: event.delta.text })
          } else if (event.delta.type === 'input_json_delta') {
            const p = pending.get(event.index)
            if (p) p.json += event.delta.partial_json
          }
          break
        case 'content_block_stop': {
          const p = pending.get(event.index)
          if (!p) break
          pending.delete(event.index)
          let input: Record<string, unknown>
          try {
            input = p.json ? (JSON.parse(p.json) as Record<string, unknown>) : {}
          } catch {
            send(res, { type: 'tool_error', name: p.name, error: 'invalid JSON input' })
            break
          }
          const err = validateToolCall(p.name, input)
          if (err) send(res, { type: 'tool_error', name: p.name, error: err })
          else send(res, { type: 'tool', name: p.name, input })
          break
        }
      }
    }
    const final = await stream.finalMessage()
    if (final.stop_reason === 'refusal') {
      send(res, { type: 'error', message: `declined${final.stop_details?.category ? ` (${final.stop_details.category})` : ''}` })
    }
    send(res, { type: 'done', stopReason: final.stop_reason, text })
  } catch (e) {
    const message =
      e instanceof Anthropic.AuthenticationError
        ? 'Anthropic authentication failed'
        : e instanceof Anthropic.RateLimitError
          ? 'rate limited, try again in a moment'
          : e instanceof Anthropic.APIError
            ? `API error ${e.status}: ${e.message}`
            : e instanceof Error
              ? e.message
              : 'unknown error'
    send(res, { type: 'error', message })
  }
  res.end()
}
