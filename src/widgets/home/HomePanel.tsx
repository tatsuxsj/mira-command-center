import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '@/store'
import { homeAdapter, interiorRooms, levels, roomById, rooms } from '@/adapters/home'
import type { RoomLive } from '@/adapters/home'
import type { PanelProps } from '../contract'
import { Label, Note, Row, Sparkline, Stat } from '@/shell/PanelChrome'
import { HOME_HEAD_H, HOME_SIDE_W } from '@/lib/layout'
import { anchorVersion, readAnchor } from '@/scene/anchors'

const fmtHour = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`

export default function HomePanel({ focus, ctx }: PanelProps) {
  const live = useStore((s) => s.home.rooms)
  const alerts = useStore((s) => s.home.alerts)
  const adapterName = useStore((s) => s.home.adapter)
  const target = useStore((s) => s.scene.target)
  const timeline = useStore((s) => s.scene.timeline)
  const mode = useStore((s) => (s.scene.type === 'house.splat' ? 'photoreal' : 'schematic'))
  const splat = useStore((s) => s.splat)

  // the alert pill or an action may open Home with a room in focus
  useEffect(() => {
    if (focus) ctx.scene.focus(focus)
  }, [focus, ctx])

  const replay = !Number.isNaN(timeline)
  const shown: RoomLive[] = useMemo(() => (replay ? homeAdapter.at(timeline).rooms : live), [replay, timeline, live])
  const room = shown.find((r) => r.id === target) ?? null
  const lit = shown.filter((r) => r.lightsOn).length
  const inside = shown.filter((r) => interiorRooms.some((i) => i.id === r.id))
  const avg = inside.length ? inside.reduce((a, r) => a + r.temp, 0) / inside.length : NaN

  return (
    <div className="home-root">
      <header className="home-head glass">
        <div>
          <h2 className="ph-title">Home</h2>
          <div className="ph-sub mono">
            {rooms.length} rooms · {lit} lit · {Number.isFinite(avg) ? `${avg.toFixed(1)}° inside` : ''}
            {alerts[0] ? ` · ${alerts[0].text}` : ''} · {adapterName}
          </div>
        </div>
        <div className="home-head-right">
          {replay && (
            <button className="chip live" onClick={() => ctx.scene.setTimeline(NaN)}>
              replay {fmtHour(timeline)} · back to live
            </button>
          )}
          <div className="seg" role="tablist">
            {(['schematic', 'photoreal'] as const).map((m) => (
              <button key={m} role="tab" aria-selected={mode === m} className={mode === m ? 'on' : ''} onClick={() => ctx.scene.show(m === 'schematic' ? 'house.schematic' : 'house.splat')}>
                {m === 'schematic' ? 'Schematic' : 'Photoreal'}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="home-scene-area" style={{ top: HOME_HEAD_H, right: HOME_SIDE_W + 16 }}>
        {mode === 'photoreal' && splat.status !== 'ready' && (
          <div className={`splat-placeholder ${splat.status === 'missing' ? 'glass' : ''}`}>
            {splat.status === 'missing' && <span className="brackets" aria-hidden />}
            <p className="mono">
              {splat.status === 'missing' && 'house.splat · no room trained yet · see docs/PIPELINE.md'}
              {splat.status === 'loading' && `house.splat · loading ${splat.file ?? ''}…`}
              {splat.status === 'idle' && 'house.splat · starting renderer…'}
            </p>
          </div>
        )}
        {mode === 'photoreal' && splat.status === 'ready' && splat.count < 200_000 && (
          <div className="splat-notice glass">
            <span className="brackets" aria-hidden />
            <div className="label">Sparse preview, not a trained splat</div>
            <p>
              {splat.count.toLocaleString()} points from the 11 Dec walk, placed on the house footprint. The reconstruction registered the lawn and the driveway ground; the facades did not register, so there is no photoreal house yet.
            </p>
            <p className="mono">drag to orbit · wheel to zoom · double-click to reset · shift-click to pick an anchor</p>
            <p className="mono dim">next: reshoot the exterior (CAPTURE-PLAN § 4a), train on a GPU (PIPELINE § 5), drop the file in public/splats</p>
          </div>
        )}
        {mode === 'photoreal' && splat.status === 'ready' && (
          <div className="splat-badge mono">
            {splat.lastPick ? `picked · ${splat.lastPick} · copied` : `${splat.count.toLocaleString()} splats · ${splat.file}`}
            <button className="btn" onClick={() => window.dispatchEvent(new Event('helm:splat-next-view'))} title="Jump to the next capture viewpoint">
              next view ›
            </button>
          </div>
        )}
        {mode === 'schematic' && <RoomLabels rooms={shown} target={target} onPick={(id) => ctx.scene.focus(target === id ? null : id)} />}
        {mode === 'photoreal' && splat.status === 'ready' && <Hotspots rooms={shown} />}
        {mode === 'schematic' && (
        <div className="level-key mono">
          <span>
            <i className="k gold" /> lit
          </span>
          <span>
            <i className="k teal" /> {levels.main.label}
          </span>
          <span>
            <i className="k teal lower" /> {levels.lower.label}, below · pick a lower room to lift the floor
          </span>
        </div>
        )}
      </div>

      <aside className="home-side glass" style={{ width: HOME_SIDE_W, top: HOME_HEAD_H }}>
        {room ? <RoomDetail room={room} replay={replay} ctx={ctx} onBack={() => ctx.scene.focus(null)} /> : <HouseSummary rooms={shown} />}
        <Label>Replay</Label>
        <div className="replay-row">
          <input
            className="replay"
            type="range"
            min={0}
            max={23.75}
            step={0.25}
            value={replay ? timeline : new Date().getHours() + Math.floor(new Date().getMinutes() / 15) * 0.25}
            onChange={(e) => ctx.scene.setTimeline(parseFloat(e.target.value))}
            aria-label="Replay time of day"
          />
          <span className="mono replay-t">{replay ? fmtHour(timeline) : 'live'}</span>
        </div>
        <Label>Rooms</Label>
        <div className="room-list">
          {shown
            .filter((r) => r.floor !== 'exterior')
            .map((r) => (
              <button key={r.id} className={`room-row ${r.lightsOn ? 'lit' : ''} ${target === r.id ? 'sel' : ''}`} onClick={() => ctx.scene.focus(target === r.id ? null : r.id)}>
                <i className="dot" />
                <span className="room-row-n">{r.name}</span>
                <span className="mono">{r.temp.toFixed(1)}°</span>
              </button>
            ))}
        </div>
      </aside>
    </div>
  )
}

function HouseSummary({ rooms: shown }: { rooms: RoomLive[] }) {
  const inside = shown.filter((r) => interiorRooms.some((i) => i.id === r.id))
  const occupied = shown.filter((r) => r.occupied)
  const outdoor = useStore((s) => s.home.outdoorC)
  return (
    <>
      <Label>House</Label>
      <div className="stats">
        <Stat label="Inside" value={inside.length ? (inside.reduce((a, r) => a + r.temp, 0) / inside.length).toFixed(1) : '—'} unit="°" />
        <Stat label="Outside" value={Number.isFinite(outdoor) ? outdoor.toFixed(1) : '—'} unit="°" />
        <Stat label="Lit" value={String(shown.filter((r) => r.lightsOn).length)} tone="gold" />
      </div>
      <Note>{occupied.length ? `Someone is in the ${occupied.map((r) => r.name.toLowerCase()).join(' and ')}.` : 'The house is quiet.'} Click a room in the model or the list.</Note>
    </>
  )
}

function RoomDetail({ room, replay, ctx, onBack }: { room: RoomLive; replay: boolean; ctx: PanelProps['ctx']; onBack: () => void }) {
  const series = useMemo(() => homeAdapter.tempSeries(room.id, 0.5), [room.id])
  const [busy, setBusy] = useState(false)
  const act = async (fn: () => Promise<void>, say: string) => {
    setBusy(true)
    try {
      await fn()
      ctx.speak(say)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <div className="room-head">
        <button className="back mono" onClick={onBack} aria-label="Back to house">
          ‹ house
        </button>
        <Label>{room.name}</Label>
      </div>
      <Sparkline data={series} w={HOME_SIDE_W - 32} h={44} tone={room.lightsOn ? 'gold' : 'teal'} />
      <div className="stats">
        <Stat label="Temp" value={room.temp.toFixed(1)} unit="°" />
        <Stat label="Humidity" value={String(room.humidity)} unit="%" />
        <Stat label="Presence" value={room.occupied ? 'Yes' : 'No'} tone={room.occupied ? 'gold' : 'teal'} />
      </div>
      <Row
        left="Lights"
        sub={`${Object.values(room.lights).filter(Boolean).length} of ${Object.keys(room.lights).length} on`}
        right={
          <button
            className={`switch ${room.lightsOn ? 'on' : ''}`}
            disabled={busy || replay}
            aria-pressed={room.lightsOn}
            onClick={() => act(() => homeAdapter.call({ type: 'room_lights', room: room.id, on: !room.lightsOn }), `${room.name} lights ${room.lightsOn ? 'off' : 'on'}.`)}
          >
            <i />
          </button>
        }
      />
      {room.setpoint !== null && (
        <Row
          left="Climate"
          sub={`target ${room.setpoint.toFixed(1)}°`}
          right={
            <span className="stepper">
              <button className="btn" disabled={busy || replay} onClick={() => act(() => homeAdapter.call({ type: 'climate', room: room.id, setpoint: room.setpoint! - 0.5 }), `${room.name} to ${(room.setpoint! - 0.5).toFixed(1)}.`)}>
                −
              </button>
              <button className="btn" disabled={busy || replay} onClick={() => act(() => homeAdapter.call({ type: 'climate', room: room.id, setpoint: room.setpoint! + 0.5 }), `${room.name} to ${(room.setpoint! + 0.5).toFixed(1)}.`)}>
                +
              </button>
            </span>
          }
        />
      )}
      {room.blinds !== null && (
        <Row
          left="Blinds"
          sub={room.blinds > 0.5 ? 'open' : 'closed'}
          right={
            <button className="btn" disabled={busy || replay} onClick={() => act(() => homeAdapter.call({ type: 'blind', room: room.id, position: room.blinds! > 0.5 ? 0 : 1 }), `${room.name} blinds ${room.blinds! > 0.5 ? 'closing' : 'opening'}.`)}>
              {room.blinds > 0.5 ? 'Close' : 'Open'}
            </button>
          }
        />
      )}
      {room.id === 'entertainment-room' && useStore.getState().home.alerts.some((a) => a.room === 'entertainment-room') && (
        <Row
          left="Back door"
          sub="open"
          tone="amber"
          right={
            <button className="btn" disabled={busy} onClick={() => act(() => homeAdapter.call({ type: 'cover', device: 'back-door', open: false }), 'Back door marked closed.')}>
              Mark closed
            </button>
          }
        />
      )}
      {replay && <Note>Replay view. Controls return when you go back to live.</Note>}
    </>
  )
}

/** Device hotspots pinned to 3D points in the splat. Click toggles the device through the adapter. */
function Hotspots({ rooms: shown }: { rooms: RoomLive[] }) {
  const host = useRef<HTMLDivElement>(null)
  const devices = useMemo(() => rooms.filter((r) => r.splat).flatMap((r) => r.devices.map((d) => ({ ...d, room: r.id }))), [])
  const byRoom = useMemo(() => new Map(shown.map((r) => [r.id, r])), [shown])
  useEffect(() => {
    let raf = 0
    let seen = -1
    const el = host.current!
    const tick = () => {
      if (anchorVersion !== seen) {
        seen = anchorVersion
        const base = el.getBoundingClientRect()
        for (const child of Array.from(el.children) as HTMLElement[]) {
          const a = readAnchor(`hotspot:${child.dataset.device}`)
          if (!a || a.depth <= 0) {
            child.style.opacity = '0'
            child.style.pointerEvents = 'none'
            continue
          }
          child.style.opacity = String(Math.min(1, a.depth))
          child.style.pointerEvents = 'auto'
          child.style.transform = `translate3d(${(a.x - base.left).toFixed(1)}px, ${(a.y - base.top).toFixed(1)}px, 0) translate(-50%, -50%)`
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <div ref={host} className="room-labels">
      {devices.map((d) => {
        const r = byRoom.get(d.room)
        const on = d.kind === 'light' ? (r?.lights[d.id] ?? false) : false
        return (
          <button
            key={d.id}
            data-device={d.id}
            className={`hotspot ${d.kind} ${on ? 'on' : ''}`}
            title={`${d.entity}`}
            aria-label={`${d.id}${d.kind === 'light' ? (on ? ', on' : ', off') : ''}`}
            onClick={() => {
              if (d.kind === 'light') void homeAdapter.call({ type: 'light', device: d.id, on: !on })
            }}
          >
            <i />
          </button>
        )
      })}
    </div>
  )
}

/** Room labels pinned to the schematic through the anchor bridge; positioned in rAF, not React. */
const area = (id: string) => {
  const r = roomById[id]
  if (!r) return 0
  let a = 0
  const f = r.footprint
  for (let i = 0; i < f.length; i++) {
    const [x1, y1] = f[i]!
    const [x2, y2] = f[(i + 1) % f.length]!
    a += x1 * y2 - x2 * y1
  }
  return Math.abs(a) / 2
}

/** Overview shows labels for rooms large enough to carry one; a focused room shows itself and its neighbours. */
function labelVisible(id: string, target: string | null): boolean {
  if (target) return id === target || (roomById[target]?.adjacent.includes(id) ?? false)
  return area(id) >= 9
}

function RoomLabels({ rooms: shown, target, onPick }: { rooms: RoomLive[]; target: string | null; onPick: (id: string) => void }) {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let raf = 0
    let seen = -1
    void target
    const el = host.current!
    const tick = () => {
      if (anchorVersion !== seen) {
        seen = anchorVersion
        const base = el.getBoundingClientRect()
        for (const child of Array.from(el.children) as HTMLElement[]) {
          const a = readAnchor(`room:${child.dataset.room}`)
          if (!a || a.depth <= 0 || child.dataset.show === '0') {
            child.style.opacity = '0'
            child.style.pointerEvents = 'none'
            continue
          }
          child.style.opacity = String(Math.min(1, a.depth))
          child.style.pointerEvents = 'auto'
          child.style.transform = `translate3d(${(a.x - base.left).toFixed(1)}px, ${(a.y - base.top).toFixed(1)}px, 0) translate(-50%, -50%)`
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target])
  return (
    <div ref={host} className="room-labels">
      {shown
        .filter((r) => r.floor !== 'exterior')
        .map((r) => (
          <button key={r.id} data-room={r.id} data-show={labelVisible(r.id, target) ? '1' : '0'} className={`room-label ${r.lightsOn ? 'lit' : ''} ${target === r.id ? 'sel' : ''}`} onClick={() => onPick(r.id)}>
            <span className="room-label-n">{r.name}</span>
            {(target === r.id || !target) && <span className="mono">{r.temp.toFixed(1)}°</span>}
          </button>
        ))}
    </div>
  )
}
