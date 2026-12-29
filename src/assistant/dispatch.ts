/**
 * Performs validated tool calls from the model. The server already checked each call against
 * the registry; the client re-validates against the live definitions and performs it.
 */
import { useStore } from '@/store'
import type { SceneType } from '@/scene/types'
import type { WidgetId } from '@/widgets/contract'
import { byId, widgetIds } from '@/widgets/registry'
import { contextFor } from './context'

export interface DispatchResult {
  ok: boolean
  summary: string
}

const sceneTypes: SceneType[] = ['idle', 'house.schematic', 'house.splat', 'chart.3d', 'vehicle']

export async function dispatch(name: string, input: Record<string, unknown>): Promise<DispatchResult> {
  const st = useStore.getState()
  switch (name) {
    case 'open_widget': {
      const id = String(input.id) as WidgetId
      if (!widgetIds.includes(id)) return { ok: false, summary: `unknown widget ${id}` }
      const focus = typeof input.focus === 'string' && input.focus ? input.focus : undefined
      st.openWidget(id, focus)
      if (focus && id === 'home') st.focusScene(focus)
      return { ok: true, summary: `opened ${byId[id].name}${focus ? ` · ${focus}` : ''}` }
    }
    case 'focus_scene_target': {
      const t = input.target
      st.focusScene(typeof t === 'string' ? t : null)
      return { ok: true, summary: t ? `focused ${t}` : 'focus cleared' }
    }
    case 'render_scene': {
      const type = String(input.type) as SceneType
      if (!sceneTypes.includes(type)) return { ok: false, summary: `unknown scene ${type}` }
      const active = st.layout.mode === 'widget' ? st.layout.active : null
      if (active && !byId[active].scenes.includes(type)) return { ok: false, summary: `${active} may not show ${type}` }
      st.showScene(type)
      return { ok: true, summary: `scene ${type}` }
    }
    case 'run_action': {
      const widget = String(input.widget) as WidgetId
      const def = byId[widget]
      if (!def) return { ok: false, summary: `unknown widget ${widget}` }
      const action = def.actions[String(input.action)]
      if (!action) return { ok: false, summary: `unknown action ${widget}.${input.action}` }
      const parsed = action.args.safeParse(input.args ?? {})
      if (!parsed.success) return { ok: false, summary: `bad args for ${widget}.${input.action}: ${parsed.error.issues.map((i) => i.message).join(', ')}` }
      const result = await action.run(parsed.data, contextFor(widget))
      return result.ok ? { ok: true, summary: result.summary } : { ok: false, summary: result.error }
    }
    case 'set_timeline': {
      const t = Number(input.t)
      st.setTimeline(t < 0 ? NaN : Math.max(0, Math.min(24, t)))
      return { ok: true, summary: t < 0 ? 'live' : `replay ${t}` }
    }
    case 'speak':
      return { ok: true, summary: 'spoken' }
    default:
      return { ok: false, summary: `unknown tool ${name}` }
  }
}
