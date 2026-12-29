import type { ComponentType, LazyExoticComponent } from 'react'
import type { z } from 'zod'
import type { HelmState } from '@/store'
import type { SceneType } from '@/scene/types'

export type WidgetId =
  | 'mira'
  | 'home'
  | 'calendar'
  | 'energy'
  | 'news'
  | 'vehicle'
  | 'projects'
  | 'media'

export interface ChatCard {
  id: string
  title: string
  body: string
  widget?: WidgetId
}

export interface WidgetContext {
  scene: {
    show: (type: SceneType, props?: Record<string, unknown>) => void
    focus: (target: string | null) => void
    setTimeline: (t: number) => void
  }
  speak: (text: string) => void
  attachCard: (card: ChatCard) => void
  openWidget: (id: WidgetId, focus?: string) => void
}

export interface PanelProps {
  focus?: string
  ctx: WidgetContext
}

export type ActionResult = { ok: true; summary: string; card?: ChatCard } | { ok: false; error: string }

export interface ActionDef<A extends z.ZodTypeAny = z.ZodTypeAny> {
  description: string
  args: A
  /** Changes the world (lights, climate, blinds). Mira confirms aloud when the ask is ambiguous. */
  mutates?: boolean
  run: (args: z.infer<A>, ctx: WidgetContext) => Promise<ActionResult>
}

export interface WidgetDefinition<Stat = unknown> {
  id: WidgetId
  name: string
  order: number
  pod: {
    /** Stable, cheap selector. Runs through useStore(selector, shallow). */
    selectStat: (s: HelmState) => Stat
    /** Mono text under the micro-visual. */
    formatStat: (stat: Stat) => string
    /** 56×56 micro-visual. Renders from the stat alone. */
    Visual: ComponentType<{ stat: Stat; active: boolean }>
  }
  Panel: LazyExoticComponent<ComponentType<PanelProps>>
  /**
   * 'glass' (default): the shell wraps the panel in one glass surface with brackets.
   * 'scene': the panel is transparent and composes its own glass pieces around a slot where the
   * world canvas shows through (Home).
   */
  layout?: 'glass' | 'scene'
  scenes: readonly SceneType[]
  actions: Record<string, ActionDef>
  intents?: readonly RegExp[]
  init?: (ctx: WidgetContext) => () => void
}

/** Identity helper that pins the Stat generic so selector, formatter and visual agree. */
export function defineWidget<Stat>(def: WidgetDefinition<Stat>): WidgetDefinition<Stat> {
  return def
}

// Erases the Stat generic for registry storage.
export type AnyWidget = WidgetDefinition<any> // eslint-disable-line @typescript-eslint/no-explicit-any
