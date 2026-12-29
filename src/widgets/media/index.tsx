import { lazy } from 'react'
import { z } from 'zod'
import { defineWidget } from '../contract'

type Stat = { playing: boolean; queued: number }

function WaveMini({ stat, active }: { stat: Stat; active: boolean }) {
  return (
    <svg viewBox="0 0 56 56" className="pv">
      {Array.from({ length: 9 }).map((_, i) => {
        const h = stat.playing ? 8 + Math.abs(Math.sin(i * 1.3)) * 22 : 4 + (i % 3) * 3
        return <rect key={i} x={10 + i * 4.2} y={28 - h / 2} width="2.4" height={h} rx="1.2" fill={active ? 'var(--gold)' : 'var(--teal)'} opacity={0.4 + (i % 3) * 0.2} className={stat.playing ? 'wave' : ''} style={{ animationDelay: `${i * 0.12}s` }} />
      })}
    </svg>
  )
}

export default defineWidget<Stat>({
  id: 'media',
  name: 'Media',
  order: 7,
  pod: {
    selectStat: (s) => ({ playing: s.media.nowPlaying !== null, queued: s.media.items.length }),
    formatStat: (st) => (st.playing ? 'playing' : `${st.queued} queued`),
    Visual: WaveMini,
  },
  Panel: lazy(() => import('./MediaPanel')),
  scenes: ['idle'],
  actions: {
    play: { description: 'Play a queued item by title', args: z.object({ title: z.string() }), run: async () => ({ ok: true, summary: 'Playing' }) },
  },
  intents: [/\b(play|music|album|podcast|film|movie|watch|listen|media)\b/i],
})
