/**
 * Ask routing for milestone 3: regex intents from the registry, local answers from the
 * store. The Claude server replaces localAnswer() in milestone 6; routing stays.
 */
import { useStore, type HelmState } from '@/store'
import type { WidgetId } from '@/widgets/contract'
import { widgets } from '@/widgets/registry'
import { speak } from './context'

const t = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

function localAnswer(id: WidgetId, q: string, s: HelmState): string {
  switch (id) {
    case 'home': {
      const lit = s.home.rooms.filter((r) => r.lightsOn)
      if (/garage|door/i.test(q)) return s.home.alerts.length ? `The garage door has been open for a while. I've brought up the garage.` : 'The garage is closed.'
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

export function routeAsk(raw: string): void {
  const q = raw.trim()
  if (!q) return
  const st = useStore.getState()
  st.pushMessage({ role: 'user', text: q })

  const match = widgets.find((w) => w.intents?.some((re) => re.test(q))) ?? widgets.find((w) => w.id === 'mira')!
  const focus = match.id === 'home' && /garage|door/i.test(q) ? 'garage' : undefined
  st.openWidget(match.id, focus)

  const answer = localAnswer(match.id, q, useStore.getState())
  st.pushMessage({
    role: 'mira',
    text: answer,
    cards: match.id === 'mira' ? undefined : [{ id: `${match.id}-${Date.now()}`, title: match.name, body: match.pod.formatStat(match.pod.selectStat(useStore.getState())), widget: match.id }],
  })
  speak(answer)
}
