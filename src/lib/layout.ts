/**
 * Shell geometry shared by the DOM and the canvas, in CSS pixels with origin top-left.
 * See docs/DEPTH.md § Layout grid. Pure functions of viewport and index so both planes
 * agree on where everything is.
 */

export const MIN_W = 1280
export const MIN_H = 760

export const HUD_H = 52
export const ANSWER_H = 62
export const ASK_H = 56
export const ASK_BOTTOM = 24
export const POD = 104
export const TILE_W = 190
export const TILE_H = 150
export const COLUMN_X = 90
export const COLUMN_INNER = 160
export const COLUMN_TOP = 180
export const COLUMN_PITCH = 130
export const MIRA_R_OUTER = 170
export const MIRA_SIZE = 360
export const MARK_SIZE = 44

export interface Pt {
  x: number
  y: number
}
export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export function miraCenter(w: number, h: number): Pt {
  return { x: w * 0.5, y: h * 0.44 }
}

/** Companion mark centre, in the HUD under the bar at the left. */
export function markCenter(): Pt {
  return { x: 24 + MARK_SIZE / 2, y: HUD_H + 10 + MARK_SIZE / 2 }
}

export type Side = 'left' | 'right'

export function podSide(order: number, count: number): { side: Side; slot: number; perSide: number } {
  const perSideLeft = Math.ceil(count / 2)
  if (order < perSideLeft) return { side: 'left', slot: order, perSide: perSideLeft }
  return { side: 'right', slot: order - perSideLeft, perSide: count - perSideLeft }
}

/** Pod centre on the landing arcs. Arcs bow toward Mira. */
export function podLanding(order: number, count: number, w: number, h: number): Pt {
  const { side, slot, perSide } = podSide(order, count)
  const m = miraCenter(w, h)
  const pitch = 120
  const bow = 50 * Math.sin((Math.PI * (slot + 0.5)) / perSide)
  const y = m.y + 90 - ((perSide - 1) * pitch) / 2 + slot * pitch
  const edge = 120 + POD / 2
  const x = side === 'left' ? edge + bow : w - edge - bow
  return { x, y }
}

/** Pod centre in the open columns. Pitch compresses when a side has more than fits. */
export function podColumn(order: number, count: number, w: number, h: number): Pt {
  const { side, slot, perSide } = podSide(order, count)
  const bottom = h - ASK_BOTTOM - ASK_H - 40 - POD / 2
  const pitch = perSide > 1 ? Math.min(COLUMN_PITCH, (bottom - COLUMN_TOP) / (perSide - 1)) : COLUMN_PITCH
  return { x: side === 'left' ? COLUMN_X : w - COLUMN_X, y: COLUMN_TOP + slot * pitch }
}

/** Tile centres: two per side, flanking Mira, 24 px outside the outer ring. */
export function tileCenter(index: 0 | 1 | 2 | 3, w: number, h: number): Pt {
  const m = miraCenter(w, h)
  const side: Side = index < 2 ? 'left' : 'right'
  const row = index % 2
  const inner = MIRA_R_OUTER + 24
  const x = side === 'left' ? m.x - inner - TILE_W / 2 : m.x + inner + TILE_W / 2
  return { x, y: m.y - 105 + row * 180 }
}

/** Open panel rectangle, between the two lanes, under the answer strip, above the ask bar. */
export function panelRect(w: number, h: number): Rect {
  const laneEdge = COLUMN_X + COLUMN_INNER / 2
  const top = HUD_H + ANSWER_H
  const bottom = h - ASK_BOTTOM - ASK_H - 40
  return { x: laneEdge, y: top, w: w - laneEdge * 2, h: bottom - top }
}

export const HOME_SIDE_W = 300
export const HOME_HEAD_H = 64

/** Transparent scene area inside the Home panel: the world canvas shows through here. */
export function homeSceneRect(w: number, h: number): Rect {
  const p = panelRect(w, h)
  const pad = 16
  return { x: p.x + pad, y: p.y + HOME_HEAD_H + pad, w: p.w - HOME_SIDE_W - pad * 3, h: p.h - HOME_HEAD_H - pad * 2 }
}

export function greetingTop(w: number, h: number): number {
  return miraCenter(w, h).y + MIRA_R_OUTER + 20
}
