import { lazy } from 'react'
import { z } from 'zod'
import { defineWidget } from '../contract'

type Stat = { soc: number; charging: boolean; rangeKm: number }

function BatteryMini({ stat, active }: { stat: Stat; active: boolean }) {
  const w = 34 * stat.soc
  return (
    <svg viewBox="0 0 56 56" className="pv">
      <rect x="9" y="20" width="36" height="16" rx="3" fill="none" stroke={active ? 'var(--gold)' : 'var(--teal)'} strokeOpacity="0.7" />
      <rect x="45.5" y="25" width="3" height="6" rx="1" fill="var(--teal)" opacity="0.7" />
      <rect x="10" y="21" width={w} height="14" rx="2" fill="var(--teal)" opacity="0.55" className={stat.charging ? 'shimmer' : ''} />
      {stat.charging && <path d="M30 18 L24 29 L29 29 L26 38 L33 26 L28 26 Z" fill="var(--gold)" />}
    </svg>
  )
}

export default defineWidget<Stat>({
  id: 'vehicle',
  name: 'Vehicle',
  order: 5,
  pod: {
    selectStat: (s) => ({ soc: s.vehicle.soc, charging: s.vehicle.charging, rangeKm: s.vehicle.rangeKm }),
    formatStat: (st) => `${Math.round(st.soc * 100)}%`,
    Visual: BatteryMini,
  },
  Panel: lazy(() => import('./VehiclePanel')),
  scenes: ['vehicle'],
  actions: {
    charge_status: {
      description: 'Report battery level, range and charging state',
      args: z.object({}),
      run: async () => ({ ok: true, summary: 'Charge reported' }),
    },
  },
  intents: [/\b(car|vehicle|ev|battery|charge|charging|range|ioniq|drive)\b/i],
})
