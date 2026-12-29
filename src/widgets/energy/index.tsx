import { lazy } from 'react'
import { z } from 'zod'
import { defineWidget } from '../contract'

type Stat = { kw: number; bars: number[] }

function BarsMini({ stat, active }: { stat: Stat; active: boolean }) {
  const bars = stat.bars.slice(-12)
  const max = Math.max(1, ...bars)
  return (
    <svg viewBox="0 0 56 56" className="pv">
      {bars.map((v, i) => {
        const h = 6 + (v / max) * 30
        return <rect key={i} x={6 + i * 3.8} y={46 - h} width="2.4" height={h} rx="1" fill={i === bars.length - 1 ? 'var(--gold)' : active ? 'var(--teal)' : 'var(--teal)'} opacity={i === bars.length - 1 ? 1 : 0.35 + (i / bars.length) * 0.5} />
      })}
      <line x1="6" y1="46.5" x2="50" y2="46.5" stroke="var(--teal)" strokeOpacity="0.3" />
    </svg>
  )
}

export default defineWidget<Stat>({
  id: 'energy',
  name: 'Energy',
  order: 3,
  pod: {
    selectStat: (s) => ({ kw: s.energy.kw, bars: s.energy.history }),
    formatStat: (st) => `${st.kw.toFixed(2)} kW`,
    Visual: BarsMini,
  },
  Panel: lazy(() => import('./EnergyPanel')),
  scenes: ['chart.3d'],
  actions: {
    usage_today: {
      description: 'Report energy used today in kWh',
      args: z.object({}),
      run: async () => ({ ok: true, summary: 'Usage reported' }),
    },
  },
  intents: [/\b(energy|power|kwh|kw|solar|electric|usage|consumption|bill)\b/i],
})
