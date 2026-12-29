import { useStore } from '@/store'
import type { PanelProps } from '../contract'
import { Label, Note, PanelHeader, Row } from '@/shell/PanelChrome'

const ago = (ms: number) => {
  const m = Math.round(ms / 60000)
  return m < 60 ? `${m}m` : `${Math.round(m / 60)}h`
}

export default function NewsPanel(_: PanelProps) {
  const items = useStore((s) => s.news.items)
  const now = useStore((s) => s.clock.now)
  return (
    <div className="panel-body">
      <PanelHeader title="News" sub={`${items.length} items · mock feed`} />
      <Label>Latest</Label>
      {items.map((n) => (
        <Row key={n.id} left={n.title} sub={n.source} right={ago(now - n.at)} tone={now - n.at < 3 * 3600_000 ? 'gold' : undefined} />
      ))}
      <Note>Real RSS sources through the server in milestone 6.</Note>
    </div>
  )
}
