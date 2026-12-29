import { useStore } from '@/store'
import type { PanelProps } from '../contract'
import { Note, PanelHeader, Row, Stat } from '@/shell/PanelChrome'

export default function VehiclePanel(_: PanelProps) {
  const v = useStore((s) => s.vehicle)
  return (
    <div className="panel-body">
      <PanelHeader title={v.name} sub={v.charging ? 'charging · home L2' : v.pluggedIn ? 'plugged in · idle' : 'unplugged'} />
      <div className="stats wide">
        <Stat label="Battery" value={`${Math.round(v.soc * 100)}`} unit="%" tone="gold" />
        <Stat label="Range" value={`${Math.round(v.rangeKm * (v.soc / 0.62))}`} unit="km" />
        <Stat label="Target" value="80" unit="%" />
        <Stat label="Ready" value="06:40" />
      </div>
      <Row left="Cabin preheat" right="07:10 weekdays" />
      <Row left="Tyre pressure" right="all nominal" tone="dim" />
      <Note>Stub adapter. Car view in the world canvas (vehicle scene) arrives in milestone 6.</Note>
    </div>
  )
}
