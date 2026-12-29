import { useStore } from '@/store'
import type { PanelProps } from '../contract'
import { Label, PanelHeader, Row } from '@/shell/PanelChrome'

export default function ProjectsPanel(_: PanelProps) {
  const items = useStore((s) => s.projects.items)
  return (
    <div className="panel-body">
      <PanelHeader title="Projects" sub={`${items.length} tracked`} />
      <Label>Board</Label>
      {items.map((p) => (
        <Row key={p.id} left={p.name} sub={p.next || undefined} right={p.status} tone={p.status === 'blocked' ? 'amber' : p.status === 'done' ? 'dim' : undefined} />
      ))}
    </div>
  )
}
