import { AnimatePresence, motion } from 'motion/react'
import { useStore } from '@/store'
import { tr } from '@/tokens/motion'

/** Mira's spoken answer, gold, under the HUD bar. Only present while a widget is open. */
export function AnswerStrip() {
  const text = useStore((s) => s.assistant.speaking)
  const open = useStore((s) => s.layout.mode === 'widget')
  return (
    <div className="answer" aria-live="polite">
      <AnimatePresence>
        {open && text && (
          <motion.div key={text} className="answer-inner" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={tr.enter()}>
            <span className="bars" aria-hidden>
              {Array.from({ length: 7 }).map((_, i) => (
                <i key={i} style={{ animationDelay: `${i * 0.11}s` }} />
              ))}
            </span>
            <p className="voice">{text}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
