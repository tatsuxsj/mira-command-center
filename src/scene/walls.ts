/**
 * Wall rules for the dollhouse: which footprint edges are exterior, and what each edge holds
 * (open spans, arches, doors, barn doors, windows, niches, exterior doors). Pure data and
 * functions over rooms.json, shared by the 3D scene (Dollhouse.tsx) and the plan renderer
 * (tools/plan.mts) so the two can never disagree.
 */
import { levels, roomBounds, roomById, rooms } from '@/adapters/home/rooms'
import type { Room } from '@/adapters/home/types'

export const DOOR_W = 0.95
/** the stair is the one room that spans both storeys: a well from the main floor to the basement slab */
export const STAIR = 'downstairs-stairwell'
export const WELL = -levels.lower.elevation
/** Which edges of a room share a wall with an adjacent room, so a doorway can be cut there. */
/** Pairs that are one open space: no wall on the shared edge. */
export const OPEN_PAIRS = new Set(['living-room|dining-room', 'dining-room|main-kitchen', 'downstairs-stairwell|stair-landing', 'main-kitchen|stair-landing'])
/** Pairs joined by an arch (2.0 m wide, 2.3 m to the crown) instead of a door. */
export const ARCH_PAIRS = new Set(['entrance-hallway|living-room', 'entrance-hallway|dining-room', 'entrance-hallway|main-kitchen'])
export const ARCH_W = 2.0
export const ARCH_TOP = 2.3
export const DOOR_TOP = 2.1
export const DOOR_COLOR = '#3b3f44' // the house's dark-grey interior doors, white-cased
export const FRONT_DOOR_COLOR = '#a8784a' // the oak craftsman front door with its glass top
export const pairKey = (a: string, b: string) => (ARCH_PAIRS.has(`${a}|${b}`) || ARCH_PAIRS.has(`${b}|${a}`) ? 'arch' : OPEN_PAIRS.has(`${a}|${b}`) || OPEN_PAIRS.has(`${b}|${a}`) ? 'open' : 'door') as OpeningKind
/** Where an opening sits along its shared wall, in house metres on the shared axis, when not centred. */
export const OPENING_AT: Record<string, number> = {
  // the three arches off the foyer: living near the front door, dining centred, kitchen toward its north end
  'entrance-hallway|living-room': 1.5,
  'entrance-hallway|main-kitchen': 11.6,
  // the office doors sit toward the far ends of their foyer walls
  'entrance-hallway|office-sj': 3.1,
  'entrance-hallway|office-james': 7.1,
  // the Jack-and-Jill bath: Office SJ enters through the passage at the bath's west end, Office James by the vanity
  'office-sj|shared-bathroom': 8.3,
  'office-james|shared-bathroom': 8.9,
  // the primary suite: bath door at the east end of the bedroom's south wall, closet off the bath's west wall, the water closet beside the laundry
  'master-bathroom|master-bedroom': 8.6,
  'master-bathroom|master-closet': 12.8,
  'master-bathroom|master-wc': 8.25,
  // lower level: kitchenette door at the east end of the entertainment room's rear wall, bedroom door mid-wall, bath off the bedroom
  'downstairs-kitchen|entertainment-room': 7.85,
  'downstairs-bedroom|entertainment-room': 11.55,
  'downstairs-bathroom|downstairs-bedroom': 8.85,
}
/** Openings narrower than the default for their kind: the kitchen arch is 1.6 m so the fridge fits south of it. */
export const OPENING_WIDTH: Record<string, number> = {
  'entrance-hallway|main-kitchen': 1.6,
}
const openingWidth = (a: string, b: string) => OPENING_WIDTH[`${a}|${b}`] ?? OPENING_WIDTH[`${b}|${a}`]
/** Pairs that share more than one wall but have a door on only one of them: which wall direction carries it. */
export const OPENING_AXIS: Record<string, 'horizontal' | 'vertical'> = {
  'downstairs-bedroom|entertainment-room': 'vertical',
}
/** Edges that stay solid whatever the room graph says (by footprint edge index): the nook wall under the stair, the pantry's straight walls. */
export const SOLID_EDGES: Record<string, number[]> = {
  'main-kitchen': [3, 4, 5, 7],
  pantry: [0, 2],
}
export const openingAt = (a: string, b: string): number | undefined => OPENING_AT[`${a}|${b}`] ?? OPENING_AT[`${b}|${a}`]
const openingAxis = (a: string, b: string) => OPENING_AXIS[`${a}|${b}`] ?? OPENING_AXIS[`${b}|${a}`]
export type OpeningKind = 'door' | 'arch' | 'open' | 'window'
export interface Opening {
  lo: number
  hi: number
  kind: OpeningKind
  /** this room draws the door leaf (one leaf per shared doorway) */
  owner?: boolean
  leaf?: string
  barn?: boolean
  sill?: number
  top?: number
}

const isDiagonal = (ax: number, ay: number, bx: number, by: number) => Math.abs(ay - by) > 1e-6 && Math.abs(ax - bx) > 1e-6

/** The room whose footprint carries this same edge reversed, for walls that are not axis-aligned (a corner-cut door). */
function roomAcrossEdge(room: Room, ax: number, ay: number, bx: number, by: number): Room | null {
  const x0 = room.origin[0] + ax
  const y0 = room.origin[1] + ay
  const x1 = room.origin[0] + bx
  const y1 = room.origin[1] + by
  for (const other of rooms) {
    if (other === room || other.floor !== room.floor || other.floor === 'exterior') continue
    const n = other.footprint.length
    for (let i = 0; i < n; i++) {
      const [px, py] = other.footprint[i]!
      const [qx, qy] = other.footprint[(i + 1) % n]!
      const close = (u: number, v: number, s: number, t: number) => Math.abs(u - s) < 0.05 && Math.abs(v - t) < 0.05
      if (close(other.origin[0] + px, other.origin[1] + py, x1, y1) && close(other.origin[0] + qx, other.origin[1] + qy, x0, y0)) return other
    }
  }
  return null
}

/** Openings along one footprint edge, in the edge's own coordinate (metres from its start). */
export function openingsOn(room: Room, ax: number, ay: number, bx: number, by: number, edgeIndex?: number): Opening[] {
  if (isDiagonal(ax, ay, bx, by)) {
    // a corner-cut wall: one door, centred, if the room across it is adjacent
    const other = roomAcrossEdge(room, ax, ay, bx, by)
    if (!other || !room.adjacent.includes(other.id)) return []
    const len = Math.hypot(bx - ax, by - ay)
    const width = Math.min(DOOR_W, len - 0.1)
    return [{ lo: len / 2 - width / 2, hi: len / 2 + width / 2, kind: pairKey(room.id, other.id), owner: room.id < other.id, leaf: DOOR_COLOR, sill: 0, top: DOOR_TOP }]
  }
  const horizontal = Math.abs(ay - by) < 1e-6
  if (edgeIndex !== undefined && SOLID_EDGES[room.id]?.includes(edgeIndex)) return []
  // u runs from (ax,ay) toward (bx,by); edges that run back toward the origin are mirrored
  const startCoord = horizontal ? ax : ay
  const reversed = horizontal ? bx < ax : by < ay
  const toU = (v: number) => (reversed ? startCoord - v : v - startCoord)
  const out: Opening[] = []
  for (const id of room.adjacent) {
    const other = roomById[id]
    if (!other || other.floor === 'exterior') continue
    const stairPair = room.id === STAIR || other.id === STAIR
    if (other.floor !== room.floor && !stairPair) continue
    const axis = openingAxis(room.id, other.id)
    if (axis && axis !== (horizontal ? 'horizontal' : 'vertical')) continue
    const b = roomBounds(other)
    let lo: number
    let hi: number
    if (horizontal) {
      const y = room.origin[1] + ay
      if (Math.abs(b.minY - y) > 0.05 && Math.abs(b.maxY - y) > 0.05) continue
      lo = Math.max(Math.min(ax, bx) + room.origin[0], b.minX) - room.origin[0]
      hi = Math.min(Math.max(ax, bx) + room.origin[0], b.maxX) - room.origin[0]
    } else {
      const x = room.origin[0] + ax
      if (Math.abs(b.minX - x) > 0.05 && Math.abs(b.maxX - x) > 0.05) continue
      lo = Math.max(Math.min(ay, by) + room.origin[1], b.minY) - room.origin[1]
      hi = Math.min(Math.max(ay, by) + room.origin[1], b.maxY) - room.origin[1]
    }
    if (hi - lo < 0.5) continue
    const kind = pairKey(room.id, other.id)
    const owner = room.id < other.id
    const barn = BARN_PAIRS.has(`${room.id}|${other.id}`) || BARN_PAIRS.has(`${other.id}|${room.id}`)
    let span: [number, number]
    if (kind === 'open') span = [lo, hi]
    else {
      const width = Math.min(openingWidth(room.id, other.id) ?? (kind === 'arch' ? ARCH_W : DOOR_W), hi - lo - 0.1)
      const at = openingAt(room.id, other.id)
      const wanted = at === undefined ? (lo + hi) / 2 : at - (horizontal ? room.origin[0] : room.origin[1])
      const mid = Math.max(lo + 0.15 + width / 2, Math.min(hi - 0.15 - width / 2, wanted))
      span = [mid - width / 2, mid + width / 2]
    }
    const u0 = toU(span[0])
    const u1 = toU(span[1])
    // the well's walls stand from the basement slab, so its main-floor doorway is a storey up
    const sill = room.id === STAIR && other.floor === 'main' ? WELL : 0
    out.push({ lo: Math.min(u0, u1), hi: Math.max(u0, u1), kind, owner, leaf: DOOR_COLOR, barn, sill, top: sill + DOOR_TOP })
  }
  return out
}
/** Doorways closed by a sliding barn door rather than a hinged leaf. */
export const BARN_PAIRS = new Set(['entrance-hallway|laundry', 'master-bathroom|master-closet'])

/** Windows, by room, as points on an exterior wall in house metres (the edge is found at build). */
export const WINDOWS: Record<string, { x: number; y: number; w?: number; sill?: number; top?: number }[]> = {
  'living-room': [
    { x: 2.3, y: 0, w: 1.8 }, // the wide front window over the sofa
    { x: 0, y: 3.1 }, // west wall, by the console
    { x: 0, y: 4.6 }, // west wall, by the armchair
  ],
  'dining-room': [{ x: 0, y: 7.0, w: 1.0 }],
  'main-kitchen': [{ x: 0, y: 10.55, w: 0.9, sill: 1.1 }], // west wall, over the farmhouse sink
  'office-sj': [
    { x: 8.4, y: 0.65, w: 1.0 }, // onto the porch
    { x: 10.6, y: 2.9 },
  ],
  'office-james': [{ x: 10.6, y: 8.1 }],
  'master-bedroom': [
    { x: 4.8, y: 17.75, w: 1.0, sill: 0.8, top: 2.3 }, // rear wall, west: over the bench
    { x: 9.6, y: 17.75, w: 1.0, sill: 0.8, top: 2.3 }, // rear wall, east: by the tree
    { x: 4.05, y: 15.75, w: 1.0, sill: 0.8, top: 2.3 }, // west wall, the bench corner
    { x: 10.6, y: 16.3, w: 1.0, sill: 0.8, top: 2.3 }, // east wall, the tree corner
  ],
  'master-bathroom': [{ x: 10.6, y: 11.6, w: 0.8, sill: 1.2 }], // east wall, over the vanity by the shower
  'entertainment-room': [{ x: 0, y: 11.3, w: 1.0, sill: 1.0, top: 2.0 }], // west wall, wood blinds
  'downstairs-bedroom': [
    { x: 10.6, y: 10.75, sill: 1.2, top: 2.0 },
    { x: 10.6, y: 12.75, sill: 1.2, top: 2.0 },
  ],
  'downstairs-bathroom': [{ x: 10.6, y: 14.2, w: 0.8, sill: 1.2 }],
}

export function windowsOn(room: Room, ax: number, ay: number, bx: number, by: number): Opening[] {
  const list = WINDOWS[room.id]
  if (!list || isDiagonal(ax, ay, bx, by)) return []
  const horizontal = Math.abs(ay - by) < 1e-6
  const out: Opening[] = []
  for (const win of list) {
    const lx = win.x - room.origin[0]
    const ly = win.y - room.origin[1]
    const onLine = horizontal ? Math.abs(ly - ay) < 0.05 : Math.abs(lx - ax) < 0.05
    const within = horizontal ? lx >= Math.min(ax, bx) + 0.3 && lx <= Math.max(ax, bx) - 0.3 : ly >= Math.min(ay, by) + 0.3 && ly <= Math.max(ay, by) - 0.3
    if (!onLine || !within) continue
    const w = win.w ?? 0.9
    if (coveredByRoom(room, win.x - w / 2, win.y - w / 2, win.x + w / 2, win.y + w / 2, horizontal)) continue
    const u = horizontal ? Math.abs(lx - ax) : Math.abs(ly - ay)
    out.push({ lo: u - w / 2, hi: u + w / 2, kind: 'window', sill: win.sill ?? 0.9, top: win.top ?? 2.1 })
  }
  return out
}

/** Whether another room on this floor stands against this stretch of wall (house metres). */
function coveredByRoom(room: Room, x0: number, y0: number, x1: number, y1: number, horizontal: boolean): boolean {
  for (const other of rooms) {
    if (other === room || other.floor !== room.floor || other.floor === 'exterior') continue
    const b = roomBounds(other)
    if (horizontal) {
      const y = (y0 + y1) / 2
      if (Math.abs(b.minY - y) > 0.05 && Math.abs(b.maxY - y) > 0.05) continue
      if (Math.min(x1, b.maxX) - Math.max(x0, b.minX) > 0.2) return true
    } else {
      const x = (x0 + x1) / 2
      if (Math.abs(b.minX - x) > 0.05 && Math.abs(b.maxX - x) > 0.05) continue
      if (Math.min(y1, b.maxY) - Math.max(y0, b.minY) > 0.2) return true
    }
  }
  return false
}

/** Exterior doors wider than a single leaf, by sensor id: the kitchenette's double doors to the yard. */
export const EXTERIOR_DOOR_WIDTH: Record<string, number> = { 'kitchenette-door': 1.6 }

/** An exterior door: a `*-door` sensor whose anchor sits on this edge. Returns its position along the edge and id. */
export function exteriorDoorOn(room: Room, ax: number, ay: number, bx: number, by: number): { at: number; id: string } | null {
  const horizontal = Math.abs(ay - by) < 1e-6
  for (const d of room.devices) {
    if (!/door/.test(d.id) || d.kind !== 'sensor') continue
    const [x, y] = d.anchor
    if (horizontal ? Math.abs(y - ay) < 0.3 && x >= Math.min(ax, bx) && x <= Math.max(ax, bx) : Math.abs(x - ax) < 0.3 && y >= Math.min(ay, by) && y <= Math.max(ay, by)) {
      return { at: horizontal ? x : y, id: d.id }
    }
  }
  return null
}

export function isExteriorEdge(room: Room, ax: number, ay: number, bx: number, by: number): boolean {
  if (isDiagonal(ax, ay, bx, by)) return roomAcrossEdge(room, ax, ay, bx, by) === null
  const horizontal = Math.abs(ay - by) < 1e-6
  for (const other of rooms) {
    if (other === room || other.floor !== room.floor || other.floor === 'exterior') continue
    const b = roomBounds(other)
    if (horizontal) {
      const y = room.origin[1] + ay
      if (Math.abs(b.minY - y) > 0.05 && Math.abs(b.maxY - y) > 0.05) continue
      const lo = Math.max(Math.min(ax, bx) + room.origin[0], b.minX)
      const hi = Math.min(Math.max(ax, bx) + room.origin[0], b.maxX)
      if (hi - lo > 0.3) return false
    } else {
      const x = room.origin[0] + ax
      if (Math.abs(b.minX - x) > 0.05 && Math.abs(b.maxX - x) > 0.05) continue
      const lo = Math.max(Math.min(ay, by) + room.origin[1], b.minY)
      const hi = Math.min(Math.max(ay, by) + room.origin[1], b.maxY)
      if (hi - lo > 0.3) return false
    }
  }
  return true
}


/** Arched recesses in a wall, by room: which footprint edge, position along it, width, depth outward. */
export const NICHES: Record<string, { edge: number; at: number; width: number; depth: number }> = {
  // kitchen edge 4 runs west along the rear wall under the stair flight; the arched range nook is recessed under the stair
  'main-kitchen': { edge: 4, at: 1.05, width: 1.5, depth: 0.3 },
}
/** Openings that the room graph cannot derive: from the stair's bottom landing west into the entertainment room. */
export const EXTRA_OPENINGS: Record<string, { edge: number; at: number; width: number }[]> = {
  // edge 3 is the well's west end, where the flight arrives at the slab beside the yard door
  [STAIR]: [{ edge: 3, at: 0.475, width: 0.85 }],
}
/** The flight's run: eight treads of 0.26 m, descending west from the landing. */
export const STAIR_RUN = 2.08
