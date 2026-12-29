export type SceneType =
  | 'idle' // landing: grid, radar, arcs, Mira
  | 'house.schematic' // generated iso cutaway from rooms.json
  | 'house.splat' // Gaussian splat, same origin and scale as schematic
  | 'chart.3d' // energy / history surfaces
  | 'vehicle' // car view

export interface SceneState {
  type: SceneType
  props: Record<string, unknown>
  target: string | null
  /** 0–24 hours drives replay; NaN means live. */
  timeline: number
  /** 0–1 world brightness. 1 on the landing, 0.35 while a non-scene widget is open. */
  dim: number
}
