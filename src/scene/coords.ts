/** CSS px (origin top-left, y down) → canvas world units (origin centre, y up). 1 unit = 1 px. */
export function toWorld(x: number, y: number, w: number, h: number): [number, number] {
  return [x - w / 2, h / 2 - y]
}
