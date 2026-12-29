/**
 * Furniture and finishes for 643 Gillette, as compositions of boxes and cylinders in room-local
 * metres (x across the room, y toward the rear, z up). Laid out room by room from the 11 Dec
 * photos: what stands where, in which material. Primitives keep the bundle small and the frame
 * cheap. Rooms not listed by id fall back to a preset by kind.
 */
import type { Room } from '@/adapters/home'

/** Which wall a piece hangs on, so it can hide with that wall when the wall is cut away. */
export type Facing = 'front' | 'rear' | 'left' | 'right'
export type Prim =
  | { kind: 'box'; at: [number, number, number]; size: [number, number, number]; color: string; rough?: number; metal?: number; emissive?: string; rz?: number; opacity?: number; wall?: Facing }
  | { kind: 'cyl'; at: [number, number, number]; r: number; h: number; color: string; rough?: number; metal?: number; emissive?: string; wall?: Facing; rt?: number }

/** The house's finishes, named after what they are in the photos. */
export const PALETTE = {
  wood: '#8a6a45',
  woodLight: '#b58b5e',
  oak: '#c79a62', // dining table, basement coffee table, stair rail
  walnut: '#6b4a33', // kitchen and master-bath cabinetry
  walnutDark: '#3b2f28', // master dresser
  butcher: '#c08a55', // island top
  deckWood: '#c49a6c',
  fabricGrey: '#4a4d55', // living sofa
  fabricCream: '#e3ddd2', // boucle armchairs, dining chairs
  fabricTan: '#b4784a', // basement leather sofa
  fabricGreen: '#4a5e46', // master velvet chairs
  blush: '#d9b9a8', // staged bedroom bedding
  headboardGrey: '#8a8d92',
  linen: '#ebe6dd',
  throwTaupe: '#c4a98c',
  white: '#eeece7',
  black: '#1b1d22',
  charcoal: '#3a3d44',
  doorGrey: '#3b3f44',
  steel: '#b7bcc0',
  brass: '#b08d57',
  quartz: '#e9e7e2', // white quartz with grey veining
  marble: '#dcdcd8',
  picket: '#f4f2ed', // glossy white picket tile
  hexTile: '#cdc6ba', // basement hex mosaic
  islandGreen: '#3e4e3f',
  plasterGrey: '#54565a',
  slate: '#2b2c2e',
  floorWood: '#6e4e35',
  floorWoodLight: '#a8835a',
  floorTile: '#c9c6bf',
  floorTileDark: '#2e3036',
  floorMarble: '#d6d8d9',
  floorConcrete: '#7a7e83',
  wellGrey: '#3a3a3c',
  gravel: '#a9a8a2',
  grass: '#3b5a33',
  grassLight: '#4a6a3c',
  plant: '#3f7a46',
  lampShade: '#f1d9a8',
  shadeWhite: '#f3eee4',
  rug: '#d9d3c8',
  rugBlue: '#5f6677',
  glass: '#dfe6ea',
  blinds: '#5a3d2a',
  rattan: '#c9a267',
  drape: '#e9e3d8',
}

type Box = Extract<Prim, { kind: 'box' }>
type Cyl = Extract<Prim, { kind: 'cyl' }>
const B = (at: [number, number, number], size: [number, number, number], color: string, extra: Partial<Box> = {}): Prim => ({ kind: 'box', at, size, color, ...extra })
const C = (at: [number, number, number], r: number, h: number, color: string, extra: Partial<Cyl> = {}): Prim => ({ kind: 'cyl', at, r, h, color, ...extra })
/** A lit shade: the emissive marker the scene drives from the room's light state. */
const lamp = (x: number, y: number, z: number, r = 0.14, h = 0.28, color = PALETTE.lampShade): Prim => C([x, y, z], r, h, color, { emissive: PALETTE.lampShade })
/** A table lamp: dark base and a white drum shade. */
const tableLamp = (x: number, y: number, z: number, base = PALETTE.black): Prim[] => [C([x, y, z + 0.16], 0.09, 0.32, base), lamp(x, y, z + 0.46, 0.16, 0.26, PALETTE.shadeWhite)]
const sconce = (x: number, y: number, z: number, color = PALETTE.black, wall?: Facing): Prim[] => [B([x, y, z - 0.08], [0.08, 0.08, 0.22], color, { wall }), { ...lamp(x, y, z + 0.12, 0.05, 0.16), wall }]
/** A potted plant: pot, stem, and a tapered crown with a second tuft so it reads as foliage, not a drum. */
const plant = (x: number, y: number, h = 1.3, pot = PALETTE.charcoal): Prim[] => [
  C([x, y, 0.18], 0.16, 0.36, pot),
  C([x, y, 0.36 + h * 0.25], 0.025, h * 0.5, '#4a3a2a'),
  C([x, y, 0.36 + h * 0.62], 0.34, h * 0.55, PALETTE.plant, { rt: 0.06 }),
  C([x + 0.12, y - 0.08, 0.36 + h * 0.4], 0.22, h * 0.3, '#4f8a52', { rt: 0.04 }),
]
/** Black ceiling fan: hub and five blades. */
const fan = (x: number, y: number, z: number): Prim[] => [
  C([x, y, z + 0.08], 0.08, 0.16, PALETTE.black),
  ...[0, 0.63, 1.26, 1.88, 2.51].map((a) => B([x + Math.cos(a) * 0.36, y + Math.sin(a) * 0.36, z], [0.72, 0.12, 0.015], PALETTE.black, { rz: a })),
]
/** Black cage lantern on a chain, as in the hall and over the stair. */
const lantern = (x: number, y: number, z: number): Prim[] => [
  C([x, y, z + 0.45], 0.01, 0.4, PALETTE.black),
  B([x, y, z + 0.22], [0.26, 0.26, 0.03], PALETTE.black),
  B([x, y, z - 0.18], [0.24, 0.24, 0.03], PALETTE.black),
  ...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => C([x + sx * 0.11, y + sy * 0.11, z], 0.008, 0.4, PALETTE.black))),
  lamp(x, y, z, 0.06, 0.18),
]
/** Black dome pendant with the wood canopy, over the island. */
const domePendant = (x: number, y: number, z: number): Prim[] => [
  C([x, y, 2.55], 0.008, 0.5, PALETTE.black),
  C([x, y, z + 0.13], 0.055, 0.1, PALETTE.woodLight),
  C([x, y, z], 0.2, 0.15, PALETTE.black),
  lamp(x, y, z - 0.08, 0.11, 0.03),
]
/** Wood-seat swivel stool on a black base. */
const stool = (x: number, y: number): Prim[] => [C([x, y, 0.015], 0.17, 0.03, PALETTE.black), C([x, y, 0.33], 0.02, 0.6, PALETTE.black), C([x, y, 0.67], 0.18, 0.06, PALETTE.woodLight)]
/** The linear cage chandelier over the dining table. */
const cageChandelier = (x: number, y: number, z: number): Prim[] => [
  C([x, y, z + 0.5], 0.01, 0.5, PALETTE.black),
  B([x, y, z + 0.24], [1.3, 0.42, 0.025], PALETTE.black),
  B([x, y, z - 0.22], [1.3, 0.42, 0.025], PALETTE.black),
  ...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => C([x + sx * 0.63, y + sy * 0.19, z], 0.008, 0.45, PALETTE.black))),
  ...[-0.45, -0.15, 0.15, 0.45].map((ox) => lamp(x + ox, y, z, 0.03, 0.12)),
]
/** Seat cube with its back on the far side from where it faces. */
const chair = (x: number, y: number, color = PALETTE.fabricCream, facing: Facing = 'front', legs?: string): Prim[] => {
  const o = facing === 'front' ? [0, 0.17] : facing === 'rear' ? [0, -0.17] : facing === 'left' ? [0.17, 0] : [-0.17, 0]
  const upright = facing === 'front' || facing === 'rear'
  const out = [B([x, y, 0.28], [0.42, 0.42, 0.36], color), B([x + o[0]!, y + o[1]!, 0.66], upright ? [0.42, 0.08, 0.5] : [0.08, 0.42, 0.5], color)]
  if (legs) out.push(...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => C([x + sx * 0.17, y + sy * 0.17, 0.05], 0.015, 0.1, legs))))
  return out
}
const armchair = (x: number, y: number, color = PALETTE.fabricCream, facing: Facing = 'front', legs?: string): Prim[] => {
  const o = facing === 'front' ? [0, 0.32] : facing === 'rear' ? [0, -0.32] : facing === 'left' ? [0.32, 0] : [-0.32, 0]
  const upright = facing === 'front' || facing === 'rear'
  const out = [B([x, y, 0.3], [0.8, 0.8, 0.4], color), B([x + o[0]!, y + o[1]!, 0.6], upright ? [0.8, 0.16, 0.45] : [0.16, 0.8, 0.45], color)]
  if (legs) out.push(...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => C([x + sx * 0.34, y + sy * 0.34, 0.05], 0.02, 0.1, legs))))
  return out
}
/** A framed piece on a wall: `wall` is which wall it hangs on, `along` its position along that wall. */
const art = (room: { w: number; d: number }, wall: Facing, along: number, width: number, height: number, z: number, color = '#d9d2c5', frame = PALETTE.charcoal): Prim[] => {
  const t = 0.05
  const x = { wall }
  if (wall === 'left') return [B([0.1, along, z], [t, width + 0.08, height + 0.08], frame, x), B([0.13, along, z], [t, width, height], color, x)]
  if (wall === 'right') return [B([room.w - 0.1, along, z], [t, width + 0.08, height + 0.08], frame, x), B([room.w - 0.13, along, z], [t, width, height], color, x)]
  if (wall === 'front') return [B([along, 0.1, z], [width + 0.08, t, height + 0.08], frame, x), B([along, 0.13, z], [width, t, height], color, x)]
  return [B([along, room.d - 0.1, z], [width + 0.08, t, height + 0.08], frame, x), B([along, room.d - 0.13, z], [width, t, height], color, x)]
}
/** Cream drapes either side of a window; `room` is needed for the rear and right walls. */
const drapes = (wall: Facing, along: number, width = 0.9, room?: { w: number; d: number }): Prim[] =>
  [-1, 1].map((s) => {
    const off = s * (width / 2 + 0.17)
    if (wall === 'front') return B([along + off, 0.14, 1.22], [0.26, 0.12, 2.44], PALETTE.drape, { wall })
    if (wall === 'rear') return B([along + off, (room?.d ?? 0) - 0.14, 1.22], [0.26, 0.12, 2.44], PALETTE.drape, { wall })
    if (wall === 'left') return B([0.14, along + off, 1.22], [0.12, 0.26, 2.44], PALETTE.drape, { wall })
    return B([(room?.w ?? 0) - 0.14, along + off, 1.22], [0.12, 0.26, 2.44], PALETTE.drape, { wall })
  })
/** Alternating floor cells laid over the slab, for patterned tile. */
const checker = (w: number, d: number, cell: number, color: string): Prim[] => {
  const out: Prim[] = []
  for (let i = 0; (i + 1) * cell <= w + 0.01; i++) for (let j = 0; (j + 1) * cell <= d + 0.01; j++) if ((i + j) % 2 === 0) out.push(B([(i + 0.5) * cell, (j + 0.5) * cell, 0.004], [cell * 0.96, cell * 0.96, 0.008], color, { rough: 0.3 }))
  return out
}
const toilet = (x: number, y: number, facing: Facing): Prim[] => {
  const o = facing === 'front' ? [0, 0.28] : facing === 'rear' ? [0, -0.28] : facing === 'left' ? [0.28, 0] : [-0.28, 0]
  return [B([x, y, 0.21], [0.4, 0.4, 0.42], PALETTE.white), B([x + o[0]!, y + o[1]!, 0.5], facing === 'front' || facing === 'rear' ? [0.4, 0.18, 0.4] : [0.18, 0.4, 0.4], PALETTE.white)]
}

function bed(cx: number, cy: number, w: number, d: number, headAt: Facing, opts: { linen?: string; throw_?: string; head?: string; table?: string; tableRound?: boolean; lampBase?: string } = {}): Prim[] {
  const linen = opts.linen ?? PALETTE.linen
  const throw_ = opts.throw_ ?? PALETTE.throwTaupe
  const head = opts.head ?? PALETTE.charcoal
  const table = opts.table ?? PALETTE.walnut
  const out: Prim[] = [B([cx, cy, 0.3], [w, d, 0.55], linen)]
  const side = (x: number, y: number) => [
    opts.tableRound ? C([x, y, 0.28], 0.24, 0.56, table) : B([x, y, 0.28], [0.45, 0.45, 0.56], table),
    ...tableLamp(x, y, 0.56, opts.lampBase ?? PALETTE.black),
  ]
  if (headAt === 'rear' || headAt === 'front') {
    const s = headAt === 'rear' ? 1 : -1
    const hy = cy + s * (d / 2 - 0.06)
    out.push(B([cx, hy, 0.65], [w, 0.12, 1.3], head))
    out.push(B([cx, cy - s * 0.3, 0.6], [w * 0.96, d * 0.45, 0.08], throw_))
    out.push(B([cx - w / 2 + 0.3, hy - s * 0.3, 0.62], [0.5, 0.35, 0.14], PALETTE.white)) // pillows
    out.push(B([cx + w / 2 - 0.3, hy - s * 0.3, 0.62], [0.5, 0.35, 0.14], PALETTE.white))
    out.push(...side(cx - w / 2 - 0.3, hy - s * 0.25), ...side(cx + w / 2 + 0.3, hy - s * 0.25))
  } else {
    const s = headAt === 'left' ? -1 : 1
    const hx = cx + s * (w / 2 - 0.06)
    out.push(B([hx, cy, 0.65], [0.12, d, 1.3], head))
    out.push(B([cx - s * 0.3, cy, 0.6], [w * 0.45, d * 0.96, 0.08], throw_))
    out.push(...side(hx - s * 0.25, cy - d / 2 - 0.3), ...side(hx - s * 0.25, cy + d / 2 + 0.3))
  }
  return out
}

/** Room-specific layouts for this house, wall by wall from docs/HOUSE-AUDIT.md. */
const SPECIFIC: Record<string, (w: number, d: number) => Prim[]> = {
  'living-room': (w, d) => [
    // south wall: the curved charcoal sofa under the window, walnut cubes with black lamps at its
    // ends, two small frames east of the window, the dracaena in the south-west corner
    B([1.95, 0.72, 0.22], [1.5, 0.9, 0.44], PALETTE.fabricGrey),
    B([1.95, 0.38, 0.52], [1.5, 0.25, 0.5], PALETTE.fabricGrey),
    B([0.95, 0.8, 0.22], [0.85, 0.9, 0.44], PALETTE.fabricGrey, { rz: 0.26 }),
    B([0.85, 0.48, 0.52], [0.85, 0.25, 0.5], PALETTE.fabricGrey, { rz: 0.26 }),
    B([2.95, 0.8, 0.22], [0.85, 0.9, 0.44], PALETTE.fabricGrey, { rz: -0.26 }),
    B([3.05, 0.48, 0.52], [0.85, 0.25, 0.5], PALETTE.fabricGrey, { rz: -0.26 }),
    B([1.5, 0.72, 0.56], [0.4, 0.14, 0.4], PALETTE.linen),
    B([2.4, 0.72, 0.56], [0.4, 0.14, 0.4], PALETTE.linen),
    B([0.45, 0.72, 0.25], [0.5, 0.5, 0.5], PALETTE.walnut),
    B([3.6, 0.72, 0.25], [0.5, 0.5, 0.5], PALETTE.walnut),
    ...tableLamp(0.45, 0.72, 0.5),
    ...tableLamp(3.6, 0.72, 0.5),
    ...drapes('front', 1.4),
    ...art({ w, d }, 'front', 3.1, 0.3, 0.4, 1.9, '#e8e2d8', PALETTE.black),
    ...art({ w, d }, 'front', 3.6, 0.3, 0.4, 1.9, '#e8e2d8', PALETTE.black),
    ...plant(w - 0.35, d - 0.35, 1.7),
    // west wall: two windows; the first boucle armchair in front of the north one
    ...drapes('left', 3.1),
    ...drapes('left', 4.6),
    ...armchair(0.8, 4.2, PALETTE.fabricCream, 'right', PALETTE.woodLight),
    // centre: the diamond rug, black two-tier table, the second armchair with the black throw
    B([2.0, 2.5, 0.01], [3.2, 2.9, 0.02], PALETTE.rug),
    B([1.95, 2.2, 0.4], [1.1, 0.55, 0.03], PALETTE.black),
    B([1.95, 2.2, 0.14], [1.0, 0.5, 0.03], PALETTE.black),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => B([1.95 + sx * 0.52, 2.2 + sy * 0.25, 0.2], [0.03, 0.03, 0.4], PALETTE.black))),
    ...armchair(2.7, 3.5, PALETTE.fabricCream, 'front', PALETTE.woodLight),
    B([2.55, 3.55, 0.56], [0.5, 0.4, 0.12], PALETTE.charcoal), // the throw
    // west wall, south of the window: black console with baskets and vases under the white relief
    // canvas; the room is open to the dining room past the chimney on both sides
    B([0.27, 1.7, 0.8], [0.4, 1.4, 0.03], PALETTE.black),
    ...[-1, 1].flatMap((sy) => [B([0.12, 1.7 + sy * 0.67, 0.4], [0.03, 0.03, 0.8], PALETTE.black), B([0.43, 1.7 + sy * 0.67, 0.4], [0.03, 0.03, 0.8], PALETTE.black)]),
    B([0.27, 1.4, 0.18], [0.34, 0.5, 0.34], PALETTE.rattan),
    B([0.27, 2.0, 0.18], [0.34, 0.5, 0.34], PALETTE.rattan),
    C([0.3, 1.3, 0.95], 0.1, 0.26, PALETTE.white),
    C([0.3, 2.1, 0.92], 0.08, 0.2, PALETTE.white),
    ...art({ w, d }, 'left', 1.7, 1.1, 1.3, 1.8, '#e8e3da', PALETTE.woodLight),
    // east wall: the walnut-framed organic mirror between the arch and the passage
    ...art({ w, d }, 'right', 4.6, 0.45, 0.8, 1.6, '#aeb6bd', PALETTE.walnut),
    ...fan(2.15, 2.7, 2.6),
  ],
  'dining-room': (w, d) => [
    // oak table for six on splayed legs under the black cage chandelier; window and olive tree west
    B([w / 2, d / 2, 0.74], [2.4, 1.0, 0.05], PALETTE.oak),
    B([w / 2 - 0.85, d / 2, 0.36], [0.08, 0.7, 0.72], PALETTE.oak),
    B([w / 2 + 0.85, d / 2, 0.36], [0.08, 0.7, 0.72], PALETTE.oak),
    B([w / 2, d / 2, 0.76], [1.4, 0.35, 0.01], '#efe9df'),
    C([w / 2 - 0.3, d / 2, 0.84], 0.1, 0.14, PALETTE.white),
    ...[-0.75, 0, 0.75].flatMap((ox) => [...chair(w / 2 + ox, d / 2 - 0.82, '#cfcac2', 'rear', PALETTE.oak), ...chair(w / 2 + ox, d / 2 + 0.82, '#cfcac2', 'front', PALETTE.oak)]),
    ...cageChandelier(w / 2, d / 2, 2.05),
    ...drapes('left', 1.8, 1.0),
    ...plant(0.5, d - 0.5, 1.9, PALETTE.rattan),
  ],
  'main-kitchen': (w, d) => [
    // Traced from the floor plan: the column is 4.6 m wide; the pantry takes the north-west corner,
    // the stair flight runs along the rear wall with the arched range nook recessed under it, and the
    // stair landing takes the north-east corner. d is the nook wall (the rear wall under the flight).
    // west wall: the tall walnut cabinet at the dining end, then the base run with quartz, picket
    // tile and uppers either side of the window, the black farmhouse sink under the window and the
    // dishwasher beside it; the run ends at the pantry's corner door
    B([0.3, 0.55, 1.1], [0.6, 0.9, 2.2], PALETTE.walnut),
    B([0.31, 2.2, 0.45], [0.62, 2.2, 0.9], PALETTE.walnut),
    B([0.32, 2.2, 0.925], [0.66, 2.24, 0.05], PALETTE.quartz, { rough: 0.3 }),
    B([0.09, 2.2, 1.25], [0.04, 2.2, 0.6], PALETTE.picket, { rough: 0.3 }),
    B([0.19, 1.5, 1.95], [0.36, 0.8, 0.9], PALETTE.walnut),
    B([0.19, 3.05, 1.95], [0.36, 0.5, 0.9], PALETTE.walnut),
    B([0.42, 2.25, 0.86], [0.85, 0.66, 0.22], PALETTE.black, { rough: 0.4 }),
    C([0.2, 2.25, 1.12], 0.015, 0.35, PALETTE.black),
    B([0.3, 2.25, 1.28], [0.2, 0.03, 0.03], PALETTE.black),
    B([0.33, 1.5, 0.44], [0.6, 0.6, 0.86], '#2e3035'), // dishwasher
    ...[1.1, 3.0].map((y) => C([0.35, y, 1.1], 0.03, 0.2, '#2a44a8')), // the blue bottles
    // rear wall under the stair: walnut counters either side of the black Forno range with brass
    // knobs and handle, picket tile, the black chimney hood, oak shelves, sconces on the wall faces
    B([1.75, d + 0.03, 0.45], [0.6, 0.6, 0.9], PALETTE.walnut),
    B([2.95, d + 0.03, 0.45], [0.6, 0.6, 0.9], PALETTE.walnut),
    B([1.75, d + 0.02, 0.925], [0.64, 0.64, 0.05], PALETTE.quartz, { rough: 0.3 }),
    B([2.95, d + 0.02, 0.925], [0.64, 0.64, 0.05], PALETTE.quartz, { rough: 0.3 }),
    B([2.35, d - 0.05, 0.46], [0.76, 0.72, 0.92], PALETTE.black, { metal: 0.3, rough: 0.4 }),
    ...[-0.25, -0.1, 0.1, 0.25].map((ox) => C([2.35 + ox, d - 0.42, 0.8], 0.02, 0.03, PALETTE.brass, { metal: 0.8, rough: 0.3 })),
    B([2.35, d - 0.42, 0.65], [0.6, 0.02, 0.02], PALETTE.brass, { metal: 0.8, rough: 0.3 }),
    B([2.35, d + 0.05, 1.85], [0.9, 0.46, 0.4], PALETTE.black),
    B([2.35, d + 0.1, 2.45], [0.3, 0.26, 0.8], PALETTE.black),
    B([1.75, d + 0.13, 1.5], [0.45, 0.2, 0.035], PALETTE.woodLight),
    B([2.95, d + 0.13, 1.5], [0.45, 0.2, 0.035], PALETTE.woodLight),
    ...sconce(1.45, d - 0.08, 2.0, PALETTE.black, 'rear'),
    ...sconce(3.25, d - 0.08, 2.0, PALETTE.black, 'rear'),
    // east wall, south to north: the counter run with its uppers, the black fridge under a walnut
    // upper right beside it, then the arch to the foyer
    B([w - 0.31, 0.9, 0.45], [0.62, 1.2, 0.9], PALETTE.walnut),
    B([w - 0.32, 0.9, 0.925], [0.66, 1.24, 0.05], PALETTE.quartz, { rough: 0.3 }),
    B([w - 0.09, 0.9, 1.25], [0.04, 1.2, 0.6], PALETTE.picket, { rough: 0.3 }),
    B([w - 0.19, 0.9, 1.95], [0.36, 1.2, 0.9], PALETTE.walnut),
    C([w - 0.5, 1.1, 1.05], 0.1, 0.22, '#c8b7a4'), // the pumpkin and vase
    B([w - 0.4, 1.9, 0.93], [0.78, 0.8, 1.86], PALETTE.black, { metal: 0.5, rough: 0.35 }),
    B([w - 0.8, 1.78, 1.1], [0.03, 0.03, 0.9], PALETTE.steel, { metal: 0.7 }),
    B([w - 0.8, 2.02, 1.1], [0.03, 0.03, 0.9], PALETTE.steel, { metal: 0.7 }),
    B([w - 0.2, 1.9, 2.15], [0.4, 0.8, 0.5], PALETTE.walnut),
    // the green island runs north-south down the middle with the butcher-block top, two stools on
    // its east side, two black domes above
    B([2.45, 1.8, 0.45], [1.1, 2.15, 0.9], PALETTE.islandGreen),
    B([2.45, 1.8, 0.925], [1.3, 2.35, 0.05], PALETTE.butcher),
    B([2.45, 1.8, 0.98], [0.35, 0.5, 0.06], PALETTE.rattan),
    C([2.55, 1.95, 1.08], 0.06, 0.16, '#c8b7a4'),
    ...stool(3.3, 1.35),
    ...stool(3.3, 2.25),
    ...domePendant(2.45, 1.25, 2.05),
    ...domePendant(2.45, 2.35, 2.05),
  ],
  'entrance-hallway': () => [
    // three stained beams with the black cage lanterns, the thermostat by the kitchen arch
    ...[2.0, 6.5, 11.0].flatMap((y) => [B([0.75, y, 2.55], [1.5, 0.18, 0.18], PALETTE.walnut), ...lantern(0.75, y, 2.05)]),
    B([0.06, 9.5, 1.5], [0.04, 0.12, 0.08], PALETTE.white, { wall: 'left' }),
  ],
  'office-sj': (w, d) => [
    // black desk under the east window with the mesh chair behind it; two boucle chairs face it
    B([w - 0.75, d / 2, 0.74], [0.7, 1.5, 0.04], PALETTE.black),
    B([w - 0.75, d / 2 - 0.65, 0.36], [0.6, 0.05, 0.72], PALETTE.black),
    B([w - 0.75, d / 2 + 0.65, 0.36], [0.6, 0.05, 0.72], PALETTE.black),
    C([w - 0.8, d / 2 + 0.45, 0.9], 0.12, 0.24, PALETTE.oak),
    C([w - 0.8, d / 2 - 0.45, 0.95], 0.1, 0.3, '#8a4a3a'),
    ...chair(w - 1.5, d / 2, PALETTE.black, 'right'),
    ...armchair(1.9, d / 2 - 0.6, PALETTE.fabricCream, 'right'),
    ...armchair(1.9, d / 2 + 0.6, PALETTE.fabricCream, 'right'),
    B([2.6, d / 2, 0.01], [2.6, 2.4, 0.02], PALETTE.rug),
    ...plant(w - 0.45, d - 0.45, 1.5),
    C([w - 0.12, d - 0.7, 1.9], 0.16, 0.03, PALETTE.black, { wall: 'right' }),
    B([2.3, 0.1, 1.5], [1.0, 0.04, 1.1], '#e8e4dc', { wall: 'front' }), // porch window blind
    B([0.8, d - 0.25, 1.0], [1.6, 0.5, 2.0], PALETTE.white), // the closet behind its bifold doors
    ...fan(w / 2, d / 2 - 0.3, 2.6),
  ],
  'office-james': (w, d) => [
    // staged as a bedroom: the black curved headboard on the north wall with two framed prints above,
    // round black side tables with rattan lamps, the fiddle-leaf fig and cream bench in the
    // north-east corner, the closet behind its bifold doors in the south-west corner
    ...bed(w / 2, d - 1.15, 1.6, 2.0, 'rear', { linen: '#d9c7bd', throw_: PALETTE.blush, head: PALETTE.black, table: PALETTE.black, tableRound: true, lampBase: PALETTE.rattan }),
    ...art({ w, d }, 'rear', w / 2 - 0.45, 0.5, 0.7, 1.75, '#e8e2d8', PALETTE.black),
    ...art({ w, d }, 'rear', w / 2 + 0.45, 0.5, 0.7, 1.75, '#e8e2d8', PALETTE.black),
    B([w / 2, d - 2.6, 0.01], [2.4, 1.6, 0.02], PALETTE.rug),
    ...plant(w - 0.45, d - 0.45, 1.6),
    B([w - 0.5, d - 1.3, 0.22], [0.5, 1.0, 0.44], PALETTE.fabricCream),
    B([0.8, 0.3, 1.0], [1.6, 0.6, 2.0], PALETTE.white),
    ...fan(w / 2, d / 2, 2.6),
  ],
  'shared-bathroom': (w, d) => [
    // From the plan: Office SJ enters through the passage at the bath's west end, Office James by the
    // vanity. Marble-look floor, the black vanity with white quartz top, two mirrors and bar lights on
    // the west wall, the tub with its black surround across the east wall behind a cream curtain,
    // the toilet in its own room off the passage
    B([0.3, 1.75, 0.42], [0.55, 1.1, 0.85], PALETTE.black),
    B([0.3, 1.75, 0.87], [0.6, 1.15, 0.04], PALETTE.quartz, { rough: 0.3 }),
    ...[1.45, 2.05].flatMap((y) => [...art({ w, d }, 'left', y, 0.45, 0.75, 1.55, '#9fa6ad', PALETTE.black), B([0.12, y, 2.15], [0.1, 0.4, 0.05], PALETTE.steel, { metal: 0.7, rough: 0.3, wall: 'left' })]),
    B([w - 0.4, 1.75, 0.28], [0.75, 1.45, 0.55], PALETTE.white),
    B([w - 0.1, 1.75, 1.35], [0.06, 1.45, 1.6], '#23262b', { rough: 0.3 }),
    B([w - 0.8, 1.75, 1.2], [0.03, 1.4, 2.0], '#e3dccd', { opacity: 0.9 }),
  ],
  'shared-wc': (w, d) => [...toilet(w - 0.45, d / 2, 'left')],
  'half-bath': (w, d) => [
    // navy floral powder room: pedestal sink on the north wall with the brass mirror and sconce,
    // toilet along the east wall, brass towel ring
    C([0.6, d - 0.3, 0.4], 0.08, 0.78, PALETTE.white),
    B([0.6, d - 0.3, 0.82], [0.5, 0.42, 0.1], PALETTE.white),
    C([0.6, d - 0.12, 0.95], 0.012, 0.16, PALETTE.brass, { metal: 0.8, rough: 0.3 }),
    ...art({ w, d }, 'rear', 0.6, 0.42, 0.75, 1.55, '#9aa3ab', PALETTE.brass),
    ...sconce(0.6, d - 0.1, 2.05, PALETTE.brass, 'rear'),
    C([1.15, d - 0.1, 1.2], 0.08, 0.02, PALETTE.brass, { wall: 'rear' }),
    ...toilet(w - 0.3, 0.5, 'left'),
  ],
  laundry: (w, d) => [
    // the dark stacked washer and dryer against the rear wall, a white shelf and cabinet beside them
    B([0.5, d - 0.4, 0.9], [0.68, 0.7, 1.8], '#2e3035'),
    B([0.5, d - 0.74, 0.5], [0.42, 0.02, 0.42], '#111214', { metal: 0.3 }),
    B([0.5, d - 0.74, 1.4], [0.42, 0.02, 0.42], '#111214', { metal: 0.3 }),
    B([w - 0.35, d - 0.3, 0.5], [0.55, 0.55, 1.0], PALETTE.white),
    B([w - 0.35, d - 0.2, 1.5], [0.55, 0.35, 0.03], PALETTE.white),
  ],
  'master-wc': (w, d) => [...toilet(w / 2, d - 0.45, 'rear')],
  'master-bedroom': (w, d) => [
    // From the plan: 6.55 × 3.6 across the rear. North wall: the bench under the west window, the
    // grey chevron bed with the canvas above, dark round nightstands with black ribbed lamps, the
    // tree by the east window. West wall: the bench corner window. East wall: three small frames
    // and the arc lamp over the green chairs. South wall: the foyer door, the dark dresser with the
    // dark canvas, then the bath door toward the east end.
    B([0.75, d - 0.35, 0.22], [1.3, 0.5, 0.44], PALETTE.fabricCream),
    B([0.45, d - 0.35, 0.52], [0.4, 0.35, 0.14], PALETTE.black),
    B([1.05, d - 0.35, 0.5], [0.5, 0.4, 0.1], '#c9a068'),
    ...drapes('rear', 0.75, 1.0, { w, d }),
    ...drapes('rear', 5.55, 1.0, { w, d }),
    ...drapes('left', 1.6, 1.0, { w, d }),
    ...drapes('right', 2.15, 1.0, { w, d }),
    ...bed(3.3, d - 1.1, 1.95, 2.1, 'rear', { head: PALETTE.headboardGrey, table: '#2d2a28', tableRound: true }),
    ...art({ w, d }, 'rear', 3.3, 1.6, 0.8, 2.05, '#cfc5b8', PALETTE.woodLight),
    B([3.3, d - 2.1, 0.01], [3.4, 2.2, 0.02], PALETTE.rugBlue),
    ...plant(w - 0.5, d - 0.5, 1.7),
    ...[0.9, 1.3, 1.7].flatMap((y) => art({ w, d }, 'right', y, 0.3, 0.4, 1.7, '#e8e2d8', PALETTE.black)),
    C([w - 0.4, 1.0, 0.9], 0.02, 1.8, PALETTE.black),
    C([w - 0.65, 1.2, 1.75], 0.14, 0.06, PALETTE.black),
    ...armchair(w - 0.6, 0.65, PALETTE.fabricGreen, 'rear', PALETTE.black),
    ...armchair(w - 0.6, 1.65, PALETTE.fabricGreen, 'left', PALETTE.black),
    C([w - 1.3, 1.15, 0.5], 0.26, 0.03, PALETTE.walnut),
    C([w - 1.3, 1.15, 0.25], 0.03, 0.5, PALETTE.walnut),
    C([w - 1.3, 1.2, 0.58], 0.05, 0.1, '#e9e3d8'),
    B([2.9, 0.28, 0.42], [1.6, 0.5, 0.84], PALETTE.walnutDark),
    B([2.9, 0.07, 1.55], [1.2, 0.04, 0.9], '#3a3a40'),
    ...fan(3.3, 1.8, 3.0),
  ],
  'master-bathroom': (w, d) => [
    // From the plan: entered end-on from the bedroom at the north end; the walk-in closet is through
    // the barn door on the west wall and the water closet is its own room beside the laundry.
    // Black-and-white floor; the walnut double vanity on turned legs along the east wall under the
    // window with its marble top, two arched mirrors and three sconces; the arched glass shower
    // across the south end
    ...checker(w, d, 0.45, '#e6e6e4'),
    B([w - 0.3, 2.25, 0.5], [0.55, 1.9, 0.6], PALETTE.walnut),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => C([w - 0.3 + sx * 0.2, 2.25 + sy * 0.87, 0.1], 0.025, 0.2, PALETTE.walnut))),
    B([w - 0.3, 2.25, 0.83], [0.6, 1.95, 0.04], PALETTE.marble, { rough: 0.25 }),
    ...[1.75, 2.75].flatMap((y) => [B([w - 0.22, y, 0.86], [0.32, 0.45, 0.03], PALETTE.white), C([w - 0.1, y, 0.95], 0.012, 0.18, PALETTE.black)]),
    ...art({ w, d }, 'right', 1.75, 0.5, 0.9, 1.6, '#aeb6bd', PALETTE.black),
    ...art({ w, d }, 'right', 2.75, 0.5, 0.9, 1.6, '#aeb6bd', PALETTE.black),
    ...sconce(w - 0.1, 1.25, 1.9, PALETTE.black, 'right'),
    ...sconce(w - 0.1, 2.25, 1.9, PALETTE.black, 'right'),
    ...sconce(w - 0.1, 3.25, 1.9, PALETTE.black, 'right'),
    B([1.7, 0.5, 1.1], [1.9, 1.0, 2.2], PALETTE.glass, { rough: 0.1, metal: 0.1, opacity: 0.35 }),
    B([1.7, 1.0, 1.1], [1.9, 0.03, 2.2], PALETTE.black, { opacity: 0.6 }),
    B([1.7, 1.0, 2.25], [1.9, 0.06, 0.1], PALETTE.black),
    C([1.1, 0.3, 2.05], 0.08, 0.02, PALETTE.black),
    C([2.3, 0.3, 2.05], 0.08, 0.02, PALETTE.black),
  ],
  'master-closet': (w, d) => [
    B([0.17, d / 2, 1.0], [0.3, d - 0.3, 2.0], PALETTE.white),
    B([w - 0.17, d / 2, 1.0], [0.3, d - 0.3, 2.0], PALETTE.white),
    B([0.45, d / 2, 1.8], [0.3, d - 0.4, 0.02], PALETTE.steel, { metal: 0.6 }),
    B([w - 0.45, d / 2, 1.8], [0.3, d - 0.4, 0.02], PALETTE.steel, { metal: 0.6 }),
  ],
  'linen-storage': () => [B([0.2, 1.7, 1.0], [0.34, 3.0, 2.0], PALETTE.white), B([1.2, 1.7, 1.0], [0.34, 3.0, 2.0], PALETTE.white)],
  pantry: (w, d) => [B([0.65, d - 0.15, 1.0], [1.2, 0.3, 2.0], PALETTE.white), B([0.15, 1.4, 1.0], [0.3, 1.6, 2.0], PALETTE.white), B([w - 0.15, 1.6, 1.0], [0.3, 1.2, 2.0], PALETTE.white)],
  'stair-landing': (w, d) => [...lantern(w / 2, d / 2, 2.1)],
  'downstairs-stairwell': (w, d) => [
    // eight stained treads on white risers descending west from the landing to the basement slab,
    // the oak rail on the north wall
    ...Array.from({ length: 8 }, (_, i) => [
      B([w - 0.13 - i * 0.26, d / 2, -0.36 * (i + 1) + 0.025], [0.26, d - 0.2, 0.05], '#7a5636'),
      B([w - i * 0.26 - 0.005, d / 2, -0.36 * (i + 1) - 0.16], [0.03, d - 0.2, 0.36], PALETTE.white),
    ]).flat(),
    ...Array.from({ length: 4 }, (_, i) => B([w - 0.4 - i * 0.52, d - 0.06, 0.6 - 0.72 * i], [0.54, 0.04, 0.05], PALETTE.oak)),
  ],
  'entertainment-room': (w, d) => [
    // From the plan: 6.4 × 4.5 under the kitchen and foyer, the stair arriving at its north-west
    // corner beside the yard door, the bedroom door on the east wall, the kitchenette door at the
    // east end of the rear wall. The tan leather sofa sits on the south wall under the landscape
    // canvas with black side tables; the oak-framed cream chairs face it across the round oak table
    // on the checkered rug; the oak desk, grey chair and plant are by the west window; the round
    // mirror and black console with the rattan poufs are on the west wall by the stair
    B([3.5, 0.55, 0.22], [2.3, 0.9, 0.44], PALETTE.fabricTan),
    B([3.5, 0.2, 0.52], [2.3, 0.2, 0.42], PALETTE.fabricTan),
    B([2.9, 0.5, 0.55], [0.4, 0.14, 0.4], PALETTE.linen),
    B([4.1, 0.5, 0.55], [0.4, 0.14, 0.4], PALETTE.linen),
    ...art({ w, d }, 'front', 3.5, 1.6, 0.7, 1.55, '#d9d3c8', PALETTE.woodLight),
    B([2.05, 0.3, 0.5], [0.4, 0.4, 0.02], PALETTE.black),
    B([4.95, 0.3, 0.5], [0.4, 0.4, 0.02], PALETTE.black),
    ...tableLamp(2.05, 0.3, 0.5),
    B([3.5, 1.9, 0.01], [3.2, 2.0, 0.02], '#dedad0'),
    C([3.5, 1.9, 0.42], 0.4, 0.04, PALETTE.oak),
    C([3.5, 1.9, 0.2], 0.05, 0.4, PALETTE.oak),
    ...armchair(2.6, 2.7, PALETTE.fabricCream, 'front', PALETTE.oak),
    ...armchair(4.4, 2.7, PALETTE.fabricCream, 'front', PALETTE.oak),
    B([0.65, 1.7, 0.74], [0.6, 1.2, 0.04], PALETTE.oak),
    B([0.65, 1.15, 0.36], [0.55, 0.05, 0.72], PALETTE.oak),
    B([0.65, 2.25, 0.36], [0.55, 0.05, 0.72], PALETTE.oak),
    ...chair(1.25, 1.7, '#6a7079', 'left', PALETTE.black),
    ...plant(0.5, 0.5, 1.5),
    C([0.12, 3.6, 1.6], 0.3, 0.03, PALETTE.walnut, { wall: 'left' }),
    B([0.25, 3.6, 0.8], [0.3, 0.9, 0.03], PALETTE.black),
    ...[-1, 1].flatMap((sy) => [B([0.12, 3.6 + sy * 0.42, 0.4], [0.03, 0.03, 0.8], PALETTE.black), B([0.38, 3.6 + sy * 0.42, 0.4], [0.03, 0.03, 0.8], PALETTE.black)]),
    C([0.3, 3.3, 0.22], 0.24, 0.44, PALETTE.rattan),
    C([0.3, 3.9, 0.22], 0.24, 0.44, PALETTE.rattan),
    B([0.1, 1.65, 1.5], [0.04, 1.0, 0.9], PALETTE.blinds, { wall: 'left' }),
    ...fan(3.5, 2.2, 2.05),
  ],
  'downstairs-kitchen': (w, d) => [
    // From the plan: 3.8 × 3.6 under the primary bedroom. White raised-panel run along the rear wall
    // with the stainless range and its microwave, the black sink and the washer under the counter,
    // hex mosaic; the stainless fridge and a short run on the east wall; the double glass doors to
    // the yard are on the west wall
    B([1.9, d - 0.31, 0.45], [3.6, 0.62, 0.9], PALETTE.white),
    B([1.9, d - 0.32, 0.925], [3.64, 0.66, 0.05], PALETTE.quartz, { rough: 0.3 }),
    B([1.9, d - 0.08, 1.25], [3.6, 0.04, 0.6], PALETTE.hexTile, { rough: 0.3 }),
    B([1.9, d - 0.19, 1.9], [3.6, 0.36, 0.8], PALETTE.white),
    B([0.75, d - 0.33, 0.46], [0.76, 0.72, 0.92], PALETTE.steel, { metal: 0.7, rough: 0.3 }),
    B([0.75, d - 0.2, 1.75], [0.76, 0.4, 0.4], PALETTE.steel, { metal: 0.7, rough: 0.3 }),
    B([2.1, d - 0.3, 0.9], [0.6, 0.5, 0.1], PALETTE.black),
    C([2.1, d - 0.15, 1.2], 0.014, 0.5, PALETTE.black),
    B([2.95, d - 0.33, 0.45], [0.66, 0.64, 0.86], PALETTE.white),
    B([2.95, d - 0.67, 0.5], [0.42, 0.02, 0.42], '#2a2c30'),
    B([w - 0.45, 1.3, 0.9], [0.85, 0.8, 1.8], PALETTE.steel, { metal: 0.7, rough: 0.3 }),
    B([w - 0.31, 2.5, 0.45], [0.62, 1.3, 0.9], PALETTE.white),
    B([w - 0.32, 2.5, 0.925], [0.66, 1.34, 0.05], PALETTE.quartz, { rough: 0.3 }),
    ...domePendant(1.9, 1.8, 1.95),
  ],
  'downstairs-bedroom': (w, d) => [
    // the bed on the east wall between the windows, the closet behind its bifold doors along the north wall
    ...bed(w - 1.3, d / 2 - 0.3, 1.5, 2.0, 'right'),
    B([w - 1.5, d / 2 - 0.3, 0.01], [2.0, 2.4, 0.02], PALETTE.rug),
    B([1.1, d - 0.3, 1.0], [1.75, 0.6, 2.0], PALETTE.white),
  ],
  'downstairs-bathroom': (w, d) => [
    // From the plan: the shower across the north end, the vanity and toilet along the east wall
    B([w / 2, d - 0.55, 1.1], [w - 0.2, 1.1, 2.2], PALETTE.glass, { rough: 0.1, metal: 0.1, opacity: 0.35 }),
    B([w / 2, d - 1.1, 1.1], [w - 0.2, 0.03, 2.2], PALETTE.black, { opacity: 0.6 }),
    B([w - 0.3, 2.3, 0.42], [0.55, 0.85, 0.85], PALETTE.white),
    B([w - 0.3, 2.3, 0.86], [0.6, 0.9, 0.04], PALETTE.quartz),
    ...toilet(w - 0.4, 1.35, 'left'),
  ],
  'front-porch': (w) => [
    // three turned black posts with brackets along the front, the beam, black rails with white
    // balusters, the gap for the steps at the west end, the swing at the east end facing the house,
    // "643" and the lantern by the oak door
    ...[0.15, 2.3, w - 0.15].flatMap((x) => [C([x, 0.15, 1.5], 0.1, 3.0, PALETTE.black), B([x, 0.15, 2.75], [0.5, 0.2, 0.08], PALETTE.black)]),
    B([w / 2, 0.12, 2.98], [w, 0.3, 0.16], PALETTE.black),
    ...([[1.3, 2.3], [2.3, w - 0.15]] as [number, number][]).flatMap(([a, b]) => [
      B([(a + b) / 2, 0.15, 0.88], [b - a, 0.08, 0.06], PALETTE.black),
      B([(a + b) / 2, 0.15, 0.1], [b - a, 0.08, 0.06], PALETTE.black),
      ...Array.from({ length: Math.floor((b - a) / 0.14) }, (_, i) => B([a + 0.07 + i * 0.14, 0.15, 0.49], [0.03, 0.03, 0.72], PALETTE.white)),
    ]),
    B([w - 0.15, 1.2, 0.88], [0.08, 2.1, 0.06], PALETTE.black),
    B([w - 0.15, 1.2, 0.1], [0.08, 2.1, 0.06], PALETTE.black),
    ...Array.from({ length: 14 }, (_, i) => B([w - 0.15, 0.3 + i * 0.14, 0.49], [0.03, 0.03, 0.72], PALETTE.white)),
    // the swing hangs by the front rail with its back to the street, facing the house
    B([w - 1.3, 0.75, 0.55], [1.5, 0.6, 0.1], '#e9e4da'),
    B([w - 1.3, 0.47, 0.78], [1.5, 0.1, 0.42], '#e9e4da'),
    C([w - 2.0, 0.75, 1.75], 0.015, 2.4, PALETTE.black),
    C([w - 0.6, 0.75, 1.75], 0.015, 2.4, PALETTE.black),
    B([0.85, 2.0, 0.005], [0.8, 0.5, 0.01], '#9b7a4b'), // door mat
    ...plant(0.3, 2.1, 0.5),
    ...sconce(0.35, 2.3, 2.1, PALETTE.black, 'rear'),
    B([1.55, 2.32, 2.3], [0.5, 0.02, 0.18], PALETTE.black, { wall: 'rear' }), // 643
  ],
}

function generic(room: Room, w: number, d: number): Prim[] {
  const n = room.name.toLowerCase()
  if (n.includes('bed')) return bed(w / 2, d / 2, 1.5, 2.0, 'rear')
  if (n.includes('bath')) return [B([0.4, 0.4, 0.42], [0.7, 0.55, 0.85], PALETTE.white), ...toilet(w - 0.4, d - 0.5, 'front')]
  return []
}

/** Furniture for a room given its footprint size (w across x, d across y). */
export function furnitureFor(room: Room, w: number, d: number): Prim[] {
  const f = SPECIFIC[room.id]
  return f ? f(w, d) : generic(room, w, d)
}

/** Floor material by room. */
export function floorColor(room: Room): string {
  const n = room.name.toLowerCase()
  if (room.id === 'front-porch') return PALETTE.deckWood
  if (room.id === 'driveway') return PALETTE.gravel
  if (room.floor === 'exterior') return PALETTE.grassLight
  if (room.id === 'master-bathroom') return PALETTE.floorTileDark
  if (room.id === 'shared-bathroom' || room.id === 'downstairs-bathroom') return PALETTE.floorMarble
  if (room.id === 'half-bath') return PALETTE.floorWoodLight
  if (room.id === 'downstairs-stairwell') return PALETTE.wellGrey
  if (n.includes('bath') || n.includes('laundry')) return PALETTE.floorTile
  return PALETTE.floorWood // engineered hardwood throughout, both levels
}

/** Cylinder axis is Y in three.js; our up is Z, so cylinders are rotated at build time. */
export const CYL_ROT: [number, number, number] = [Math.PI / 2, 0, 0]
