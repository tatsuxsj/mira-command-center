import { useStore } from '@/store'
import type { PanelProps } from '../contract'
import { Label, PanelHeader, Row } from '@/shell/PanelChrome'

export default function MediaPanel({ ctx }: PanelProps) {
  const m = useStore((s) => s.media)
  return (
    <div className="panel-body">
      <PanelHeader title="Media" sub={m.nowPlaying ? `playing · ${m.items.find((i) => i.id === m.nowPlaying)?.title}` : 'nothing playing'} />
      <Label>Continue</Label>
      {m.items.map((i) => (
        <Row
          key={i.id}
          left={i.title}
          sub={`${i.kind} · ${Math.round(i.progress * 100)}%`}
          tone={m.nowPlaying === i.id ? 'gold' : undefined}
          right={
            <button
              className="btn"
              onClick={() => {
                useStore.getState().patch('media', { nowPlaying: m.nowPlaying === i.id ? null : i.id })
                ctx.speak(m.nowPlaying === i.id ? 'Paused.' : `Playing ${i.title}.`)
              }}
            >
              {m.nowPlaying === i.id ? 'Pause' : 'Play'}
            </button>
          }
        />
      ))}
    </div>
  )
}
