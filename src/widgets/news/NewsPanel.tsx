import { useStore } from '@/store'
import type { PanelProps } from '../contract'
import { Label, Note, PanelHeader, Row } from '@/shell/PanelChrome'

const ago = (ms: number) => {
  const m = Math.round(ms / 60000)
  return m < 60 ? `${m}m` : `${Math.round(m / 60)}h`
}

export default function NewsPanel(_: PanelProps) {
  const items = useStore((s) => s.news.items)
  const source = useStore((s) => s.news.source)
  const errors = useStore((s) => s.news.errors)
  const now = useStore((s) => s.clock.now)
  const sources = [...new Set(items.map((i) => i.source))]
  return (
    <div className="panel-body">
      <PanelHeader title="News" sub={`${items.length} items · ${source === 'rss' ? `rss · ${sources.join(', ')}` : 'mock feed · server unreachable'}`} />
      <Label>Latest</Label>
      {items.map((n) => (
        <Row
          key={n.id}
          left={
            n.url && n.url !== '#' ? (
              <a href={n.url} target="_blank" rel="noreferrer">
                {n.title}
              </a>
            ) : (
              n.title
            )
          }
          sub={n.source}
          right={ago(now - n.at)}
          tone={now - n.at < 3 * 3600_000 ? 'gold' : undefined}
        />
      ))}
      {errors.length > 0 && <Note>{errors.join(' · ')}</Note>}
    </div>
  )
}
