/**
 * Ask routing. Regex intents from the registry open the right widget at once (D-016). The
 * answer then comes from the server (Claude, streamed, with validated tool calls) when it is
 * reachable and has credentials, else from the templated local answers below.
 */
import { useStore, type HelmState } from '@/store'
import type { WidgetId } from '@/widgets/contract'
import { widgets } from '@/widgets/registry'
import { ask, health } from './client'
import { dispatch } from './dispatch'
import { showAnswer, speak } from './context'
import { snapshot } from './snapshot'

const t = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

export function localAnswer(id: WidgetId, q: string, s: HelmState): string {
  switch (id) {
    case 'home': {
      const lit = s.home.rooms.filter((r) => r.lightsOn)
      if (/door/i.test(q)) return s.home.alerts.length ? `The back door has been open for a while. I've brought up the entertainment room, where the back door is.` : 'All doors are closed.'
      if (/temp|warm|cold|thermostat/i.test(q)) {
        const k = s.home.rooms.find((r) => r.id === 'main-kitchen')
        return `The kitchen is ${k?.temp.toFixed(1)} degrees. Average inside is ${(s.home.rooms.reduce((a, r) => a + r.temp, 0) / s.home.rooms.length).toFixed(1)}.`
      }
      return `${lit.length} of ${s.home.rooms.length} rooms are lit: ${lit.map((r) => r.name.toLowerCase()).slice(0, 3).join(', ')}${lit.length > 3 ? ' and more' : ''}.`
    }
    case 'calendar': {
      const next = [...s.calendar.events].sort((a, b) => a.start - b.start).find((e) => e.end > s.clock.now)
      return next ? `Next is ${next.title} at ${t(next.start)}${next.where ? `, ${next.where}` : ''}.` : 'Nothing else today.'
    }
    case 'energy':
      return `Drawing ${s.energy.kw.toFixed(1)} kilowatts now, ${s.energy.todayKwh.toFixed(1)} kilowatt hours so far today.`
    case 'news': {
      if (/weather|forecast|snow|rain/i.test(q)) return `${s.weather.tempC} degrees and ${s.weather.condition === 'rain' ? 'raining' : s.weather.condition}. Snow squalls are possible overnight.`
      return `Top story: ${s.news.items[0]?.title ?? 'nothing new'}.`
    }
    case 'vehicle':
      return `The ${s.vehicle.name} is at ${Math.round(s.vehicle.soc * 100)} percent${s.vehicle.charging ? ' and charging' : ''}, about ${s.vehicle.rangeKm} kilometres.`
    case 'projects': {
      const b = s.projects.items.filter((p) => p.status === 'blocked')
      return b.length ? `${b.length} project${b.length > 1 ? 's are' : ' is'} blocked: ${b.map((p) => p.name).join(', ')}.` : 'Nothing is blocked.'
    }
    case 'media':
      return s.media.nowPlaying ? 'Something is already playing.' : `You were partway through ${s.media.items[0]?.title}. Want me to continue it?`
    case 'mira':
      return /who are you|what can you/i.test(q)
        ? "I'm Mira. I run the house from here. Ask me about rooms, the calendar, energy, news, the car, projects or media."
        : 'Hello James. What do you need?'
  }
}

/** Probe the server once at boot and every minute; the UI shows which brain is answering. */
export function watchServer(): () => void {
  const probe = async () => {
    const h = await health()
    const st = useStore.getState()
    st.patch('assistant', { server: !h ? 'offline' : h.anthropic ? 'ready' : 'nokey', model: h?.model ?? null })
  }
  void probe()
  const timer = window.setInterval(probe, 60_000)
  return () => window.clearInterval(timer)
}

let inflight: AbortController | null = null

export async function routeAsk(raw: string): Promise<void> {
  const q = raw.trim()
  if (!q) return
  const st = useStore.getState()
  st.pushMessage({ role: 'user', text: q })

  // 1. intent routing opens the widget immediately, whichever brain answers
  const match = widgets.find((w) => w.intents?.some((re) => re.test(q))) ?? widgets.find((w) => w.id === 'mira')!
  const focus = match.id === 'home' && /door/i.test(q) ? 'entertainment-room' : undefined
  st.openWidget(match.id, focus)
  if (focus) st.focusScene(focus)

  // 2. the model, when the server can reach it
  if (st.assistant.server === 'ready') {
    inflight?.abort()
    inflight = new AbortController()
    const id = st.pushMessage({ role: 'mira', text: '', streaming: true, via: 'model' })
    const history = useStore
      .getState()
      .assistant.thread.filter((m) => m.id !== id && m.text)
      .slice(-10)
      .map((m) => ({ role: m.role, text: m.text }))
    let text = ''
    let failed: string | null = null
    try {
      for await (const ev of ask(history, snapshot(useStore.getState()), inflight.signal)) {
        switch (ev.type) {
          case 'text':
            text += ev.delta
            useStore.getState().updateMessage(id, { text })
            showAnswer(text)
            break
          case 'tool': {
            const r = await dispatch(ev.name, ev.input)
            useStore.getState().updateMessage(id, (m) => ({
              cards: [...(m.cards ?? []), { id: `${id}-${ev.name}-${(m.cards?.length ?? 0) + 1}`, title: ev.name.replace(/_/g, ' '), body: r.summary }],
            }))
            break
          }
          case 'tool_error':
            console.warn('[helm] model tool call rejected', ev.name, ev.error)
            break
          case 'error':
            failed = ev.message
            break
          case 'done':
            break
        }
      }
    } catch (e) {
      failed = e instanceof Error ? e.message : String(e)
    }
    if (!failed && text.trim()) {
      useStore.getState().updateMessage(id, { streaming: false, text })
      speak(text.trim())
      return
    }
    // fall through to the local answer; keep the failure visible in the thread
    useStore.getState().updateMessage(id, { streaming: false, via: 'local', text: '', cards: failed ? [{ id: `${id}-err`, title: 'server', body: failed }] : undefined })
  }

  // 3. local templated answer
  const answer = localAnswer(match.id, q, useStore.getState())
  const live = useStore.getState()
  const last = live.assistant.thread[live.assistant.thread.length - 1]
  if (last && last.role === 'mira' && !last.text) live.updateMessage(last.id, { text: answer, via: 'local' })
  else
    live.pushMessage({
      role: 'mira',
      text: answer,
      via: 'local',
      cards: match.id === 'mira' ? undefined : [{ id: `${match.id}-${Date.now()}`, title: match.name, body: match.pod.formatStat(match.pod.selectStat(live)), widget: match.id }],
    })
  speak(answer)
}
