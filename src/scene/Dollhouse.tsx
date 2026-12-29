import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore } from '@/store'
import { homeAdapter, houseBounds, levels, lot, roomBounds, roomById, rooms } from '@/adapters/home'
import type { HouseSnapshot, Room, RoomLive } from '@/adapters/home'
import { homeSceneRect } from '@/lib/layout'
import { D, ease, loop, motion } from '@/tokens/motion'
import { cubicBezier, lerp } from '@/lib/bezier'
import { anchorSlot, bumpAnchors, setAnchor } from './anchors'
import { Tween } from './tween'
import { renderMainOnce } from './mainPass'
import { CYL_ROT, PALETTE, floorColor, furnitureFor } from './furniture'

const easeLayout = cubicBezier(ease.layout)
const UP = new THREE.Vector3(0, 0, 1)
const WALL_H = 2.7 // open-top walls: tall enough for arches with headers, sconces and art
const WALL_T = 0.14
const DOOR_W = 0.95
const DEFAULT_ELEV = 0.86
const DRIFT_PAUSE_MS = 20000
const mainB = houseBounds('main')
/** the stair is the one room that spans both storeys: a well from the main floor to the basement slab */
const STAIR = 'downstairs-stairwell'
const WELL = -levels.lower.elevation
/** how far the main floor lifts to show the lower level when a lower room is focused */
const LIFT = 7.5
/** ground height across the lot: the raised front lawn behind the street wall, falling to the walkout yard */
function grade(y: number): number {
  if (y < lot.retainingWallY) return -1.1
  if (y < 3) return -0.5
  if (y < 16) return -0.5 + ((y - 3) / 13) * (-3.6 + 0.5)
  return -3.6
}
const WARM = new THREE.Color('#ffd4a0')
const GOLD = new THREE.Color('#e2c47f')

interface RoomNode {
  room: Room
  group: THREE.Group
  floor: THREE.Mesh
  shade: THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>
  ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>
  light: THREE.PointLight | null
  lamps: { id: string; mat: THREE.MeshStandardMaterial }[]
  /** wall groups with their outward normals, for the cutaway when a room is focused */
  edges: { g: THREE.Group; nx: number; ny: number }[]
  /** wall-hung pieces that hide with their wall */
  mounted: { mesh: THREE.Mesh; nx: number; ny: number }[]
  center: THREE.Vector3
  anchor: number
  w: number
  d: number
}
/** Height factor a wall drops to when it stands between the camera and a focused room. */
const CUT_SCALE = 0.1
/** Camera yaw when a room is focused, chosen so the room's defining wall is the far wall. */
const FOCUS_YAW: Record<string, number> = {
  'living-room': -0.8, // from the front-right: console wall and fireplace far
  'master-bathroom': 0.8, // from the rear-right: vanity, mirrors and sconces far
  'office-sj': 0.8, // from the rear: the desk at the window far
}
const DEFAULT_FOCUS_YAW = -2.3
const OUTWARD: Record<string, [number, number]> = { front: [0, -1], rear: [0, 1], left: [-1, 0], right: [1, 0] }

function offsetOf(room: Room): [number, number, number] {
  return [0, 0, levels[room.floor].elevation]
}

/** Which edges of a room share a wall with an adjacent room, so a doorway can be cut there. */
/** Pairs that are one open space: no wall on the shared edge. */
const OPEN_PAIRS = new Set(['living-room|dining-room', 'dining-room|main-kitchen'])
/** Pairs joined by an arch (2.0 m wide, 2.3 m to the crown) instead of a door. */
const ARCH_PAIRS = new Set(['entrance-hallway|living-room', 'entrance-hallway|dining-room', 'entrance-hallway|main-kitchen'])
const ARCH_W = 2.0
const ARCH_TOP = 2.3
const DOOR_TOP = 2.1
const DOOR_COLOR = '#3b3f44' // the house's dark-grey interior doors, white-cased
const FRONT_DOOR_COLOR = '#a8784a' // the oak craftsman front door with its glass top
const pairKey = (a: string, b: string) => (ARCH_PAIRS.has(`${a}|${b}`) || ARCH_PAIRS.has(`${b}|${a}`) ? 'arch' : OPEN_PAIRS.has(`${a}|${b}`) || OPEN_PAIRS.has(`${b}|${a}`) ? 'open' : 'door') as OpeningKind
/** Where an opening sits along its shared wall, in house metres on the shared axis, when not centred. */
const OPENING_AT: Record<string, number> = {
  // the kitchen arch is at the north end of the hall wall, beside the fridge
  'entrance-hallway|main-kitchen': 13.0,
  // the bedroom door of the shared bath is past the vanity, toward the tub
  'office-james|shared-bathroom': 9.3,
  // the kitchenette opens off the entertainment room's north end, clear of the sofa wall
  'entertainment-room|downstairs-kitchen': 18.3,
}
const openingAt = (a: string, b: string): number | undefined => OPENING_AT[`${a}|${b}`] ?? OPENING_AT[`${b}|${a}`]
type OpeningKind = 'door' | 'arch' | 'open' | 'window'
interface Opening {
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

/** Openings along one footprint edge, in the edge's own coordinate (metres from its start). */
function openingsOn(room: Room, ax: number, ay: number, bx: number, by: number): Opening[] {
  const horizontal = Math.abs(ay - by) < 1e-6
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
    if (hi - lo < 0.6) continue
    const kind = pairKey(room.id, other.id)
    const owner = room.id < other.id
    const barn = BARN_PAIRS.has(`${room.id}|${other.id}`) || BARN_PAIRS.has(`${other.id}|${room.id}`)
    let span: [number, number]
    if (kind === 'open') span = [lo, hi]
    else {
      const width = Math.min(kind === 'arch' ? ARCH_W : DOOR_W, hi - lo - 0.3)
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
const BARN_PAIRS = new Set(['entrance-hallway|laundry', 'master-bathroom|master-bedroom'])
/** The dark barn door on its black track, slid half-open beside its doorway. */
function barnDoor(o: Opening): THREE.Group {
  const g = new THREE.Group()
  const w = o.hi - o.lo + 0.1
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, DOOR_TOP + 0.08), mat(DOOR_COLOR, 0.6))
  slab.position.set(o.lo - 0.5 + w / 2, WALL_T / 2 + 0.05, (o.sill ?? 0) + (DOOR_TOP + 0.08) / 2)
  slab.castShadow = true
  g.add(slab)
  const track = new THREE.Mesh(new THREE.BoxGeometry(w * 2 - 0.2, 0.03, 0.04), mat('#111214', 0.5, 0.4))
  track.position.set(o.lo - 0.5 + w, WALL_T / 2 + 0.06, (o.sill ?? 0) + DOOR_TOP + 0.2)
  g.add(track)
  return g
}

/** Windows, by room, as points on an exterior wall in house metres (the edge is found at build). */
const WINDOWS: Record<string, { x: number; y: number; w?: number; sill?: number; top?: number }[]> = {
  'living-room': [
    { x: 1.4, y: 0 }, // front wall, over the sofa
    { x: 0, y: 4.4 }, // west wall, over the armchair
  ],
  'dining-room': [{ x: 0, y: 7.5, w: 1.0 }],
  'main-kitchen': [{ x: 1.0, y: 14.1, w: 0.9, sill: 1.1 }], // over the farmhouse sink, to the back yard
  'office-sj': [
    { x: 10.6, y: 4.4 },
    { x: 8.3, y: 2.4 }, // onto the porch
  ],
  'office-james': [{ x: 10.6, y: 10.2 }],
  'master-bedroom': [
    { x: 5.3, y: 19.0, w: 1.0, sill: 0.8, top: 2.3 }, // over the bench
    { x: 9.6, y: 19.0, w: 1.0, sill: 0.8, top: 2.3 }, // right of the bed
    { x: 10.6, y: 17.6, w: 1.0, sill: 0.8, top: 2.3 },
    { x: 10.6, y: 12.9, w: 1.0, sill: 0.8, top: 2.3 }, // the sitting alcove
  ],
  'master-bathroom': [{ x: 2.9, y: 19.0, w: 0.8, sill: 1.2 }], // beside the shower
  'entertainment-room': [{ x: 4.6, y: 19.0, w: 1.0, sill: 1.0, top: 2.0 }], // wood blinds, beside the rear door
  'downstairs-bedroom': [{ x: 10.6, y: 12.5, sill: 1.2, top: 2.0 }],
}

function windowsOn(room: Room, ax: number, ay: number, bx: number, by: number): Opening[] {
  const list = WINDOWS[room.id]
  if (!list) return []
  const horizontal = Math.abs(ay - by) < 1e-6
  const out: Opening[] = []
  for (const win of list) {
    const lx = win.x - room.origin[0]
    const ly = win.y - room.origin[1]
    const onLine = horizontal ? Math.abs(ly - ay) < 0.05 : Math.abs(lx - ax) < 0.05
    const within = horizontal ? lx >= Math.min(ax, bx) + 0.3 && lx <= Math.max(ax, bx) - 0.3 : ly >= Math.min(ay, by) + 0.3 && ly <= Math.max(ay, by) - 0.3
    if (!onLine || !within) continue
    const u = horizontal ? Math.abs(lx - ax) : Math.abs(ly - ay)
    const w = win.w ?? 0.9
    out.push({ lo: u - w / 2, hi: u + w / 2, kind: 'window', sill: win.sill ?? 0.9, top: win.top ?? 2.1 })
  }
  return out
}

/** Wall piece around an opening: a slab with the arch, doorway or window cut out, extruded to wall thickness. */
function header(h: number, o: Opening, material: THREE.Material): THREE.Mesh {
  const { lo, hi, kind } = o
  const shape = new THREE.Shape()
  shape.moveTo(lo, 0)
  shape.lineTo(hi, 0)
  shape.lineTo(hi, h)
  shape.lineTo(lo, h)
  shape.closePath()
  const hole = new THREE.Path()
  const w = hi - lo
  if (kind === 'arch') {
    const r = w / 2
    const springing = ARCH_TOP - r
    hole.moveTo(lo, 0)
    hole.lineTo(hi, 0)
    hole.lineTo(hi, springing)
    hole.absarc(lo + r, springing, r, 0, Math.PI, false)
    hole.lineTo(lo, 0)
  } else {
    const bottom = o.sill ?? (kind === 'window' ? 0.9 : 0)
    const top = o.top ?? (kind === 'window' ? 2.1 : DOOR_TOP)
    hole.moveTo(lo, bottom)
    hole.lineTo(hi, bottom)
    hole.lineTo(hi, top)
    hole.lineTo(lo, top)
    hole.lineTo(lo, bottom)
  }
  shape.holes.push(hole)
  const geo = new THREE.ExtrudeGeometry(shape, { depth: WALL_T, bevelEnabled: false })
  const m = new THREE.Mesh(geo, material)
  m.rotation.x = Math.PI / 2 // shape plane (u, z) stands up; extrusion runs along -y
  m.position.y = WALL_T / 2
  m.castShadow = true
  m.receiveShadow = true
  return m
}

/** A door leaf hinged at the opening's start, swung 70° into the room (interior is +y in the edge frame). */
function doorLeaf(o: Opening): THREE.Group {
  const g = new THREE.Group()
  const w = o.hi - o.lo - 0.06
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(w, 0.045, DOOR_TOP - 0.04), mat(o.leaf ?? DOOR_COLOR, 0.6))
  leaf.position.set(w / 2, 0, (DOOR_TOP - 0.04) / 2)
  leaf.castShadow = true
  g.add(leaf)
  if (o.leaf === FRONT_DOOR_COLOR) {
    const lite = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, 0.05, 0.45), mat('#b9c7d2', 0.2, 0.3))
    lite.position.set(w / 2, 0, 1.75)
    g.add(lite)
  }
  g.position.set(o.lo + 0.03, 0, o.sill ?? 0)
  g.rotation.z = (70 * Math.PI) / 180
  return g
}

/** An exterior door: a `*-door` sensor whose anchor sits on this edge. Returns its position along the edge and id. */
function exteriorDoorOn(room: Room, ax: number, ay: number, bx: number, by: number): { at: number; id: string } | null {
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

function isExteriorEdge(room: Room, ax: number, ay: number, bx: number, by: number): boolean {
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

const matCache = new Map<string, THREE.MeshStandardMaterial>()
function mat(color: string, rough = 0.85, metal = 0, emissive?: string): THREE.MeshStandardMaterial {
  const key = `${color}|${rough}|${metal}|${emissive ?? ''}`
  let m = matCache.get(key)
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal })
    if (emissive) {
      m.emissive = new THREE.Color(emissive)
      m.emissiveIntensity = 0.6
    }
    matCache.set(key, m)
  }
  return m
}

/** Solid wall piece from u0 to u1 along an edge frame (x along the edge, y its normal). */
function piece(u0: number, u1: number, h: number, material: THREE.Material): THREE.Mesh {
  const geo = new THREE.BoxGeometry(u1 - u0 + WALL_T, WALL_T, h)
  const m = new THREE.Mesh(geo, material)
  m.position.set((u0 + u1) / 2, 0, h / 2)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

/** Arched recesses in a wall, by room: which footprint edge, position along it, width, depth outward. */
const NICHES: Record<string, { edge: number; at: number; width: number; depth: number }> = {
  // kitchen rear wall is edge 2 (from (w,d) back to (0,d)); the arched range nook fills its east end,
  // recessed into the storage behind
  'main-kitchen': { edge: 2, at: 4.3 - 3.25, width: 1.5, depth: 0.35 },
}
/** Openings that the room graph cannot derive: the stair's landing door into the basement room around it. */
const EXTRA_OPENINGS: Record<string, { edge: number; at: number; width: number }[]> = {
  [STAIR]: [{ edge: 2, at: 0.55, width: 0.85 }],
}
/** Rooms whose walls are not the house's warm white. */
const WALL_COLOR: Record<string, string> = {
  'half-bath': '#2a3148', // navy wainscot under the dark floral paper
}
/** Rooms with no floor at this level: the stairwell is a well with the treads descending inside it. */
const WELL_DEPTH: Record<string, number> = { [STAIR]: WELL }
/** Main-floor rooms over the crawlspace get a dark skirt below them down to the ground. */
const SKIRT_ROOMS = new Set(['living-room', 'front-porch', 'entrance-hallway', 'office-sj', 'shared-bathroom', 'office-james', 'half-bath', 'laundry', 'dining-room', 'main-kitchen'])

function buildRoom(room: Room): RoomNode {
  const [dx, dy, z0] = offsetOf(room)
  const b = roomBounds(room)
  const w = b.maxX - b.minX
  const d = b.maxY - b.minY
  const group = new THREE.Group()
  group.position.set(room.origin[0] + dx, room.origin[1] + dy, z0)
  const isExt = room.floor === 'exterior'

  // floor slab
  const shape = new THREE.Shape(room.footprint.map(([x, y]) => new THREE.Vector2(x, y)))
  const slab = room.id === 'front-porch' ? 0.3 : isExt ? 0.04 : 0.12
  let floorGeo: THREE.BufferGeometry
  if (isExt && room.id !== 'front-porch') {
    // yard and driveway follow the ground, which falls away toward the back fence
    const g = new THREE.PlaneGeometry(w, d, 4, 40)
    g.translate(w / 2, d / 2, 0)
    const pos = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) pos.setZ(i, grade(pos.getY(i) + room.origin[1]) + 0.03 - z0)
    g.computeVertexNormals()
    floorGeo = g
  } else {
    const ext = new THREE.ExtrudeGeometry(shape, { depth: slab, bevelEnabled: false })
    ext.translate(0, 0, -slab - (WELL_DEPTH[room.id] ?? 0))
    floorGeo = ext
  }
  const floor = new THREE.Mesh(floorGeo, mat(floorColor(room), isExt ? 1 : 0.7))
  floor.receiveShadow = true
  floor.userData.room = room.id
  group.add(floor)
  const well = WELL_DEPTH[room.id] ?? 0
  // what stands under the floor: a dark brick-and-batten skirt over the crawlspace at the front,
  // a block plinth under the basement rooms
  if (SKIRT_ROOMS.has(room.id) || room.floor === 'lower') {
    const depth = room.floor === 'lower' ? 0.9 : 2.2
    const plinthGeo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
    plinthGeo.translate(0, 0, -depth - slab + 0.01)
    const plinth = new THREE.Mesh(plinthGeo, mat(room.floor === 'lower' ? '#2a2b2d' : '#242426', 0.95))
    plinth.receiveShadow = true
    group.add(plinth)
  }

  const lamps: { id: string; mat: THREE.MeshStandardMaterial }[] = []
  const edges: RoomNode['edges'] = []
  const mounted: RoomNode['mounted'] = []
  if (!isExt) {
    // walls with doorways on shared edges; exterior walls in siding white, interior warm white
    const n = room.footprint.length
    const baseH = room.floor === 'lower' ? WALL_H - 0.4 : room.id === 'master-bedroom' ? WALL_H + 0.25 : WALL_H
    // the stair well's walls run from the basement slab up to the main-floor wall height
    const h = baseH + well
    for (let i = 0; i < n; i++) {
      const [ax, ay] = room.footprint[i]!
      const [bx, by] = room.footprint[(i + 1) % n]!
      const exterior = isExteriorEdge(room, ax, ay, bx, by)
      // outside: white lap siding upstairs; the basement storey is painted white inside and clad in
      // black-painted block outside
      const material = mat(WALL_COLOR[room.id] ?? (exterior && room.floor !== 'lower' ? '#e4e1da' : '#efe9df'), 0.9)
      const len = Math.hypot(bx - ax, by - ay)
      const horizontal = Math.abs(ay - by) < 1e-6
      // edge frame: u runs from (ax,ay) toward (bx,by)
      const angle = Math.atan2(by - ay, bx - ax)
      const edge = new THREE.Group()
      edge.position.set(ax, ay, -well)
      edge.rotation.z = angle
      group.add(edge)
      // footprints wind counter-clockwise, so the outside is to the right of the direction of travel
      edges.push({ g: edge, nx: (by - ay) / len, ny: -(bx - ax) / len })
      const openings: Opening[] = exterior ? windowsOn(room, ax, ay, bx, by) : openingsOn(room, ax, ay, bx, by)
      const outer = exteriorDoorOn(room, ax, ay, bx, by)
      if (outer !== null) {
        const u = horizontal ? Math.abs(outer.at - ax) : Math.abs(outer.at - ay)
        openings.push({ lo: u - 0.5, hi: u + 0.5, kind: 'door', owner: true, leaf: outer.id === 'front-door' ? FRONT_DOOR_COLOR : DOOR_COLOR })
      }
      const niche = NICHES[room.id]
      if (niche && niche.edge === i) openings.push({ lo: niche.at - niche.width / 2, hi: niche.at + niche.width / 2, kind: 'arch' })
      for (const x of EXTRA_OPENINGS[room.id] ?? []) if (x.edge === i) openings.push({ lo: x.at - x.width / 2, hi: x.at + x.width / 2, kind: 'door', owner: true, leaf: DOOR_COLOR })
      openings.sort((p, q) => p.lo - q.lo)
      // solid pieces between openings, headers over arches, doors and windows, nothing over open spans
      let cursor = 0
      for (const o of openings) {
        const lo = Math.max(0, o.lo)
        const hi = Math.min(len, o.hi)
        if (hi - lo < 0.2) continue
        if (lo - cursor > 0.05) edge.add(piece(cursor, lo, h, material))
        if (o.kind !== 'open') edge.add(header(h, { ...o, lo, hi }, material))
        if (o.kind === 'door' && o.owner) edge.add(o.barn ? barnDoor({ ...o, lo, hi }) : doorLeaf({ ...o, lo, hi }))
        cursor = Math.max(cursor, hi)
      }
      if (len - cursor > 0.05) edge.add(piece(cursor, len, h, material))
      if (exterior && room.floor === 'lower') {
        const clad = new THREE.Mesh(new THREE.BoxGeometry(len + WALL_T + 0.06, 0.06, WELL - 0.12), mat('#2a2b2d', 0.95))
        clad.position.set(len / 2, -(WALL_T / 2 + 0.03), (WELL - 0.12) / 2)
        clad.castShadow = true
        clad.receiveShadow = true
        edge.add(clad)
      }
      // dark trim cap on exterior walls upstairs
      if (exterior && room.floor === 'main') {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(len + WALL_T, WALL_T + 0.02, 0.06), mat('#1b1d22', 0.6))
        cap.position.set(len / 2, 0, h + 0.03)
        edge.add(cap)
      }
      // the arched range nook: a recess behind the arch, picket-tiled back and cheeks
      if (niche && niche.edge === i) {
        const tile = mat('#f4f2ed', 0.35)
        const back = new THREE.Mesh(new THREE.BoxGeometry(niche.width + 0.3, 0.1, h), tile)
        back.position.set(niche.at, -(niche.depth + 0.05), h / 2)
        edge.add(back)
        for (const side of [-1, 1]) {
          const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.1, niche.depth, h), tile)
          cheek.position.set(niche.at + side * (niche.width / 2 + 0.1), -niche.depth / 2, h / 2)
          edge.add(cheek)
        }
      }
    }
    // the double-sided fireplace: a freestanding grey plaster chimney between living and dining,
    // standing mostly on the living side, with a cast-iron insert each face and a slate hearth
    if (room.id === 'living-room') {
      // the partition from the west wall carries the console and the canvas; the chimney ends it,
      // and the passage to the dining room is open between the chimney and the hall wall
      const fy = d
      const fx = 2.55
      const wallMat = mat('#efe9df', 0.9)
      const part = new THREE.Mesh(new THREE.BoxGeometry(1.85, WALL_T, WALL_H), wallMat)
      part.position.set(0.925, fy, WALL_H / 2)
      part.castShadow = true
      group.add(part)
      const plaster = mat('#54565a', 0.95)
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.85, 1.3), plaster)
      base.position.set(fx, fy, 0.65)
      base.castShadow = true
      group.add(base)
      const shoulder = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.75, 0.35), plaster)
      shoulder.position.set(fx, fy, 1.3 + 0.175)
      group.add(shoulder)
      const stack = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.66, WALL_H + 0.35 - 1.65), plaster)
      stack.position.set(fx, fy, (1.65 + WALL_H + 0.35) / 2)
      stack.castShadow = true
      group.add(stack)
      for (const side of [-1, 1]) {
        const fire = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.04, 0.7), mat('#111214', 0.6, 0.4))
        fire.position.set(fx, fy + side * 0.425, 0.5)
        group.add(fire)
        const hearth = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 0.03), mat('#2b2c2e', 0.6))
        hearth.position.set(fx, fy + side * 0.7, 0.015)
        group.add(hearth)
      }
    }
  }
  {
    // furniture, inside and out
    for (const p of furnitureFor(room, w, d)) {
      let mesh: THREE.Mesh
      if (p.kind === 'box') {
        let m: THREE.MeshStandardMaterial = mat(p.color, p.rough ?? 0.8, p.metal ?? 0, p.emissive)
        if (p.opacity !== undefined) {
          m = m.clone()
          m.transparent = true
          m.opacity = p.opacity
          m.depthWrite = false
        }
        mesh = new THREE.Mesh(new THREE.BoxGeometry(...p.size), m)
        if (p.rz) mesh.rotation.z = p.rz
      } else {
        mesh = new THREE.Mesh(new THREE.CylinderGeometry(p.rt ?? p.r, p.r, p.h, 20), mat(p.color, p.rough ?? 0.8, p.metal ?? 0, p.emissive))
        mesh.rotation.set(...CYL_ROT)
      }
      mesh.position.set(p.at[0], p.at[1], p.at[2])
      mesh.castShadow = true
      mesh.receiveShadow = true
      group.add(mesh)
      if (p.wall) {
        const [nx, ny] = OUTWARD[p.wall]!
        mounted.push({ mesh, nx, ny })
      }
      if (p.emissive && p.emissive === PALETTE.lampShade) lamps.push({ id: `${room.id}-lamp-${lamps.length}`, mat: mesh.material as THREE.MeshStandardMaterial })
    }
  }

  // one warm point light per interior room, driven by the room's light state
  let light: THREE.PointLight | null = null
  if (!isExt) {
    light = new THREE.PointLight(WARM, 0, Math.max(w, d) * 1.6, 2)
    light.position.set(w / 2, d / 2, Math.min(WALL_H - 0.2, 2.1))
    group.add(light)
  }
  // ceiling lamp dots at light device anchors
  for (const dev of room.devices) {
    if (dev.kind !== 'light') continue
    const m = mat(PALETTE.lampShade, 0.5, 0, PALETTE.lampShade).clone()
    const dot = new THREE.Mesh(new THREE.SphereGeometry(isExt ? 0.14 : 0.1, 12, 10), m)
    dot.position.set(dev.anchor[0], dev.anchor[1], Math.min(dev.anchor[2], isExt ? 2.4 : WALL_H + 0.2))
    group.add(dot)
    lamps.push({ id: dev.id, mat: m })
  }

  // focus affordances: dim shade and a gold ring
  const shade = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, d + 0.02, WALL_H + 0.4), new THREE.MeshBasicMaterial({ color: '#060a12', transparent: true, opacity: 0, depthWrite: false }))
  shade.position.set(w / 2, d / 2, (WALL_H + 0.4) / 2 - 0.15)
  shade.visible = false
  group.add(shade)
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.26, 48), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }))
  ring.position.set(w / 2, d / 2, 0.02)
  ring.scale.setScalar(Math.max(w, d) * 1.1)
  group.add(ring)

  const center = new THREE.Vector3(room.origin[0] + dx + w / 2, room.origin[1] + dy + d / 2, z0 + (isExt ? 0.3 : WALL_H + 0.4))
  return { room, group, floor, shade, ring, light, lamps, edges, mounted, center, anchor: anchorSlot(`room:${room.id}`), w, d }
}

/** The lot at 643 Gillette: a raised front lawn behind the street's retaining wall, the hex-paver
 *  walk to the porch steps, the gravel driveway on the east, gravel and stepping stones along the
 *  side, ground falling three metres to the walkout yard with its gravel apron, patio chairs, fire
 *  bowl and privacy fence, and the oaks. Everything sits on `grade(y)`. */
function buildLot(): THREE.Group {
  const g = new THREE.Group()
  const lotW = lot.maxX - lot.minX
  const lotD = lot.maxY - lot.minY
  const cx = (lot.minX + lot.maxX) / 2
  const cy = (lot.minY + lot.maxY) / 2
  // ground as a height field: dark surround, the lawn on the lot itself
  const ground = (x0: number, y0: number, x1: number, y1: number, color: string, lift: number) => {
    const geo = new THREE.PlaneGeometry(x1 - x0, y1 - y0, 2, 120)
    geo.translate((x0 + x1) / 2, (y0 + y1) / 2, 0)
    const pos = geo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) pos.setZ(i, grade(pos.getY(i)) + lift)
    geo.computeVertexNormals()
    const m = new THREE.Mesh(geo, mat(color, 1))
    m.receiveShadow = true
    return m
  }
  g.add(ground(cx - lotW / 2 - 15, cy - lotD / 2 - 15, cx + lotW / 2 + 15, cy + lotD / 2 + 15, '#2c3f2a', -0.04))
  g.add(ground(lot.minX, lot.minY, lot.maxX, lot.maxY, '#3b5a33', 0))
  // street and the sidewalk's retaining wall
  const street = new THREE.Mesh(new THREE.BoxGeometry(lotW + 30, 6, 0.1), mat('#2d3138', 0.9))
  street.position.set(cx, lot.minY - 3, -1.15)
  g.add(street)
  const wall = new THREE.Mesh(new THREE.BoxGeometry(lotW, 0.25, 0.7), mat('#9a9790', 0.9))
  wall.position.set(cx, lot.retainingWallY, -0.75)
  wall.castShadow = true
  g.add(wall)
  // hex-paver walk from the sidewalk straight to the steps at the west end of the porch, three
  // concrete steps with black brick cheeks up to the porch deck
  const DOOR_X = 5.1
  const walk = new THREE.Mesh(new THREE.BoxGeometry(1.2, -lot.retainingWallY - 1.0, 0.05), mat('#a39d93', 1))
  walk.position.set(DOOR_X, (lot.retainingWallY - 1.0) / 2, -0.48)
  walk.receiveShadow = true
  g.add(walk)
  for (let i = 0; i < 3; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.3, 0.17), mat('#8c8780', 1))
    step.position.set(DOOR_X, -0.15 - i * 0.3, -0.085 - i * 0.17)
    step.castShadow = true
    g.add(step)
  }
  for (const sx of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.0, 0.6), mat('#242426', 0.9))
    cheek.position.set(DOOR_X + sx * 0.8, -0.5, -0.3)
    g.add(cheek)
  }
  // mailbox and the sign post out front
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.2), mat('#1b1d22', 0.7))
  post.position.set(3.4, -6.0, 0.1)
  g.add(post)
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.25), mat('#1b1d22', 0.7))
  box.position.set(3.4, -6.0, 0.8)
  g.add(box)
  // gravel driveway on the east, sunk a little between its concrete edge walls
  const drive = ground(10.7, lot.minY, lot.maxX - 0.1, 9.0, '#b7b4ac', 0.02)
  g.add(drive)
  for (const x of [10.65, lot.maxX - 0.05]) {
    for (let y = -6.5; y < 8.5; y += 1.0) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.02, 0.5), mat('#a8a49c', 1))
      seg.position.set(x, y + 0.5, grade(y + 0.5) + 0.22)
      g.add(seg)
    }
  }
  // gravel strip with stepping stones along the east wall, the AC unit by the office
  for (let y = 2.6; y < 18.5; y += 1.0) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.0, 0.04), mat('#b7b4ac', 1))
    strip.position.set(11.1, y + 0.5, grade(y + 0.5) + 0.02)
    g.add(strip)
    const stone = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.04), mat('#9c9a94', 1))
    stone.position.set(11.1, y + 0.5, grade(y + 0.5) + 0.05)
    g.add(stone)
  }
  const ac = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.75), mat('#9aa1a8', 0.5, 0.4))
  ac.position.set(11.2, 7.0, grade(7.0) + 0.4)
  g.add(ac)
  // the back yard: gravel apron along the house, stepping-stone path, two black chairs and the
  // fire bowl under the oak, the short wood stair with black balusters up to the lower rear door
  const apron = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.4, 0.04), mat('#b7b4ac', 1))
  apron.position.set(5.3, 19.75, grade(19.75) + 0.02)
  g.add(apron)
  for (let i = 0; i < 7; i++) {
    const stone = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.04), mat('#9c9a94', 1))
    stone.position.set(2.6 + i * 0.15, 20.6 + i * 0.7, grade(20.6 + i * 0.7) + 0.05)
    g.add(stone)
  }
  const yardZ = grade(22)
  for (const [x, y, rz] of [[1.2, 22.4, 0.6], [2.6, 23.0, -0.4]] as const) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.06), mat('#1b1d22', 0.7))
    seat.position.set(x, y, yardZ + 0.45)
    seat.rotation.z = rz
    g.add(seat)
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.5), mat('#1b1d22', 0.7))
    back.position.set(x - Math.sin(rz) * 0.28, y + Math.cos(rz) * 0.28, yardZ + 0.72)
    back.rotation.z = rz
    g.add(back)
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.44), mat('#1b1d22', 0.7))
      leg.position.set(x + sx * 0.27, y + sy * 0.27, yardZ + 0.22)
      g.add(leg)
    }
  }
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.3, 0.28, 16), mat('#2a2d33', 0.8))
  bowl.rotation.set(Math.PI / 2, 0, 0)
  bowl.position.set(2.0, 21.6, yardZ + 0.16)
  g.add(bowl)
  const stairZ = levels.lower.elevation
  for (let i = 0; i < 4; i++) {
    const tread = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, 0.05), mat('#c9a66b', 0.9))
    tread.position.set(3.0, 19.3 + i * 0.28, stairZ - 0.03 - i * 0.17)
    g.add(tread)
  }
  for (const sx of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.2, 0.05), mat('#c9a66b', 0.9))
    rail.position.set(3.0 + sx * 0.6, 19.85, stairZ + 0.6)
    rail.rotation.x = 0.45
    g.add(rail)
    for (let i = 0; i < 4; i++) {
      const bal = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.75), mat('#1b1d22', 0.7))
      bal.position.set(3.0 + sx * 0.6, 19.3 + i * 0.28, stairZ + 0.3 - i * 0.17)
      g.add(bal)
    }
  }
  // new wood privacy fence from mid-lot to the back on both sides and across the rear, following the ground
  const fence = (x0: number, y0: number, x1: number, y1: number) => {
    const len = Math.hypot(x1 - x0, y1 - y0)
    const n = Math.max(1, Math.round(len / 1.2))
    for (let i = 0; i < n; i++) {
      const t0 = i / n
      const t1 = (i + 1) / n
      const xa = x0 + (x1 - x0) * t0
      const ya = y0 + (y1 - y0) * t0
      const xb = x0 + (x1 - x0) * t1
      const yb = y0 + (y1 - y0) * t1
      const zm = grade((ya + yb) / 2)
      const f = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(xb - xa, yb - ya) + 0.02, 0.08, 1.85), mat('#c9a66b', 0.95))
      f.position.set((xa + xb) / 2, (ya + yb) / 2, zm + 0.92)
      f.rotation.z = Math.atan2(yb - ya, xb - xa)
      f.castShadow = true
      g.add(f)
    }
  }
  fence(lot.minX, lot.fenceFromY, lot.minX, lot.maxY)
  fence(lot.maxX, lot.fenceFromY, lot.maxX, lot.maxY)
  fence(lot.minX, lot.maxY, lot.maxX, lot.maxY)
  fence(lot.minX, lot.fenceFromY, -0.2, lot.fenceFromY) // left return to the house
  fence(10.7, lot.fenceFromY, lot.maxX, lot.fenceFromY) // the gate across the driveway
  // trees: the oak out front, the yard oak by the chairs, one at the back fence
  const treeAt = (x: number, y: number, s: number) => {
    const z = grade(y)
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.22 * s, 3.2 * s, 10), mat('#4a3a2a', 1))
    trunk.rotation.set(Math.PI / 2, 0, 0)
    trunk.position.set(x, y, z + 1.6 * s)
    trunk.castShadow = true
    g.add(trunk)
    for (const [ox, oy, oz, r] of [[0, 0, 3.6, 1.5], [0.8, 0.4, 4.3, 1.0], [-0.7, -0.5, 4.1, 0.9]] as const) {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(r * s, 14, 12), mat('#3a6a3a', 1))
      ball.position.set(x + ox * s, y + oy * s, z + oz * s)
      ball.castShadow = true
      g.add(ball)
    }
  }
  treeAt(-1.6, -5.6, 1.0)
  treeAt(0.6, 23.4, 1.1)
  treeAt(12.2, 27.5, 1.0)
  return g
}

/**
 * The house as a lit dollhouse: cutaway rooms with floors, walls, doorways, furniture and warm
 * lamps, on a lot with grass, a deck, a fence and trees. Rendered in its own perspective pass
 * scissored to the Home panel slot, with ACES tone mapping and soft shadows. Lights follow the
 * adapter (live or replay); clicking a room flies to it and shades the rest.
 */
export function Dollhouse({ alphaRef }: { alphaRef: React.MutableRefObject<number> }) {
  const { gl, scene, camera, size } = useThree()
  const sub = useMemo(() => {
    const s = new THREE.Scene()
    s.background = null
    return s
  }, [])
  const cam = useMemo(() => {
    const c = new THREE.PerspectiveCamera(42, 1, 0.1, 400)
    c.up.copy(UP)
    return c
  }, [])
  const nodes = useMemo(() => rooms.map(buildRoom), [])
  const lot = useMemo(buildLot, [])
  /** the main storey and its porch, lifted away when a basement room is focused */
  const mainGroup = useMemo(() => new THREE.Group(), [])
  const lifts = (n: RoomNode) => n.room.floor === 'main' || n.room.id === 'front-porch'
  const sun = useMemo(() => {
    const l = new THREE.DirectionalLight('#ffe2c0', 1.6)
    l.position.set(mainB.minX - 14, mainB.minY - 18, 30)
    l.target.position.set((mainB.minX + mainB.maxX) / 2, (mainB.minY + mainB.maxY) / 2, 0)
    l.castShadow = true
    l.shadow.mapSize.set(2048, 2048)
    l.shadow.bias = -0.0008
    l.shadow.normalBias = 0.02
    const c = l.shadow.camera
    c.left = -26
    c.right = 26
    c.top = 26
    c.bottom = -26
    c.near = 1
    c.far = 80
    return l
  }, [])
  const orbit = useRef({
    yaw: -2.15, // from the street side, front-left: porch in view, like the reference
    elev: DEFAULT_ELEV,
    zoom: 1,
    lastInput: -Infinity,
    from: { x: 0, y: 0, z: 0, d: 30 },
    to: { x: 0, y: 0, z: 0, d: 30 },
    tw: new Tween(1),
    target: null as string | null,
  })
  const replay = useRef<{ t: number; snap: HouseSnapshot | null }>({ t: NaN, snap: null })
  const dimState = useRef(new Map<string, number>())
  const liftedShadow = useRef(false)
  const tmp = useMemo(() => new THREE.Vector3(), [])
  const raycaster = useMemo(() => new THREE.Raycaster(), [])

  useEffect(() => {
    for (const n of nodes) (lifts(n) ? mainGroup : sub).add(n.group)
    sub.add(mainGroup)
    sub.add(lot)
    sub.add(sun)
    sub.add(sun.target)
    const hemi = new THREE.HemisphereLight('#8aa6d6', '#4a3f33', 0.9)
    hemi.name = 'hemi'
    sub.add(hemi)
    sub.add(new THREE.AmbientLight('#ffffff', 0.3))
    gl.shadowMap.enabled = true
    gl.shadowMap.type = THREE.PCFSoftShadowMap
    return () => {
      for (const n of nodes) (lifts(n) ? mainGroup : sub).remove(n.group)
      sub.remove(mainGroup)
      sub.remove(lot)
      sub.remove(sun)
    }
  }, [nodes, lot, sun, sub, gl, mainGroup])

  // framing: whole house or one room
  const frameFor = (target: string | null) => {
    const node = target ? nodes.find((n) => n.room.id === target) : undefined
    if (node) {
      const span = Math.max(node.w, node.d)
      return { x: node.center.x, y: node.center.y, z: node.center.z - 1.2, d: Math.max(5.5, span * 1.15 + 2) }
    }
    // frame the house; the lower storey shows under it from the back and sides
    const span = Math.max(mainB.maxX - mainB.minX, mainB.maxY - mainB.minY)
    return { x: (mainB.minX + mainB.maxX) / 2 + 0.5, y: (mainB.minY + mainB.maxY) / 2 - 1.0, z: 0.4, d: span * 1.4 }
  }

  // pointer: drag orbits, wheel zooms, click picks a room, double-click resets
  useEffect(() => {
    const el = gl.domElement
    let down: { x: number; y: number; t: number } | null = null
    let dragged = false
    const inSlot = (e: MouseEvent) => {
      const s = useStore.getState()
      if (s.scene.type !== 'house.schematic') return false
      const r = homeSceneRect(s.viewport.w, s.viewport.h)
      return e.clientX >= r.x && e.clientX <= r.x + r.w && e.clientY >= r.y && e.clientY <= r.y + r.h
    }
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || !inSlot(e)) return
      down = { x: e.clientX, y: e.clientY, t: performance.now() }
      dragged = false
      el.setPointerCapture(e.pointerId)
    }
    const onMove = (e: PointerEvent) => {
      if (!down) return
      const dx = e.clientX - down.x
      const dy = e.clientY - down.y
      if (!dragged && Math.hypot(dx, dy) < 4) return
      dragged = true
      const o = orbit.current
      o.yaw -= (e.clientX - down.x) * 0.006
      o.elev = Math.max(0.15, Math.min(1.4, o.elev + (e.clientY - down.y) * 0.005))
      o.lastInput = performance.now()
      down = { x: e.clientX, y: e.clientY, t: down.t }
    }
    const onUp = (e: PointerEvent) => {
      if (down) el.releasePointerCapture(e.pointerId)
      if (down && !dragged) {
        // click: pick a room floor
        const s = useStore.getState()
        const r = homeSceneRect(s.viewport.w, s.viewport.h)
        const nx = ((e.clientX - r.x) / r.w) * 2 - 1
        const ny = -(((e.clientY - r.y) / r.h) * 2 - 1)
        raycaster.setFromCamera(new THREE.Vector2(nx, ny), cam)
        const hits = raycaster.intersectObjects(
          nodes.map((n) => n.floor),
          false,
        )
        const hit = hits[0]
        if (hit) {
          const id = String(hit.object.userData.room)
          s.focusScene(s.scene.target === id ? null : id)
        }
      }
      down = null
    }
    const onWheel = (e: WheelEvent) => {
      if (!inSlot(e)) return
      e.preventDefault()
      const o = orbit.current
      o.zoom = Math.max(0.4, Math.min(2.5, o.zoom * Math.exp(e.deltaY * 0.0015)))
      o.lastInput = performance.now()
    }
    const onDbl = (e: MouseEvent) => {
      if (!inSlot(e)) return
      const o = orbit.current
      o.zoom = 1
      o.elev = DEFAULT_ELEV
      o.lastInput = -Infinity
      useStore.getState().focusScene(null)
    }
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', onUp)
    el.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener('dblclick', onDbl)
    return () => {
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('dblclick', onDbl)
    }
  }, [gl, cam, nodes, raycaster])

  useFrame((state, dt) => {
    const s = useStore.getState()
    const alpha = alphaRef.current
    renderMainOnce(gl, scene, camera, state.clock.elapsedTime)
    if (alpha <= 0.002) {
      for (const n of nodes) setAnchor(n.anchor, 0, 0, -1)
      return
    }

    // camera
    const o = orbit.current
    if (s.scene.target !== o.target) {
      o.target = s.scene.target
      o.from = { ...o.to }
      o.to = frameFor(o.target)
      o.tw.value = 0
      // a focused room is seen from lower down, so wall faces, arches and art read; the overview from above
      const focused = o.target ? roomById[o.target] : undefined
      // basement rooms are seen from a little lower still, under the lifted storey
      o.elev = focused ? (focused.floor === 'lower' ? 0.5 : 0.55) : DEFAULT_ELEV
      // look across the room so the walls that define it are the far walls; the near ones cut away
      if (o.target) o.yaw = FOCUS_YAW[o.target] ?? DEFAULT_FOCUS_YAW
    } else if (o.tw.value === 1) {
      o.to = frameFor(o.target)
    }
    const p = easeLayout(o.tw.step(1, dt * 1000, D('layout')))
    const fx = lerp(o.from.x, o.to.x, p)
    const fy = lerp(o.from.y, o.to.y, p)
    const fz = lerp(o.from.z, o.to.z, p)
    const fd = lerp(o.from.d, o.to.d, p) * o.zoom
    if (!motion.reduced && performance.now() - o.lastInput > DRIFT_PAUSE_MS) o.yaw += dt * 0.03
    cam.position.set(fx + Math.cos(o.yaw) * fd * Math.cos(o.elev), fy + Math.sin(o.yaw) * fd * Math.cos(o.elev), fz + fd * Math.sin(o.elev))
    cam.lookAt(fx, fy, fz)

    // state: live or replay
    let roomState: Map<string, RoomLive> = new Map(s.home.rooms.map((r) => [r.id, r]))
    const t = s.scene.timeline
    if (!Number.isNaN(t)) {
      if (replay.current.t !== t) replay.current = { t, snap: homeAdapter.at(t) }
      roomState = new Map(replay.current.snap!.rooms.map((r) => [r.id, r]))
    }
    const hour = Number.isNaN(t) ? new Date(s.clock.now).getHours() + new Date(s.clock.now).getMinutes() / 60 : t
    const dark = hour < 7.5 || hour > 16.5
    // sun follows the hour: low and warm at dusk, off at night; hemisphere carries the night
    const dayness = dark ? 0.25 : 1
    sun.intensity = 1.6 * dayness
    sun.color.set(dark ? '#8fa4d0' : hour > 15 ? '#ffc98a' : '#ffe2c0')
    const hemi = sub.getObjectByName('hemi') as THREE.HemisphereLight | undefined
    if (hemi) hemi.intensity = dark ? 1.1 : 1.0

    const rate = (dt * 1000) / D('state')
    const scan = (state.clock.elapsedTime / loop.scan) % 1
    // cutaway: with a room focused, every wall that faces the camera drops to a stub so interiors read
    const focusNode = s.scene.target ? nodes.find((n) => n.room.id === s.scene.target) : undefined
    // a basement room in focus lifts the main storey clear of it
    const wantLift = focusNode?.room.floor === 'lower' ? LIFT : 0
    mainGroup.position.z += (wantLift - mainGroup.position.z) * Math.min(1, rate * 0.6)
    const lifted = mainGroup.position.z > 0.5
    if (lifted !== liftedShadow.current) {
      // the lifted storey must not shade the basement it reveals
      liftedShadow.current = lifted
      mainGroup.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = !lifted
      })
    }
    if (hemi) hemi.intensity += (mainGroup.position.z / LIFT) * 0.7
    const vx = focusNode ? cam.position.x - focusNode.center.x : 0
    const vy = focusNode ? cam.position.y - focusNode.center.y : 0
    const vl = Math.hypot(vx, vy) || 1
    for (const n of nodes) {
      for (const e of n.edges) {
        const facing = focusNode ? (e.nx * vx + e.ny * vy) / vl > 0.25 : false
        const want = facing ? CUT_SCALE : 1
        e.g.scale.z += (want - e.g.scale.z) * Math.min(1, rate)
      }
      for (const m of n.mounted) {
        const facing = focusNode ? (m.nx * vx + m.ny * vy) / vl > 0.25 : false
        m.mesh.visible = !facing
      }
    }
    for (const n of nodes) {
      const live = roomState.get(n.room.id)
      const lit = live?.lightsOn ?? false
      const selected = s.scene.target === n.room.id
      const wantDim = s.scene.target && !selected ? 1 : 0
      const prev = dimState.current.get(n.room.id) ?? 0
      const dim = prev + Math.sign(wantDim - prev) * Math.min(Math.abs(wantDim - prev), rate)
      dimState.current.set(n.room.id, dim)
      n.shade.visible = dim > 0.01
      n.shade.material.opacity = 0.32 * dim * alpha
      n.ring.material.opacity = (selected ? 0.9 : 0) * alpha
      if (n.light) {
        const wantI = lit ? (dark ? 4.5 : 1.6) : 0
        n.light.intensity += (wantI - n.light.intensity) * Math.min(1, rate)
      }
      for (const l of n.lamps) {
        const on = live ? (l.id in live.lights ? live.lights[l.id] : lit) : false
        const want = on ? (dark ? 2.2 : 1.2) : 0.05
        l.mat.emissiveIntensity += (want - l.mat.emissiveIntensity) * Math.min(1, rate)
      }
      // anchor for the DOM label, riding with the lifted storey
      tmp.copy(n.center)
      if (lifts(n)) tmp.z += mainGroup.position.z
      tmp.project(cam)
      const { w, h } = s.viewport
      const rect = homeSceneRect(w, h)
      const inside = tmp.z > -1 && tmp.z < 1 && Math.abs(tmp.x) < 1 && Math.abs(tmp.y) < 1
      // basement labels only once the main storey has lifted clear; main labels fade while it is up
      const liftFrac = Math.min(1, mainGroup.position.z / LIFT)
      const levelAlpha = n.room.floor === 'lower' ? liftFrac : lifts(n) ? 1 - 0.7 * liftFrac : 1
      setAnchor(n.anchor, rect.x + ((tmp.x + 1) / 2) * rect.w, rect.y + ((1 - tmp.y) / 2) * rect.h, inside && levelAlpha > 0.05 ? alpha * (1 - 0.7 * dim) * levelAlpha : -1)
    }
    void scan
    bumpAnchors()

    // the pass
    const { w, h } = s.viewport
    const rect = homeSceneRect(w, h)
    const dpr = gl.getPixelRatio()
    cam.aspect = rect.w / rect.h
    cam.updateProjectionMatrix()
    const prevTM = gl.toneMapping
    const prevExp = gl.toneMappingExposure
    gl.toneMapping = THREE.ACESFilmicToneMapping
    gl.toneMappingExposure = 1.25
    gl.autoClear = false
    gl.setScissorTest(true)
    gl.setScissor(rect.x * dpr, (h - rect.y - rect.h) * dpr, rect.w * dpr, rect.h * dpr)
    gl.setViewport(rect.x * dpr, (h - rect.y - rect.h) * dpr, rect.w * dpr, rect.h * dpr)
    gl.clearDepth()
    // fade: draw with a global alpha by scaling exposure, since the pass has no compositing alpha
    gl.toneMappingExposure = 1.25 * alpha
    gl.render(sub, cam)
    gl.setScissorTest(false)
    gl.setViewport(0, 0, size.width * dpr, size.height * dpr)
    gl.autoClear = true
    gl.toneMapping = prevTM
    gl.toneMappingExposure = prevExp
  }, 1)

  return null
}
