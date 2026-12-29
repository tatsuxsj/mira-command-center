import { useEffect, useRef } from 'react'
import { useStore } from '@/store'
import { MARK_SIZE } from '@/lib/layout'

/**
 * Companion mark in the HUD. Fades in over the last quarter of the world Mira's collapse,
 * reading the collapse progress each frame without a React render.
 */
export function MiraMark({ collapseRef }: { collapseRef: React.MutableRefObject<number> }) {
  const el = useRef<HTMLButtonElement>(null)
  const speaking = useStore((s) => s.assistant.speaking !== null)

  useEffect(() => {
    let raf = 0
    const tick = () => {
      const p = collapseRef.current
      const a = p < 0.75 ? 0 : (p - 0.75) / 0.25
      if (el.current) {
        el.current.style.opacity = String(a)
        el.current.style.pointerEvents = a > 0.5 ? 'auto' : 'none'
        el.current.style.transform = `scale(${0.9 + 0.1 * a})`
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [collapseRef])

  return (
    <button ref={el} className={`mark ${speaking ? 'speaking' : ''}`} style={{ width: MARK_SIZE, height: MARK_SIZE, opacity: 0 }} onClick={() => useStore.getState().goHome()} aria-label="Mira. Return to landing" title="Mira · home">
      <svg viewBox="0 0 44 44" width={MARK_SIZE} height={MARK_SIZE}>
        <circle cx="22" cy="22" r="20" fill="none" stroke="var(--teal)" strokeOpacity="0.5" strokeWidth="1" strokeDasharray="3 5" className="mark-outer" />
        <circle cx="22" cy="22" r="15" fill="none" stroke="var(--teal)" strokeOpacity="0.5" strokeWidth="1" className="mark-inner" />
        <circle cx="37" cy="22" r="1.6" fill="var(--gold)" className="mark-sat" />
        <circle cx="22" cy="22" r="7" fill="var(--gold)" className="mark-core" />
      </svg>
    </button>
  )
}
