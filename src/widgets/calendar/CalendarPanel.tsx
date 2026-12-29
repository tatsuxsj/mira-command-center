import { useStore } from '@/store'
import type { PanelProps } from '../contract'
import { Label, Note, PanelHeader, Row } from '@/shell/PanelChrome'

const t = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

export default function CalendarPanel(_: PanelProps) {
  const events = useStore((s) => s.calendar.events)
  const now = useStore((s) => s.clock.now)
  const sorted = [...events].sort((a, b) => a.start - b.start)
  const next = sorted.find((e) => e.end > now)
  return (
    <div className="panel-body">
      <PanelHeader title="Calendar" sub={new Date(now).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })} />
      <div className="two-col">
        <div>
          <Label>Today</Label>
          {sorted.map((e) => (
            <Row key={e.id} left={e.title} sub={e.where} right={`${t(e.start)} – ${t(e.end)}`} tone={e === next ? 'gold' : e.end < now ? 'dim' : undefined} />
          ))}
        </div>
        <div>
          <Label>Leave by</Label>
          {next?.where && next.where !== 'Home' && next.where !== 'Meet' ? (
            <Row left={`${next.title}`} sub={`${next.where} · 22 min drive`} right={t(next.start - 27 * 60000)} tone="gold" />
          ) : (
            <Note>No travel needed for the next event.</Note>
          )}
          <Note>Live Google / CalDAV source lands in milestone 6.</Note>
        </div>
      </div>
    </div>
  )
}
