import { useStore } from '@/store'
import type { WidgetContext } from '@/widgets/contract'
import { byId } from '@/widgets/registry'
import { tts } from './tts'

let speakTimer = 0

/** Put text in the answer strip without reading it (used while a reply streams in). */
export function showAnswer(text: string): void {
  useStore.getState().speak(text)
  window.clearTimeout(speakTimer)
}

/** Mira says something: answer strip in gold, read aloud, cleared when speech ends. */
export function speak(text: string): void {
  const st = useStore.getState()
  st.speak(text)
  window.clearTimeout(speakTimer)
  tts.speak(text, () => {
    // hold the strip a beat after the voice stops so the eye catches up
    speakTimer = window.setTimeout(() => {
      if (useStore.getState().assistant.speaking === text) useStore.getState().speak(null)
    }, 900)
  })
}

/** The context handed to panels and actions. Scene requests are checked against the widget's allowed scenes. */
export function contextFor(widgetId: keyof typeof byId): WidgetContext {
  const def = byId[widgetId]
  return {
    scene: {
      show: (type, props) => {
        if (!def.scenes.includes(type)) {
          console.warn(`[helm] ${widgetId} may not show scene ${type}`)
          return
        }
        useStore.getState().showScene(type, props)
      },
      focus: (target) => useStore.getState().focusScene(target),
      setTimeline: (t) => useStore.getState().setTimeline(t),
    },
    speak,
    attachCard: (card) => useStore.getState().pushMessage({ role: 'mira', text: '', cards: [card] }),
    openWidget: (id, focus) => useStore.getState().openWidget(id, focus),
  }
}
