import { lazy } from 'react'
import { z } from 'zod'
import { defineWidget } from '../contract'
import { startNews } from '@/adapters/news'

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
  init: () => startNews(),
  actions: {
    headlines: {
      description: 'Read the top headlines',
      args: z.object({ count: z.number().int().min(1).max(5).default(3) }),
      run: async () => ({ ok: true, summary: 'Headlines read' }),
    },
    refresh: {
      description: 'Refresh the news feeds now',
      args: z.object({}),
      run: async () => {
        const res = await fetch('/api/news?refresh=1')
        if (!res.ok) return { ok: false, error: `server ${res.status}` }
        const data = (await res.json()) as { items: { id: string; title: string; source: string; at: number; url: string }[]; errors: string[] }
        const { useStore } = await import('@/store')
        useStore.getState().patch('news', { items: data.items, source: 'rss', errors: data.errors })
        return { ok: true, summary: `${data.items.length} items` }
      },
    },
  },
  intents: [/\b(news|headline|happening|weather|forecast|snow|rain)\b/i],
})
