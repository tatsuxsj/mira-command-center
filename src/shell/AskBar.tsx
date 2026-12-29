import { useState } from 'react'
import { useStore } from '@/store'
import { routeAsk } from '@/assistant/router'
import { stt } from '@/assistant/tts'

const CHIPS = ['Is the garage closed?', "What's on today?", 'Energy use so far', 'How charged is the car?', 'Play something']

export function AskBar() {
  const [q, setQ] = useState('')
  const listening = useStore((s) => s.assistant.listening)

  const send = (text: string) => {
    routeAsk(text)
    setQ('')
  }

  return (
    <div className="ask">
      <div className="chips">
        {CHIPS.map((c) => (
          <button key={c} className="chip" onClick={() => send(c)}>
            {c}
          </button>
        ))}
      </div>
      <form
        className={`askbar ${listening ? 'listening' : ''}`}
        onSubmit={(e) => {
          e.preventDefault()
          send(q)
        }}
      >
        <span className="askbar-halo" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask Mira…" aria-label="Ask Mira" autoComplete="off" spellCheck={false} />
        <button
          type="button"
          className={`mic ${listening ? 'on' : ''}`}
          aria-label="Hold to talk"
          title={stt.available ? 'Hold to talk' : 'Hold to talk · voice input not wired yet'}
          onPointerDown={() => {
            useStore.getState().setListening(true)
            stt.start()
          }}
          onPointerUp={async () => {
            useStore.getState().setListening(false)
            const heard = await stt.stop()
            if (heard) send(heard)
          }}
          onPointerLeave={() => useStore.getState().setListening(false)}
        >
          <svg viewBox="0 0 20 20" width="16" height="16">
            <rect x="7" y="2" width="6" height="10" rx="3" fill="currentColor" />
            <path d="M4 9.5a6 6 0 0 0 12 0M10 15.5V18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
        <button type="submit" className="go">
          Ask
        </button>
      </form>
    </div>
  )
}
