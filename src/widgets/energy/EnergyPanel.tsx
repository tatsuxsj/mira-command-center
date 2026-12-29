import { useStore } from '@/store'
import type { PanelProps } from '../contract'
import { Label, Note, PanelHeader, Sparkline, Stat } from '@/shell/PanelChrome'

export default function EnergyPanel(_: PanelProps) {
  const e = useStore((s) => s.energy)
  return (
    <div className="panel-body">
      <PanelHeader title="Energy" sub="grid import · 30-minute buckets" />
      <div className="stats wide">
        <Stat label="Now" value={e.kw.toFixed(2)} unit="kW" tone="gold" />
        <Stat label="Today" value={e.todayKwh.toFixed(1)} unit="kWh" />
        <Stat label="Solar" value={e.solarKw.toFixed(1)} unit="kW" />
        <Stat label="Peak" value={Math.max(...e.history).toFixed(1)} unit="kW" />
      </div>
      <Label>Last 24 h</Label>
      <Sparkline data={e.history} w={880} h={140} />
      <Note>3D history surface renders in the world canvas (chart.3d) in milestone 6; the scene slot behind this panel is reserved for it.</Note>
    </div>
  )
}
