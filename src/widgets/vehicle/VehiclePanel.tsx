import { useStore } from '@/store'
import { vehicleAdapter } from '@/adapters/vehicle'
import type { PanelProps } from '../contract'
import { Note, PanelHeader, Row, Stat } from '@/shell/PanelChrome'

export default function VehiclePanel({ ctx }: PanelProps) {
  const v = useStore((s) => s.vehicle)
  const ready = v.readyAt ? new Date(v.readyAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null
  return (
    <div className="panel-body">
      <PanelHeader title={v.name} sub={`${v.charging ? 'charging · home L2' : v.pluggedIn ? 'plugged in · idle' : 'unplugged'} · ${v.adapter} adapter`} />
      <div className="stats wide">
        <Stat label="Battery" value={`${Math.round(v.soc * 100)}`} unit="%" tone="gold" />
        <Stat label="Range" value={`${v.rangeKm}`} unit="km" />
        <Stat label="Target" value={`${Math.round(v.targetSoc * 100)}`} unit="%" />
        <Stat label="Ready" value={ready ?? (v.soc >= v.targetSoc ? 'now' : '—')} />
      </div>
      <Row
        left="Charging"
        sub={v.charging ? '7.2 kW' : 'paused'}
        right={
          <button
            className={`switch ${v.charging ? 'on' : ''}`}
            aria-pressed={v.charging}
            onClick={async () => {
              await vehicleAdapter.setCharging(!v.charging)
              ctx.speak(v.charging ? 'Charging paused.' : 'Charging.')
            }}
          >
            <i />
          </button>
        }
      />
      <Row
        left="Charge target"
        sub={`${Math.round(v.targetSoc * 100)} percent`}
        right={
          <span className="stepper">
            <button className="btn" onClick={() => vehicleAdapter.setTarget(v.targetSoc - 0.1)}>
              −
            </button>
            <button className="btn" onClick={() => vehicleAdapter.setTarget(v.targetSoc + 0.1)}>
              +
            </button>
          </span>
        }
      />
      <Row left="Cabin preheat" right={v.cabinPreheat ?? 'off'} />
      <Row left="Tyre pressure" right={v.tyres === 'nominal' ? 'all nominal' : 'check'} tone={v.tyres === 'nominal' ? 'dim' : 'amber'} />
      <Note>Stub adapter simulating a Level 2 session. A real adapter implements the same five calls.</Note>
    </div>
  )
}
