import { AnimatePresence, motion } from 'motion/react'
import { useStore, selectActive } from '@/store'
import { widgets } from '@/widgets/registry'
import { POD, panelRect, podColumn, podSide } from '@/lib/layout'
import { delay, sec, tr } from '@/tokens/motion'

/** Gold curve from the active pod to the panel edge. Draws after the pod lands (DECISIONS.md D-013). */
export function Tether() {
  const active = useStore(selectActive)
  const { w, h } = useStore((s) => s.viewport)
  const openedAt = useStore((s) => s.layoutAt)
  if (!active) return null
  const i = widgets.findIndex((x) => x.id === active)
  const n = widgets.length
  const c = podColumn(i, n, w, h)
  const { side } = podSide(i, n)
  const p = panelRect(w, h)
  const x0 = side === 'left' ? c.x + POD / 2 - 2 : c.x - POD / 2 + 2
  const y0 = c.y
  const x1 = side === 'left' ? p.x : p.x + p.w
  const y1 = Math.max(p.y + 34, Math.min(p.y + p.h - 34, y0))
  const cx = (x0 + x1) / 2
  const d = `M ${x0} ${y0} C ${cx} ${y0}, ${cx} ${y1}, ${x1} ${y1}`
  // pod landed ≈ layout + stagger; draw after delay.tether from open, or at once when retargeting
  const sinceOpen = performance.now() - openedAt
  const wait = sinceOpen < 1200 ? Math.max(0, delay.tether - sinceOpen) : 0

  return (
    <svg className="tether" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <AnimatePresence mode="wait">
        <motion.g key={active}>
          <motion.path d={d} fill="none" stroke="var(--gold)" strokeWidth="1.5" strokeLinecap="round" initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 0.9, transition: { ...tr.state(), delay: sec(wait) } }} exit={{ opacity: 0, transition: tr.leave() }} />
          <motion.circle cx={x0} cy={y0} r="3" fill="var(--gold)" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: sec(wait) } }} exit={{ opacity: 0 }} />
          <motion.circle cx={x1} cy={y1} r="2" fill="var(--gold)" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: sec(wait) + sec(300) } }} exit={{ opacity: 0 }} />
        </motion.g>
      </AnimatePresence>
    </svg>
  )
}
