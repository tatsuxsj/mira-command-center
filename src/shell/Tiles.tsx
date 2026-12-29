import { AnimatePresence, motion } from 'motion/react'
import { useStore } from '@/store'
import { TILE_H, TILE_W, tileCenter } from '@/lib/layout'
import { delay, sec, tr, D } from '@/tokens/motion'

/** Four context tiles flanking Mira on the landing. They leave when a widget opens. */
export function Tiles() {
  const { w, h } = useStore((s) => s.viewport)
  const landing = useStore((s) => s.layout.mode === 'landing')
  return (
    <AnimatePresence>
      {landing &&
        ([0, 1, 2, 3] as const).map((i) => {
          const c = tileCenter(i, w, h)
          const side = i < 2 ? 'left' : 'right'
          return (
            <motion.div
              key={i}
              className="tile-slot"
              style={{ left: c.x - TILE_W / 2, top: c.y - TILE_H / 2, width: TILE_W, height: TILE_H }}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0, transition: { ...tr.enter(), delay: sec(delay.tiles[i]) } }}
              exit={{ opacity: 0, y: 24, transition: { duration: sec(D('state')) } }}
            >
              <div className={`tile ${side}`}>
                <span className="brackets" aria-hidden />
                {i === 0 && <WeatherTile />}
                {i === 1 && <HouseTile />}
                {i === 2 && <ClockTile />}
                {i === 3 && <EvTile />}
              </div>
            </motion.div>
          )
        })}
    </AnimatePresence>
  )
}

function WeatherTile() {
  const wx = useStore((s) => s.weather)
  return (
    <>
      <div className="tile-head">
        <span className="label">Weather</span>
        <span className="mono dim">{wx.condition}</span>
      </div>
      <div className="tile-big mono">
        {wx.tempC}°<span className="unit">C</span>
      </div>
      <svg className="rain" viewBox="0 0 160 60" aria-hidden>
        {Array.from({ length: 14 }).map((_, i) => (
          <line key={i} x1={8 + i * 11} y1="0" x2={2 + i * 11} y2="18" stroke="var(--teal)" strokeOpacity="0.55" strokeWidth="1.2" style={{ animationDelay: `${(i % 5) * 0.23}s` }} />
        ))}
      </svg>
      <div className="tile-foot mono">{wx.rainMm} mm · next hour</div>
    </>
  )
}

function HouseTile() {
  const rooms = useStore((s) => s.home.rooms)
  const lit = rooms.filter((r) => r.lightsOn).length
  const main = rooms.filter((r) => r.floor === 'main' && r.id !== 'garage').slice(0, 9)
  return (
    <>
      <div className="tile-head">
        <span className="label">House</span>
        <span className="mono dim">{lit} lit</span>
      </div>
      <svg className="iso" viewBox="0 0 160 80" aria-hidden>
        <g transform="translate(80 18)">
          {main.map((r, i) => {
            const col = i % 3
            const row = Math.floor(i / 3)
            const x = (col - row) * 22
            const y = (col + row) * 11
            return (
              <g key={r.id} transform={`translate(${x} ${y})`}>
                <polygon points="0,-10 22,0 0,10 -22,0" fill={r.lightsOn ? 'var(--gold-32)' : 'var(--teal-08)'} stroke={r.lightsOn ? 'var(--gold)' : 'var(--teal)'} strokeOpacity={r.lightsOn ? 0.9 : 0.4} />
                {r.lightsOn && <polygon points="0,-10 22,0 0,10 -22,0" fill="var(--gold)" opacity="0.18" className="room-glow" />}
              </g>
            )
          })}
        </g>
      </svg>
      <div className="tile-foot mono">{rooms.find((r) => r.occupied)?.name ?? 'quiet'} · occupied</div>
    </>
  )
}

function ClockTile() {
  const now = useStore((s) => s.clock.now)
  const next = useStore((s) => [...s.calendar.events].sort((a, b) => a.start - b.start).find((e) => e.end > s.clock.now && e.where && e.where !== 'Home' && e.where !== 'Meet'))
  const d = new Date(now)
  const hr = d.getHours() % 12
  const min = d.getMinutes()
  const hourA = ((hr + min / 60) / 12) * 360
  const minA = (min / 60) * 360
  const leaveBy = next ? next.start - 27 * 60000 : null
  const leaveA = leaveBy ? (((new Date(leaveBy).getHours() % 12) + new Date(leaveBy).getMinutes() / 60) / 12) * 360 : null
  const arc = (from: number, to: number, r: number) => {
    const f = ((from - 90) * Math.PI) / 180
    const t = ((to - 90) * Math.PI) / 180
    const sweep = ((to - from) % 360) + (to < from ? 360 : 0)
    return `M ${40 + r * Math.cos(f)} ${40 + r * Math.sin(f)} A ${r} ${r} 0 ${sweep > 180 ? 1 : 0} 1 ${40 + r * Math.cos(t)} ${40 + r * Math.sin(t)}`
  }
  return (
    <>
      <div className="tile-head">
        <span className="label">Leave by</span>
        <span className="mono dim">{leaveBy ? new Date(leaveBy).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '—'}</span>
      </div>
      <div className="clockface">
        <svg viewBox="0 0 80 80" width="76" height="76" aria-hidden>
          <circle cx="40" cy="40" r="34" fill="none" stroke="var(--teal)" strokeOpacity="0.3" />
          {Array.from({ length: 12 }).map((_, i) => {
            const a = (i / 12) * Math.PI * 2
            return <line key={i} x1={40 + 31 * Math.cos(a)} y1={40 + 31 * Math.sin(a)} x2={40 + 34 * Math.cos(a)} y2={40 + 34 * Math.sin(a)} stroke="var(--teal)" strokeOpacity="0.5" />
          })}
          {leaveA !== null && <path d={arc(hourA, leaveA, 34)} fill="none" stroke="var(--gold)" strokeWidth="2.5" strokeLinecap="round" />}
          <line x1="40" y1="40" x2={40 + 18 * Math.cos(((hourA - 90) * Math.PI) / 180)} y2={40 + 18 * Math.sin(((hourA - 90) * Math.PI) / 180)} stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
          <line x1="40" y1="40" x2={40 + 27 * Math.cos(((minA - 90) * Math.PI) / 180)} y2={40 + 27 * Math.sin(((minA - 90) * Math.PI) / 180)} stroke="var(--teal)" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="40" cy="40" r="2" fill="var(--gold)" />
        </svg>
        <div className="clock-side">
          <div className="tile-big mono small">{d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}</div>
          <div className="tile-foot mono">{next ? `${next.title} · ${next.where}` : 'no travel today'}</div>
        </div>
      </div>
    </>
  )
}

function EvTile() {
  const v = useStore((s) => s.vehicle)
  return (
    <>
      <div className="tile-head">
        <span className="label">{v.name}</span>
        <span className="mono dim">{v.charging ? 'charging' : v.pluggedIn ? 'plugged in' : 'parked'}</span>
      </div>
      <div className="tile-big mono">
        {Math.round(v.soc * 100)}
        <span className="unit">%</span>
      </div>
      <div className="battery" aria-hidden>
        <div className={`battery-fill ${v.charging ? 'shimmer' : ''}`} style={{ width: `${v.soc * 100}%` }} />
        {v.charging && (
          <svg className="bolt" viewBox="0 0 12 20" width="10" height="16">
            <path d="M7 0 L0 11 L5 11 L4 20 L12 8 L7 8 Z" fill="var(--gold)" />
          </svg>
        )}
      </div>
      <div className="tile-foot mono">{Math.round(v.rangeKm * (v.soc / 0.62))} km · 80% by 06:40</div>
    </>
  )
}
