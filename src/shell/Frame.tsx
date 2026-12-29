import { useEffect, useRef } from 'react'
import { useStore } from '@/store'
import { installMock } from '@/store/mock'
import { installMotionTokens } from '@/tokens/motion'
import { MIN_H, MIN_W } from '@/lib/layout'
import { SceneCanvas } from '@/scene/SceneCanvas'
import { widgets } from '@/widgets/registry'
import { contextFor } from '@/assistant/context'
import { watchServer } from '@/assistant/router'
import { HudBar } from './HudBar'
import { MiraMark } from './MiraMark'
import { AnswerStrip } from './AnswerStrip'
import { AskBar } from './AskBar'
import { Lanes } from './Lanes'
import { Pods } from './Pods'
import { Tiles } from './Tiles'
import { Tether } from './Tether'
import { PanelHost } from './PanelHost'
import { Greeting } from './Greeting'

/** The persistent shell. Mounted once; everything else derives from the store. */
export function Frame() {
  const collapseRef = useRef(0)
  const { w, h } = useStore((s) => s.viewport)

  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __helmStore?: typeof useStore }).__helmStore = useStore
    installMotionTokens()
    const stop = installMock()
    const stops = widgets.map((w) => w.init?.(contextFor(w.id))).filter((f): f is () => void => typeof f === 'function')
    stops.push(watchServer())
    const onResize = () => useStore.getState().setViewport(window.innerWidth, window.innerHeight)
    window.addEventListener('resize', onResize)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') useStore.getState().goHome()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      stop()
      for (const f of stops) f()
      window.removeEventListener('resize', onResize)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  const tooSmall = w < MIN_W || h < MIN_H

  return (
    <div className="frame">
      <SceneCanvas collapseRef={collapseRef} />
      <div className="data">
        <Lanes />
        <Tiles />
        <Greeting />
        <Tether />
        <PanelHost />
        <Pods />
      </div>
      <div className="hud-layer">
        <HudBar />
        <MiraMark collapseRef={collapseRef} />
        <AnswerStrip />
        <AskBar />
      </div>
      {tooSmall && (
        <div className="too-small">
          <p className="mono">
            HELM needs {MIN_W} × {MIN_H}. This window is {w} × {h}.
          </p>
        </div>
      )}
    </div>
  )
}
