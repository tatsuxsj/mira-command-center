import { Suspense, useMemo, useRef } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useStore } from '@/store'
import { byId } from '@/widgets/registry'
import { panelRect } from '@/lib/layout'
import { contextFor } from '@/assistant/context'
import { delay, sec, tr } from '@/tokens/motion'

/**
 * Mounts the active widget's panel between the lanes. Waits delay.panel after opening
 * from the landing so the pods clear the centre first; switching widgets does not wait.
 */
export function PanelHost() {
  const layout = useStore((s) => s.layout)
  const { w, h } = useStore((s) => s.viewport)
  const rect = panelRect(w, h)
  const prevMode = useRef<'landing' | 'widget'>('landing')
  const fromLanding = prevMode.current === 'landing' && layout.mode === 'widget'
  prevMode.current = layout.mode
  const active = layout.mode === 'widget' ? layout.active : null
  const focus = layout.mode === 'widget' ? layout.focus : undefined
  const ctx = useMemo(() => (active ? contextFor(active) : null), [active])

  return (
    <AnimatePresence mode="wait">
      {active && ctx && (
        <motion.section
          key={active}
          className={`panel ${byId[active].scenes.includes('idle') ? '' : 'scene-owner'}`}
          style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0, transition: { ...tr.enter(), delay: fromLanding ? sec(delay.panel) : 0 } }}
          exit={{ opacity: 0, y: 10, transition: tr.leave() }}
          aria-label={`${byId[active].name} panel`}
        >
          {byId[active].scenes.includes('idle') && <span className="brackets" aria-hidden />}
          <Suspense fallback={<div className="panel-loading mono">loading {byId[active].name.toLowerCase()}…</div>}>
            <PanelFor id={active} focus={focus} ctx={ctx} />
          </Suspense>
        </motion.section>
      )}
    </AnimatePresence>
  )
}

function PanelFor({ id, focus, ctx }: { id: keyof typeof byId; focus?: string; ctx: ReturnType<typeof contextFor> }) {
  const Panel = byId[id].Panel
  return <Panel focus={focus} ctx={ctx} />
}
