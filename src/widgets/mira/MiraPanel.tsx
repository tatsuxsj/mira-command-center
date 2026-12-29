import { useEffect, useRef } from 'react'
import { useStore } from '@/store'
import type { PanelProps } from '../contract'
import { Note, PanelHeader } from '@/shell/PanelChrome'

export default function MiraPanel(_: PanelProps) {
  const thread = useStore((s) => s.assistant.thread)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [thread.length])

  return (
    <div className="panel-body mira">
      <PanelHeader title="Mira" sub={`${thread.length} messages · local routing · server in milestone 6`} />
      <div className="thread">
        {thread.length === 0 && <Note>Ask anything in the bar below. Questions about the house, calendar, energy, news, car, projects or media route to their widget. Everything else lands here.</Note>}
        {thread.map((m) => (
          <div key={m.id} className={`msg ${m.role}`}>
            {m.role === 'mira' ? <p className="voice reveal">{m.text}</p> : <p>{m.text}</p>}
            {m.cards?.map((c) => (
              <div key={c.id} className="card">
                <div className="card-t">{c.title}</div>
                <div className="card-b mono">{c.body}</div>
              </div>
            ))}
            <time className="mono">{new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
          </div>
        ))}
        <div ref={end} />
      </div>
    </div>
  )
}
