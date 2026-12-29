import { lazy } from 'react'
import { z } from 'zod'
import { defineWidget } from '../contract'

/** Flat on purpose: the pod selector runs through a shallow compare, nested objects would re-render every frame. */
type Stat = { today: number; nextTitle: string | null; nextStart: number; hour: number }

function ClockMini({ stat, active }: { stat: Stat; active: boolean }) {
  const a = ((stat.hour % 12) / 12) * Math.PI * 2 - Math.PI / 2
  const nextA = stat.nextTitle ? (((new Date(stat.nextStart).getHours() + new Date(stat.nextStart).getMinutes() / 60) % 12) / 12) * Math.PI * 2 - Math.PI / 2 : a
  const r = 20
  const arc = (from: number, to: number) => {
    const large = to - from > Math.PI ? 1 : 0
    return `M ${28 + r * Math.cos(from)} ${28 + r * Math.sin(from)} A ${r} ${r} 0 ${large} 1 ${28 + r * Math.cos(to)} ${28 + r * Math.sin(to)}`
  }
  return (
    <svg viewBox="0 0 56 56" className="pv">
      <circle cx="28" cy="28" r={r} fill="none" stroke="var(--teal)" strokeOpacity="0.35" />
      {stat.nextTitle && <path d={arc(a, nextA)} fill="none" stroke="var(--gold)" strokeWidth="2" strokeLinecap="round" />}
      <line x1="28" y1="28" x2={28 + 13 * Math.cos(a)} y2={28 + 13 * Math.sin(a)} stroke={active ? 'var(--gold)' : 'var(--teal)'} strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="28" cy="28" r="1.5" fill="var(--teal)" />
    </svg>
  )
}

export default defineWidget<Stat>({
  id: 'calendar',
  name: 'Calendar',
  order: 2,
  pod: {
    selectStat: (s) => {
      const now = s.clock.now
      const todayEnd = new Date(now).setHours(23, 59, 59, 999)
      const upcoming = s.calendar.events.filter((e) => e.end > now && e.start < todayEnd).sort((a, b) => a.start - b.start)
      const n = upcoming[0]
      return { today: upcoming.length, nextTitle: n?.title ?? null, nextStart: n?.start ?? 0, hour: new Date(now).getHours() + new Date(now).getMinutes() / 60 }
    },
    formatStat: (st) => (st.today ? `${st.today} today` : 'clear'),
    Visual: ClockMini,
  },
  Panel: lazy(() => import('./CalendarPanel')),
  scenes: ['idle'],
  actions: {
    next_event: {
      description: 'Say the next calendar event',
      args: z.object({}),
      run: async () => ({ ok: true, summary: 'Next event read' }),
    },
  },
  intents: [/\b(calendar|meeting|event|schedule|today|tomorrow|when is|appointment|leave by)\b/i],
})
