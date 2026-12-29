import { useState } from 'react'
import { useStore } from '@/store'
import type { PanelProps } from '../contract'
import { Label, Note, PanelHeader, Row, Stat } from '@/shell/PanelChrome'

export default function HomePanel({ focus, ctx }: PanelProps) {
  const rooms = useStore((s) => s.home.rooms)
  const alert = useStore((s) => s.home.alert)
  const [mode, setMode] = useState<'schematic' | 'photoreal'>('schematic')
  const [sel, setSel] = useState<string | null>(focus ?? null)
  const room = rooms.find((r) => r.id === sel) ?? null
  const lit = rooms.filter((r) => r.lightsOn).length

  return (
    <div className="panel-body home">
      <PanelHeader
        title="Home"
        sub={`${rooms.length} rooms · ${lit} lit${alert ? ` · ${alert.text}` : ''}`}
        right={
          <div className="seg" role="tablist">
            {(['schematic', 'photoreal'] as const).map((m) => (
              <button key={m} role="tab" aria-selected={mode === m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>
                {m === 'schematic' ? 'Schematic' : 'Photoreal'}
              </button>
            ))}
          </div>
        }
      />
      <div className="home-grid">
        <div className="home-scene">
          <div className="scene-slot">
            <div className="scene-slot-label mono">{mode === 'schematic' ? 'house.schematic' : 'house.splat'} · milestone {mode === 'schematic' ? 4 : 5}</div>
            <div className="scan" aria-hidden />
          </div>
          <Label>Rooms</Label>
          <div className="room-grid">
            {rooms.map((r) => (
              <button
                key={r.id}
                className={`room-chip ${r.lightsOn ? 'lit' : ''} ${sel === r.id ? 'sel' : ''}`}
                onClick={() => {
                  setSel(r.id)
                  ctx.scene.focus(r.id)
                }}
              >
                <span>{r.name}</span>
                <span className="mono">{r.temp.toFixed(1)}°</span>
              </button>
            ))}
          </div>
        </div>
        <aside className="home-side">
          {room ? (
            <>
              <Label>{room.name}</Label>
              <div className="stats">
                <Stat label="Temp" value={room.temp.toFixed(1)} unit="°C" />
                <Stat label="Lights" value={room.lightsOn ? 'On' : 'Off'} tone={room.lightsOn ? 'gold' : 'teal'} />
                <Stat label="Presence" value={room.occupied ? 'Yes' : 'No'} />
              </div>
              <Row
                left="Lights"
                right={
                  <button
                    className={`switch ${room.lightsOn ? 'on' : ''}`}
                    aria-pressed={room.lightsOn}
                    onClick={() => {
                      const rs = rooms.map((x) => (x.id === room.id ? { ...x, lightsOn: !x.lightsOn } : x))
                      useStore.getState().patch('home', { rooms: rs })
                      ctx.speak(`${room.name} lights ${room.lightsOn ? 'off' : 'on'}.`)
                    }}
                  >
                    <i />
                  </button>
                }
              />
              <Row left="Climate" right={`${room.temp.toFixed(1)}° → 21.0°`} />
              <Row left="Blinds" right="Open" tone="dim" />
              <Label>Replay</Label>
              <input className="replay" type="range" min={0} max={23.75} step={0.25} defaultValue={new Date().getHours()} onChange={(e) => ctx.scene.setTimeline(parseFloat(e.target.value))} />
            </>
          ) : (
            <Note>Select a room. Camera fly-in, sparkline, climate and blinds arrive with the schematic in milestone 4.</Note>
          )}
        </aside>
      </div>
    </div>
  )
}
