import { useStore } from '@/store'
import { COLUMN_INNER, COLUMN_X, HUD_H } from '@/lib/layout'

/** Lit lanes behind the open columns. Pure CSS transition on opacity. */
export function Lanes() {
  const open = useStore((s) => s.layout.mode === 'widget')
  const { w } = useStore((s) => s.viewport)
  return (
    <>
      <div className={`lane ${open ? 'on' : ''}`} style={{ left: COLUMN_X - COLUMN_INNER / 2, width: COLUMN_INNER, top: HUD_H }} aria-hidden />
      <div className={`lane right ${open ? 'on' : ''}`} style={{ left: w - COLUMN_X - COLUMN_INNER / 2, width: COLUMN_INNER, top: HUD_H }} aria-hidden />
    </>
  )
}
