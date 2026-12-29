import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import type { SceneState, SceneType } from '@/scene/types'
import type { ChatCard, WidgetId } from '@/widgets/contract'
import type { HomeAlert, RoomLive } from '@/adapters/home/types'

export type Layout = { mode: 'landing' } | { mode: 'widget'; active: WidgetId; focus?: string }

export interface ChatMessage {
  id: string
  role: 'user' | 'mira'
  text: string
  at: number
  cards?: ChatCard[]
  /** still receiving deltas from the server */
  streaming?: boolean
  /** 'model' when the server answered, 'local' when the regex router did */
  via?: 'model' | 'local'
}

export type ServerStatus = 'unknown' | 'ready' | 'nokey' | 'offline'

export interface HelmState {
  layout: Layout
  /** performance.now() when layout last changed; the canvas tweens from it. */
  layoutAt: number
  viewport: { w: number; h: number }
  scene: SceneState
  assistant: {
    speaking: string | null
    listening: boolean
    thread: ChatMessage[]
    server: ServerStatus
    model: string | null
  }
  clock: { now: number }
  weather: { tempC: number; condition: 'rain' | 'cloud' | 'clear'; rainMm: number }
  home: { rooms: RoomLive[]; alerts: HomeAlert[]; outdoorC: number; adapter: string }
  calendar: { events: { id: string; title: string; start: number; end: number; where?: string }[] }
  energy: { kw: number; todayKwh: number; solarKw: number; history: number[] }
  news: { items: { id: string; title: string; source: string; at: number; url: string }[]; source: 'mock' | 'rss'; errors: string[] }
  vehicle: { name: string; soc: number; rangeKm: number; charging: boolean; pluggedIn: boolean; targetSoc: number; readyAt: number | null; cabinPreheat: string | null; tyres: 'nominal' | 'check'; adapter: string }
  projects: { items: { id: string; name: string; status: 'active' | 'blocked' | 'done'; next: string }[] }
  media: { items: { id: string; title: string; kind: 'album' | 'podcast' | 'film'; progress: number }[]; nowPlaying: string | null }
  /** photoreal splat loading state, written by the HouseSplat scene */
  splat: { status: 'idle' | 'loading' | 'ready' | 'missing'; file: string | null; count: number; lastPick: string | null }

  openWidget: (id: WidgetId, focus?: string) => void
  goHome: () => void
  setViewport: (w: number, h: number) => void
  showScene: (type: SceneType, props?: Record<string, unknown>) => void
  focusScene: (target: string | null) => void
  setTimeline: (t: number) => void
  speak: (text: string | null) => void
  setListening: (on: boolean) => void
  pushMessage: (m: Omit<ChatMessage, 'id' | 'at'>) => string
  updateMessage: (id: string, patch: Partial<ChatMessage> | ((m: ChatMessage) => Partial<ChatMessage>)) => void
  patch: <K extends keyof HelmState>(key: K, value: Partial<HelmState[K]>) => void
}

let idc = 0
export const uid = () => `${Date.now().toString(36)}-${(idc++).toString(36)}`

const sceneFor = (id: WidgetId | null): Partial<SceneState> => {
  switch (id) {
    case null:
      return { type: 'idle', dim: 1, target: null }
    case 'home':
      return { type: 'house.schematic', dim: 1 }
    case 'energy':
      return { type: 'chart.3d', dim: 1 }
    case 'vehicle':
      return { type: 'vehicle', dim: 1 }
    default:
      return { type: 'idle', dim: 0.35 }
  }
}

export const useStore = create<HelmState>()(
  subscribeWithSelector((set) => ({
    layout: { mode: 'landing' },
    layoutAt: 0,
    viewport: typeof window !== 'undefined' ? { w: window.innerWidth, h: window.innerHeight } : { w: 1440, h: 900 },
    scene: { type: 'idle', props: {}, target: null, timeline: NaN, dim: 1 },
    assistant: { speaking: null, listening: false, thread: [], server: 'unknown', model: null },
    clock: { now: Date.now() },
    weather: { tempC: 4, condition: 'rain', rainMm: 2.4 },
    home: { rooms: [], alerts: [], outdoorC: NaN, adapter: 'none' },
    calendar: { events: [] },
    energy: { kw: 0, todayKwh: 0, solarKw: 0, history: [] },
    news: { items: [], source: 'mock', errors: [] },
    vehicle: { name: 'Ioniq 5', soc: 0.62, rangeKm: 274, charging: false, pluggedIn: true, targetSoc: 0.8, readyAt: null, cabinPreheat: null, tyres: 'nominal', adapter: 'none' },
    projects: { items: [] },
    media: { items: [], nowPlaying: null },
    splat: { status: 'idle', file: null, count: 0, lastPick: null },

    openWidget: (id, focus) =>
      set((s) => ({
        layout: { mode: 'widget', active: id, focus },
        layoutAt: s.layout.mode === 'landing' ? performance.now() : s.layoutAt,
        scene: { ...s.scene, ...sceneFor(id) },
      })),
    goHome: () =>
      set((s) => ({
        layout: { mode: 'landing' },
        layoutAt: performance.now(),
        scene: { ...s.scene, ...sceneFor(null) },
      })),
    setViewport: (w, h) => set({ viewport: { w, h } }),
    showScene: (type, props = {}) => set((s) => ({ scene: { ...s.scene, type, props } })),
    focusScene: (target) => set((s) => ({ scene: { ...s.scene, target } })),
    setTimeline: (t) => set((s) => ({ scene: { ...s.scene, timeline: t } })),
    speak: (text) => set((s) => ({ assistant: { ...s.assistant, speaking: text } })),
    setListening: (on) => set((s) => ({ assistant: { ...s.assistant, listening: on } })),
    pushMessage: (m) => {
      const id = uid()
      set((s) => ({ assistant: { ...s.assistant, thread: [...s.assistant.thread, { ...m, id, at: Date.now() }] } }))
      return id
    },
    updateMessage: (id, patch) =>
      set((s) => ({
        assistant: {
          ...s.assistant,
          thread: s.assistant.thread.map((m) => (m.id === id ? { ...m, ...(typeof patch === 'function' ? patch(m) : patch) } : m)),
        },
      })),
    patch: (key, value) => set((s) => ({ [key]: { ...(s[key] as object), ...value } }) as Partial<HelmState>),
  })),
)

export const selectActive = (s: HelmState): WidgetId | null =>
  s.layout.mode === 'widget' ? s.layout.active : null
