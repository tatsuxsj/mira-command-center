import { lazy } from 'react'
import { z } from 'zod'
import { defineWidget } from '../contract'
import { useStore } from '@/store'
import { homeAdapter, roomById } from '@/adapters/home'

type Stat = { lit: number; total: number; temp: number; alert: boolean }

function IsoHouseMini({ stat, active }: { stat: Stat; active: boolean }) {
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

const RoomId = z.string().refine((id) => id in roomById, 'unknown room')

export default defineWidget<Stat>({
  id: 'home',
  name: 'Home',
  order: 1,
  pod: {
    selectStat: (s) => {
      const rooms = s.home.rooms
      const inside = rooms.filter((r) => r.floor !== 'exterior')
      const temp = inside.length ? inside.reduce((a, r) => a + r.temp, 0) / inside.length : 0
      return { lit: rooms.filter((r) => r.lightsOn).length, total: rooms.length, temp, alert: s.home.alerts.length > 0 }
    },
    formatStat: (st) => (st.total ? `${st.temp.toFixed(1)}°` : '—'),
    Visual: IsoHouseMini,
  },
  Panel: lazy(() => import('./HomePanel')),
  layout: 'scene',
  scenes: ['house.schematic', 'house.splat'],
  /** Subscribe the adapter once at shell mount; the store's home slice is a mirror of the adapter. */
  init: () =>
    homeAdapter.subscribe((snap) => {
      useStore.getState().patch('home', { rooms: snap.rooms, alerts: snap.alerts, outdoorC: snap.outdoorC, adapter: homeAdapter.name })
    }),
  actions: {
    set_light: {
      description: 'Turn all lights in a room on or off',
      args: z.object({ room: RoomId, on: z.boolean() }),
      mutates: true,
      run: async ({ room, on }) => {
        await homeAdapter.call({ type: 'room_lights', room, on })
        return { ok: true, summary: `${roomById[room]!.name} lights ${on ? 'on' : 'off'}` }
      },
    },
    set_climate: {
      description: 'Set a room target temperature in °C',
      args: z.object({ room: RoomId, target: z.number().min(10).max(30) }),
      mutates: true,
      run: async ({ room, target }) => {
        await homeAdapter.call({ type: 'climate', room, setpoint: target })
        return { ok: true, summary: `${roomById[room]!.name} set to ${target}°` }
      },
    },
    set_blinds: {
      description: 'Open or close a room\'s blinds (0 closed … 1 open)',
      args: z.object({ room: RoomId, position: z.number().min(0).max(1) }),
      mutates: true,
      run: async ({ room, position }) => {
        await homeAdapter.call({ type: 'blind', room, position })
        return { ok: true, summary: `${roomById[room]!.name} blinds ${position > 0.5 ? 'open' : 'closed'}` }
      },
    },
    clear_door_alert: {
      description: 'Mark the back door closed and clear its alert',
      args: z.object({}),
      mutates: true,
      run: async () => {
        await homeAdapter.call({ type: 'cover', device: 'back-door', open: false })
        return { ok: true, summary: 'Back door marked closed' }
      },
    },
    show_room: {
      description: 'Fly the camera to a room',
      args: z.object({ room: RoomId }),
      run: async ({ room }, ctx) => {
        ctx.openWidget('home', room)
        ctx.scene.focus(room)
        return { ok: true, summary: `Showing ${roomById[room]!.name}` }
      },
    },
    show_mode: {
      description: 'Switch between schematic and photoreal',
      args: z.object({ mode: z.enum(['schematic', 'photoreal']) }),
      run: async ({ mode }, ctx) => {
        ctx.scene.show(mode === 'schematic' ? 'house.schematic' : 'house.splat')
        return { ok: true, summary: `${mode} view` }
      },
    },
  },
  intents: [/\b(light|lamp|temp|thermostat|blind|room|porch|kitchen|bedroom|office|house|home|door|laundry|bath|basement|deck)\b/i],
})
