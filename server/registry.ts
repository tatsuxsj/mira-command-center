import { readFileSync } from 'node:fs'
import type Anthropic from '@anthropic-ai/sdk'

export interface RegistryAction {
  description: string
  mutates: boolean
  args: Record<string, unknown>
}
export interface RegistryWidget {
  id: string
  name: string
  order: number
  scenes: string[]
  intents: string[]
  actions: Record<string, RegistryAction>
}
export interface Registry {
  generated: string
  widgets: RegistryWidget[]
}

export const registry: Registry = JSON.parse(readFileSync(new URL('../data/registry.json', import.meta.url), 'utf8'))
export const widgetIds = registry.widgets.map((w) => w.id)
export const widgetById = Object.fromEntries(registry.widgets.map((w) => [w.id, w]))
const sceneTypes = ['idle', 'house.schematic', 'house.splat', 'chart.3d', 'vehicle']

/** Claude's tool list, generated from the registry. The model never emits rendering code. */
export function buildTools(): Anthropic.Tool[] {
  const actionList = registry.widgets
    .flatMap((w) => Object.entries(w.actions).map(([name, a]) => `${w.id}.${name}: ${a.description}${a.mutates ? ' (changes the house)' : ''}`))
    .join('\n')
  const strict = (schema: Record<string, unknown>): Anthropic.Tool['input_schema'] => ({ ...schema, type: 'object', additionalProperties: false }) as Anthropic.Tool['input_schema']
  return [
    {
      name: 'open_widget',
      description: 'Open a widget panel. Use when the answer lives in a widget or the user asks to see something.',
      strict: true,
      input_schema: strict({
        properties: {
          id: { type: 'string', enum: widgetIds },
          focus: { type: 'string', description: 'optional item to focus, e.g. a room id for home' },
        },
        required: ['id', 'focus'],
      }),
    },
    {
      name: 'focus_scene_target',
      description: 'Focus a target in the 3D scene: a room id in the house, or null to clear.',
      strict: true,
      input_schema: strict({ properties: { target: { type: ['string', 'null'] } }, required: ['target'] }),
    },
    {
      name: 'render_scene',
      description: `Switch the 3D scene type. Allowed per widget: ${registry.widgets.map((w) => `${w.id}: ${w.scenes.join('/')}`).join('; ')}.`,
      strict: true,
      input_schema: strict({ properties: { type: { type: 'string', enum: sceneTypes } }, required: ['type'] }),
    },
    {
      name: 'run_action',
      description: `Run a widget action. Available:\n${actionList}\nargs must match the action's schema.`,
      strict: true,
      input_schema: strict({
        properties: {
          widget: { type: 'string', enum: widgetIds },
          action: { type: 'string' },
          args: { type: 'object', additionalProperties: true },
        },
        required: ['widget', 'action', 'args'],
      }),
    },
    {
      name: 'set_timeline',
      description: 'Scrub the house replay to an hour of today (0–24). Use -1 to return to live.',
      strict: true,
      input_schema: strict({ properties: { t: { type: 'number', minimum: -1, maximum: 24 } }, required: ['t'] }),
    },
  ]
}

/** Minimal JSON-schema check for action args: required keys, primitive types, enums, number bounds. */
export function validateArgs(schema: Record<string, unknown>, value: unknown): string | null {
  if (typeof value !== 'object' || value === null) return 'args must be an object'
  const props = (schema.properties ?? {}) as Record<string, Record<string, unknown>>
  const required = (schema.required ?? []) as string[]
  const v = value as Record<string, unknown>
  for (const k of required) if (!(k in v)) return `missing ${k}`
  for (const [k, val] of Object.entries(v)) {
    const p = props[k]
    if (!p) return `unknown arg ${k}`
    const t = p.type as string | string[] | undefined
    const types = Array.isArray(t) ? t : t ? [t] : []
    const actual = typeof val === 'number' ? (Number.isInteger(val) ? 'integer' : 'number') : typeof val
    if (types.length && !types.some((x) => x === actual || (x === 'number' && actual === 'integer'))) return `${k}: expected ${types.join('|')}`
    if (Array.isArray(p.enum) && !p.enum.includes(val)) return `${k}: not one of ${p.enum.join(', ')}`
    if (typeof val === 'number') {
      if (typeof p.minimum === 'number' && val < p.minimum) return `${k}: below ${p.minimum}`
      if (typeof p.maximum === 'number' && val > p.maximum) return `${k}: above ${p.maximum}`
    }
  }
  return null
}

/** Validate a tool call from the model against the registry. Returns an error string or null. */
export function validateToolCall(name: string, input: Record<string, unknown>): string | null {
  switch (name) {
    case 'open_widget':
      return widgetIds.includes(String(input.id)) ? null : `unknown widget ${input.id}`
    case 'focus_scene_target':
      return input.target === null || typeof input.target === 'string' ? null : 'target must be a string or null'
    case 'render_scene':
      return sceneTypes.includes(String(input.type)) ? null : `unknown scene ${input.type}`
    case 'run_action': {
      const w = widgetById[String(input.widget)]
      if (!w) return `unknown widget ${input.widget}`
      const a = w.actions[String(input.action)]
      if (!a) return `unknown action ${input.widget}.${input.action}; available: ${Object.keys(w.actions).join(', ')}`
      return validateArgs(a.args, input.args)
    }
    case 'set_timeline': {
      const t = Number(input.t)
      return t === -1 || (t >= 0 && t <= 24) ? null : 't must be 0–24 or -1'
    }
    default:
      return `unknown tool ${name}`
  }
}
