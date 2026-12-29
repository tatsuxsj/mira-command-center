/**
 * Canvas → DOM anchor bridge (DEPTH.md § Canvas ↔ DOM anchoring). The scene writes projected
 * screen positions each frame; DOM consumers read them in their own rAF. No React involved.
 */
const MAX = 256
const ids: string[] = []
const index = new Map<string, number>()
/** x, y in CSS px; depth < 0 means hidden */
export const anchorXY = new Float32Array(MAX * 3)
export let anchorVersion = 0

export function anchorSlot(id: string): number {
  let i = index.get(id)
  if (i === undefined) {
    i = ids.length
    if (i >= MAX) throw new Error('too many anchors')
    ids.push(id)
    index.set(id, i)
    anchorXY[i * 3 + 2] = -1
  }
  return i
}

export function setAnchor(slot: number, x: number, y: number, depth: number): void {
  anchorXY[slot * 3] = x
  anchorXY[slot * 3 + 1] = y
  anchorXY[slot * 3 + 2] = depth
}

export function bumpAnchors(): void {
  anchorVersion++
}

export function readAnchor(id: string): { x: number; y: number; depth: number } | null {
  const i = index.get(id)
  if (i === undefined) return null
  return { x: anchorXY[i * 3]!, y: anchorXY[i * 3 + 1]!, depth: anchorXY[i * 3 + 2]! }
}

export function hideAllAnchors(): void {
  for (let i = 0; i < ids.length; i++) anchorXY[i * 3 + 2] = -1
  anchorVersion++
}
