import { lazy } from 'react'
import { z } from 'zod'
import { defineWidget } from '../contract'

type Stat = { count: number; fresh: number }

function FeedMini({ stat, active }: { stat: Stat; active: boolean }) {
  return (
    <svg viewBox="0 0 56 56" className="pv">
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(10 ${14 + i * 9})`}>
          <rect x="0" y="0" width="6" height="4" rx="1" fill={i < stat.fresh ? 'var(--gold)' : 'var(--teal)'} opacity={i < stat.fresh ? 0.9 : 0.4} />
          <rect x="10" y="1" width={26 - i * 4} height="2" rx="1" fill={active ? 'var(--teal)' : 'var(--teal)'} opacity="0.55" />
        </g>
      ))}
    </svg>
  )
}

export default defineWidget<Stat>({
  id: 'news',
  name: 'News',
  order: 4,
  pod: {
    selectStat: (s) => ({ count: s.news.items.length, fresh: s.news.items.filter((n) => s.clock.now - n.at < 3 * 3600_000).length }),
    formatStat: (st) => `${st.fresh} new`,
    Visual: FeedMini,
  },
  Panel: lazy(() => import('./NewsPanel')),
  scenes: ['idle'],
  actions: {
    headlines: {
      description: 'Read the top headlines',
      args: z.object({ count: z.number().int().min(1).max(5).default(3) }),
      run: async () => ({ ok: true, summary: 'Headlines read' }),
    },
  },
  intents: [/\b(news|headline|happening|weather|forecast|snow|rain)\b/i],
})
