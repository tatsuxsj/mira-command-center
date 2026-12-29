import { lazy } from 'react'
import { z } from 'zod'
import { defineWidget } from '../contract'
import { useStore } from '@/store'

type Stat = { lit: number; total: number; temp: number; alert: boolean }

function IsoHouseMini({ stat, active }: { stat: Stat; active: boolean }) {
  // Four rooms as iso quads; lit count fills from the left.
  const cells = [0, 1, 2, 3]
  const litN = Math.min(4, Math.round((stat.lit / Math.max(1, stat.total)) * 4))
  return (
    <svg viewBox="0 0 56 56" className="pv">
      <g transform="translate(28 30)">
        {cells.map((i) => {
          const ox = ((i % 2) - (i >> 1)) * 12
          const oy = ((i % 2) + (i >> 1)) * 6 - 6
          const lit = i < litN
          return (
            <g key={i} transform={`translate(${ox} ${oy})`}>
              <polygon points="0,-6 12,0 0,6 -12,0" fill={lit ? 'var(--gold-32)' : 'var(--teal-08)'} stroke={lit ? 'var(--gold)' : 'var(--teal)'} strokeOpacity={lit ? 0.9 : 0.5} strokeWidth="1" />
            </g>
          )
        })}
        <polygon points="-24,-6 0,-18 24,-6" fill="none" stroke={active ? 'var(--gold)' : 'var(--teal)'} strokeOpacity="0.6" strokeWidth="1" />
        {stat.alert && <circle cx="22" cy="-16" r="3" fill="var(--amber)" />}
      </g>
    </svg>
  )
}

export default defineWidget<Stat>({
  id: 'home',
  name: 'Home',
  order: 1,
  pod: {
    selectStat: (s) => {
      const rooms = s.home.rooms
      const inside = rooms.filter((r) => r.floor !== 'exterior' && r.id !== 'garage')
      const temp = inside.length ? inside.reduce((a, r) => a + r.temp, 0) / inside.length : 0
      return { lit: rooms.filter((r) => r.lightsOn).length, total: rooms.length, temp, alert: s.home.alert !== null }
    },
    formatStat: (st) => `${st.temp.toFixed(1)}°`,
    Visual: IsoHouseMini,
  },
  Panel: lazy(() => import('./HomePanel')),
  scenes: ['house.schematic', 'house.splat'],
  actions: {
    set_light: {
      description: 'Turn a room light on or off',
      args: z.object({ room: z.string(), on: z.boolean() }),
      mutates: true,
      run: async ({ room, on }) => {
        const st = useStore.getState()
        const rooms = st.home.rooms.map((r) => (r.id === room ? { ...r, lightsOn: on } : r))
        st.patch('home', { rooms })
        const name = rooms.find((r) => r.id === room)?.name ?? room
        return { ok: true, summary: `${name} lights ${on ? 'on' : 'off'}` }
      },
    },
    show_room: {
      description: 'Fly the camera to a room',
      args: z.object({ room: z.string() }),
      run: async ({ room }, ctx) => {
        ctx.openWidget('home', room)
        ctx.scene.focus(room)
        return { ok: true, summary: `Showing ${room}` }
      },
    },
  },
  intents: [/\b(light|lamp|temp|thermostat|blind|room|garage|kitchen|bedroom|office|house|home|door)\b/i],
})
