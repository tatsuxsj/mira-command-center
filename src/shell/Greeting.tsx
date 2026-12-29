import { AnimatePresence, motion } from 'motion/react'
import { useStore } from '@/store'
import { greetingTop, miraCenter } from '@/lib/layout'
import { tr, sec, D } from '@/tokens/motion'

function greetingFor(d: Date): string {
  const h = d.getHours()
  const part = h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 22 ? 'Good evening' : 'Late one'
  return `${part}, James.`
}

/** Mira's greeting, idle waveform and status under her on the landing, plus the hit area over her core. */
export function Greeting() {
  const landing = useStore((s) => s.layout.mode === 'landing')
  const { w, h } = useStore((s) => s.viewport)
  const now = useStore((s) => s.clock.now)
  const alert = useStore((s) => s.home.alerts[0] ?? null)
  const server = useStore((s) => s.assistant.server)
  const model = useStore((s) => s.assistant.model)
  const m = miraCenter(w, h)
  const top = greetingTop(w, h)
  const brain = server === 'ready' ? (model ?? 'model') : server === 'nokey' ? 'local · no api key' : server === 'offline' ? 'local · server offline' : 'local'
  const status = `${alert ? `one alert · ${alert.text.toLowerCase()}` : 'listening · idle'} · ${brain}`

  return (
    <AnimatePresence>
      {landing && (
        <motion.div key="g" className="greeting" style={{ top, left: 0, width: w }} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0, transition: tr.enter() }} exit={{ opacity: 0, y: 8, transition: { duration: sec(D('state')) } }}>
          <p className="voice greet">{greetingFor(new Date(now))}</p>
          <div className="wave" aria-hidden>
            {Array.from({ length: 32 }).map((_, i) => (
              <i key={i} style={{ animationDelay: `${(i % 8) * 0.2}s`, height: `${6 + Math.abs(Math.sin(i * 0.9)) * 14}px` }} />
            ))}
          </div>
          <p className="status mono">{status}</p>
          <button className="mira-hit" style={{ left: m.x - 70, top: m.y - top - 70 }} onClick={() => useStore.getState().openWidget('mira')} aria-label="Talk to Mira" />
        </motion.div>
      )}
    </AnimatePresence>
  )
}
