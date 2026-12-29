import { memo } from 'react'
import { motion } from 'motion/react'
import { useShallow } from 'zustand/react/shallow'
import { useStore, selectActive } from '@/store'
import { widgets } from '@/widgets/registry'
import type { AnyWidget } from '@/widgets/contract'
import { POD, podColumn, podLanding } from '@/lib/layout'
import { loop, tr } from '@/tokens/motion'

export function Pods() {
  const { w, h } = useStore((s) => s.viewport)
  const open = useStore((s) => s.layout.mode === 'widget')
  const active = useStore(selectActive)
  const n = widgets.length
  return (
    <div className="pods">
      {widgets.map((def, i) => {
        const c = open ? podColumn(i, n, w, h) : podLanding(i, n, w, h)
        return <Pod key={def.id} def={def} index={i} x={c.x - POD / 2} y={c.y - POD / 2} active={active === def.id} open={open} />
      })}
    </div>
  )
}

const Pod = memo(function Pod({ def, index, x, y, active, open }: { def: AnyWidget; index: number; x: number; y: number; active: boolean; open: boolean }) {
  const stat = useStore(useShallow(def.pod.selectStat))
  const Visual = def.pod.Visual
  const onClick = () => {
    const st = useStore.getState()
    if (active) st.goHome()
    else st.openWidget(def.id)
  }
  return (
    <motion.div className="pod-slot" initial={false} animate={{ x, y }} transition={tr.layout(index)} style={{ width: POD, height: POD }}>
      <div className="pod-float" style={{ animationDelay: `${-index * loop.floatPhase}s` }}>
        <button className={`pod ${active ? 'active' : ''} ${open && !active ? 'aside' : ''}`} onClick={onClick} aria-pressed={active} aria-label={`${def.name}: ${def.pod.formatStat(stat)}`}>
          <span className="pod-glow" aria-hidden />
          <span className="pod-dash" aria-hidden />
          <span className="brackets" aria-hidden />
          <span className="pod-visual">
            <Visual stat={stat} active={active} />
          </span>
          <span className="pod-stat mono">{def.pod.formatStat(stat)}</span>
          <span className="pod-name mono">{def.name}</span>
        </button>
      </div>
    </motion.div>
  )
})
