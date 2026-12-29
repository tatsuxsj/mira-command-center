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
  for (let i = 0; i * cell < w; i++) for (let j = 0; j * cell < d; j++) if ((i + j) % 2 === 0) out.push(B([(i + 0.5) * cell, (j + 0.5) * cell, 0.004], [cell * 0.96, cell * 0.96, 0.008], color, { rough: 0.3 }))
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
    ...plant(0.35, 1.5, 1.7),
    // west wall: the window with the first boucle armchair in front of it
    ...drapes('left', 4.4),
    ...armchair(0.8, 4.2, PALETTE.fabricCream, 'right', PALETTE.woodLight),
    // centre: the diamond rug, black two-tier table, the second armchair with the black throw
    B([2.0, 2.5, 0.01], [3.2, 2.9, 0.02], PALETTE.rug),
    B([1.95, 2.2, 0.4], [1.1, 0.55, 0.03], PALETTE.black),
    B([1.95, 2.2, 0.14], [1.0, 0.5, 0.03], PALETTE.black),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => B([1.95 + sx * 0.52, 2.2 + sy * 0.25, 0.2], [0.03, 0.03, 0.4], PALETTE.black))),
    ...armchair(2.7, 3.5, PALETTE.fabricCream, 'front', PALETTE.woodLight),
    B([2.55, 3.55, 0.56], [0.5, 0.4, 0.12], PALETTE.charcoal), // the throw
    // north partition: black console with baskets and vases under the white relief canvas
    B([0.95, d - 0.27, 0.8], [1.4, 0.4, 0.03], PALETTE.black),
    ...[-1, 1].flatMap((sx) => [B([0.95 + sx * 0.67, d - 0.12, 0.4], [0.03, 0.03, 0.8], PALETTE.black), B([0.95 + sx * 0.67, d - 0.43, 0.4], [0.03, 0.03, 0.8], PALETTE.black)]),
    B([0.65, d - 0.27, 0.18], [0.5, 0.34, 0.34], PALETTE.rattan),
    B([1.25, d - 0.27, 0.18], [0.5, 0.34, 0.34], PALETTE.rattan),
    C([0.55, d - 0.3, 0.95], 0.1, 0.26, PALETTE.white),
    C([1.35, d - 0.3, 0.92], 0.08, 0.2, PALETTE.white),
    ...art({ w, d }, 'rear', 0.95, 1.1, 1.3, 1.8, '#e8e3da', PALETTE.woodLight),
    // east wall: the walnut-framed organic mirror between the arch and the passage
    ...art({ w, d }, 'right', 5.2, 0.45, 0.8, 1.6, '#aeb6bd', PALETTE.walnut),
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
    ...drapes('left', 2.0, 1.0),
    ...plant(0.5, d - 0.5, 1.9, PALETTE.rattan),
  ],
  'main-kitchen': (w, d) => [
    // rear wall, west part: walnut base run with the black farmhouse sink under the window, corner
    // uppers, picket tile; the stair door is cut beside it
    B([0.75, d - 0.31, 0.45], [1.5, 0.62, 0.9], PALETTE.walnut),
    B([0.75, d - 0.32, 0.925], [1.54, 0.66, 0.05], PALETTE.quartz, { rough: 0.3 }),
    B([0.75, d - 0.09, 1.25], [1.5, 0.04, 0.6], PALETTE.picket, { rough: 0.3 }),
    B([0.9, d - 0.42, 0.86], [0.7, 0.85, 0.22], PALETTE.black, { rough: 0.4 }),
    C([0.9, d - 0.2, 1.12], 0.015, 0.35, PALETTE.black),
    B([0.9, d - 0.3, 1.28], [0.03, 0.2, 0.03], PALETTE.black),
    B([0.25, d - 0.19, 1.95], [0.42, 0.36, 0.9], PALETTE.walnut),
    ...[0.5, 1.2].map((x) => C([x, d - 0.25, 1.1], 0.03, 0.2, '#2a44a8')), // the blue bottles
    // rear wall, east part: the arched nook with the black range, brass knobs, hood, oak shelves
    B([2.75, d + 0.03, 0.45], [0.45, 0.6, 0.9], PALETTE.walnut),
    B([3.75, d + 0.03, 0.45], [0.45, 0.6, 0.9], PALETTE.walnut),
    B([2.75, d + 0.02, 0.925], [0.49, 0.64, 0.05], PALETTE.quartz, { rough: 0.3 }),
    B([3.75, d + 0.02, 0.925], [0.49, 0.64, 0.05], PALETTE.quartz, { rough: 0.3 }),
    B([3.25, d - 0.05, 0.46], [0.76, 0.72, 0.92], PALETTE.black, { metal: 0.3, rough: 0.4 }),
    ...[-0.25, -0.1, 0.1, 0.25].map((ox) => C([3.25 + ox, d - 0.42, 0.8], 0.02, 0.03, PALETTE.brass, { metal: 0.8, rough: 0.3 })),
    B([3.25, d - 0.42, 0.65], [0.6, 0.02, 0.02], PALETTE.brass, { metal: 0.8, rough: 0.3 }),
    B([3.25, d + 0.05, 1.85], [0.9, 0.46, 0.4], PALETTE.black),
    B([3.25, d + 0.12, 2.45], [0.3, 0.28, 0.8], PALETTE.black),
    B([2.72, d + 0.15, 1.5], [0.42, 0.22, 0.035], PALETTE.woodLight),
    B([3.78, d + 0.15, 1.5], [0.42, 0.22, 0.035], PALETTE.woodLight),
    ...sconce(2.32, d - 0.08, 2.0, PALETTE.black, 'rear'),
    ...sconce(4.17, d - 0.08, 2.0, PALETTE.black, 'rear'),
    // east wall: the fridge beside the hall arch, then the counter run with its uppers to the pier
    B([w - 0.4, 2.05, 0.93], [0.78, 0.9, 1.86], PALETTE.black, { metal: 0.5, rough: 0.35 }),
    B([w - 0.8, 1.93, 1.1], [0.03, 0.03, 0.9], PALETTE.steel, { metal: 0.7 }),
    B([w - 0.8, 2.17, 1.1], [0.03, 0.03, 0.9], PALETTE.steel, { metal: 0.7 }),
    B([w - 0.2, 2.05, 2.15], [0.4, 0.9, 0.5], PALETTE.walnut),
    B([w - 0.31, 0.9, 0.45], [0.62, 1.4, 0.9], PALETTE.walnut),
    B([w - 0.32, 0.9, 0.925], [0.66, 1.44, 0.05], PALETTE.quartz, { rough: 0.3 }),
    B([w - 0.09, 0.9, 1.25], [0.04, 1.4, 0.6], PALETTE.picket, { rough: 0.3 }),
    B([w - 0.19, 0.9, 1.95], [0.36, 1.4, 0.9], PALETTE.walnut),
    C([w - 0.5, 1.2, 1.05], 0.1, 0.22, '#c8b7a4'), // the pumpkin and vase
    // the green island with the butcher-block top, stools on the dining side, two black domes
    B([1.75, 2.2, 0.45], [2.4, 0.95, 0.9], PALETTE.islandGreen),
    B([1.75, 2.2, 0.925], [2.6, 1.15, 0.05], PALETTE.butcher),
    B([1.75, 2.2, 0.98], [0.5, 0.35, 0.06], PALETTE.rattan),
    C([1.9, 2.3, 1.08], 0.06, 0.16, '#c8b7a4'),
    ...stool(1.3, 1.45),
    ...stool(2.2, 1.45),
    ...domePendant(1.2, 2.2, 2.05),
    ...domePendant(2.3, 2.2, 2.05),
  ],
  'entrance-hallway': () => [
    // three stained beams with the black cage lanterns, the thermostat by the kitchen arch
    ...[2.2, 6.0, 10.0].flatMap((y) => [B([0.8, y, 2.55], [1.6, 0.18, 0.18], PALETTE.walnut), ...lantern(0.8, y, 2.05)]),
    B([0.06, 10.2, 1.5], [0.04, 0.12, 0.08], PALETTE.white, { wall: 'left' }),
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
    B([2.4, 0.1, 1.5], [1.0, 0.04, 1.1], '#e8e4dc', { wall: 'front' }), // porch window blind
    ...fan(w / 2, d / 2, 2.6),
  ],
  'shared-bathroom': (w, d) => [
    // north wall: linen cabinet, then the black vanity with white top, two mirrors and bar lights;
    // toilet south, the tub with its black surround across the east end behind a cream curtain
    B([0.4, d - 0.3, 1.0], [0.6, 0.5, 2.0], PALETTE.white),
    B([1.65, d - 0.3, 0.42], [1.5, 0.55, 0.85], PALETTE.black),
    B([1.65, d - 0.3, 0.87], [1.55, 0.6, 0.04], PALETTE.quartz, { rough: 0.3 }),
    ...[1.25, 2.05].flatMap((x) => [...art({ w, d }, 'rear', x, 0.55, 0.75, 1.55, '#9fa6ad', PALETTE.black), B([x, d - 0.12, 2.15], [0.5, 0.1, 0.05], PALETTE.steel, { metal: 0.7, rough: 0.3, wall: 'rear' })]),
    ...toilet(3.4, 0.45, 'rear'),
    B([w - 0.42, d / 2, 0.28], [0.72, d - 0.3, 0.55], PALETTE.white),
    B([w - 0.1, d / 2, 1.35], [0.06, d - 0.3, 1.6], '#23262b', { rough: 0.3 }),
    B([w - 0.82, d / 2, 1.2], [0.03, d - 0.4, 2.0], '#e3dccd', { opacity: 0.9 }),
  ],
  'half-bath': (w, d) => [
    // navy floral powder room: pedestal sink on the north wall with the brass mirror and sconce,
    // toilet along the east wall, brass towel ring
    C([1.6, d - 0.3, 0.4], 0.08, 0.78, PALETTE.white),
    B([1.6, d - 0.3, 0.82], [0.5, 0.42, 0.1], PALETTE.white),
    C([1.6, d - 0.12, 0.95], 0.012, 0.16, PALETTE.brass, { metal: 0.8, rough: 0.3 }),
    ...art({ w, d }, 'rear', 1.6, 0.42, 0.75, 1.55, '#9aa3ab', PALETTE.brass),
    ...sconce(1.6, d - 0.1, 2.05, PALETTE.brass, 'rear'),
    C([2.25, d - 0.1, 1.2], 0.08, 0.02, PALETTE.brass, { wall: 'rear' }),
    ...toilet(w - 0.3, 0.5, 'left'),
  ],
  laundry: (_w, d) => [
    // two dark front-loaders side by side under a white shelf, a small white cabinet beside them
    B([0.65, d - 0.4, 0.45], [0.68, 0.7, 0.9], '#2e3035'),
    B([1.4, d - 0.4, 0.45], [0.68, 0.7, 0.9], '#2e3035'),
    B([0.65, d - 0.74, 0.5], [0.42, 0.02, 0.42], '#111214', { metal: 0.3 }),
    B([1.4, d - 0.74, 0.5], [0.42, 0.02, 0.42], '#111214', { metal: 0.3 }),
    B([1.0, d - 0.2, 1.5], [1.6, 0.35, 0.03], PALETTE.white),
    B([2.1, d - 0.35, 0.5], [0.6, 0.6, 1.0], PALETTE.white),
  ],
  'master-bedroom': (w, d) => [
    // north wall: bench under the west window, the grey chevron bed with the canvas above, dark
    // round nightstands with black ribbed lamps, window east of the bed
    B([1.0, d - 0.35, 0.22], [1.3, 0.5, 0.44], PALETTE.fabricCream),
    B([0.7, d - 0.35, 0.52], [0.4, 0.35, 0.14], PALETTE.black),
    B([1.3, d - 0.35, 0.5], [0.5, 0.4, 0.1], '#c9a068'),
    ...drapes('rear', 1.0, 1.0, { w, d }),
    ...drapes('rear', 5.3, 1.0, { w, d }),
    ...drapes('right', 5.8, 1.0, { w, d }),
    ...drapes('right', 1.1, 1.0, { w, d }),
    ...bed(3.15, d - 1.1, 1.95, 2.1, 'rear', { head: PALETTE.headboardGrey, table: '#2d2a28', tableRound: true }),
    ...art({ w, d }, 'rear', 3.15, 1.6, 0.8, 2.05, '#cfc5b8', PALETTE.woodLight),
    B([3.15, d - 2.4, 0.01], [3.6, 3.0, 0.02], PALETTE.rugBlue),
    // east wall: three small frames and the black arc floor lamp toward the alcove
    ...[3.2, 3.7, 4.2].flatMap((y) => art({ w, d }, 'right', y, 0.3, 0.4, 1.7, '#e8e2d8', PALETTE.black)),
    C([w - 0.4, 2.9, 0.9], 0.02, 1.8, PALETTE.black),
    C([w - 0.65, 3.1, 1.75], 0.14, 0.06, PALETTE.black),
    // the alcove: two green velvet chairs around the round walnut table, the potted tree
    ...armchair(4.75, 1.4, PALETTE.fabricGreen, 'right', PALETTE.black),
    ...armchair(5.85, 1.4, PALETTE.fabricGreen, 'left', PALETTE.black),
    C([5.3, 1.4, 0.5], 0.26, 0.03, PALETTE.walnut),
    C([5.3, 1.4, 0.25], 0.03, 0.5, PALETTE.walnut),
    C([5.3, 1.45, 0.58], 0.05, 0.1, '#e9e3d8'),
    ...plant(5.9, 0.45, 1.7),
    // south wall: the dark dresser with the dark canvas above, between the door and the alcove
    B([2.6, 2.55, 0.42], [1.6, 0.5, 0.84], PALETTE.walnutDark),
    ...[-0.45, 0.1, 0.45].map((ox) => B([2.6 + ox, 2.3, 0.6], [0.3, 0.02, 0.02], PALETTE.brass)),
    B([2.6, 2.4, 0.95], [0.3, 0.2, 0.22], PALETTE.black),
    B([3.3, 2.38, 1.7], [0.9, 0.05, 1.1], '#2c2a2e', { wall: 'front' }),
    B([3.3, 2.36, 1.7], [0.98, 0.04, 1.18], PALETTE.black, { wall: 'front' }),
  ],
  'master-bathroom': (w, d) => [
    // black-and-white floor; the walnut double vanity on turned legs along the west wall with its
    // marble top, two arched mirrors and three sconces; the arched glass shower across the north end
    // beside the window; toilet by the door
    ...checker(w, d, 0.45, '#e6e6e4'),
    B([0.3, 1.3, 0.5], [0.55, 2.0, 0.6], PALETTE.walnut),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => C([0.3 + sx * 0.2, 1.3 + sy * 0.92, 0.1], 0.025, 0.2, PALETTE.walnut))),
    B([0.3, 1.3, 0.83], [0.6, 2.05, 0.04], PALETTE.marble, { rough: 0.25 }),
    ...[0.75, 1.85].flatMap((y) => [B([0.22, y, 0.86], [0.32, 0.45, 0.03], PALETTE.white), C([0.1, y, 0.95], 0.012, 0.18, PALETTE.black)]),
    ...art({ w, d }, 'left', 0.75, 0.55, 0.9, 1.6, '#aeb6bd', PALETTE.black),
    ...art({ w, d }, 'left', 1.85, 0.55, 0.9, 1.6, '#aeb6bd', PALETTE.black),
    ...sconce(0.1, 0.25, 1.9, PALETTE.black, 'left'),
    ...sconce(0.1, 1.3, 1.9, PALETTE.black, 'left'),
    ...sconce(0.1, 2.35, 1.9, PALETTE.black, 'left'),
    B([w / 2, d - 0.5, 1.1], [w - 0.2, 1.0, 2.2], PALETTE.glass, { rough: 0.1, metal: 0.1, opacity: 0.35 }),
    B([w / 2, d - 1.0, 1.1], [w - 0.2, 0.03, 2.2], PALETTE.black, { opacity: 0.6 }),
    B([w / 2, d - 1.0, 2.25], [w - 0.2, 0.06, 0.1], PALETTE.black),
    C([0.5, d - 0.3, 2.05], 0.08, 0.02, PALETTE.black),
    C([w - 0.5, d - 0.3, 2.05], 0.08, 0.02, PALETTE.black),
    ...toilet(w - 0.4, 0.45, 'rear'),
  ],
  'master-closet': (w, d) => [
    B([0.17, d / 2, 1.0], [0.3, d - 0.3, 2.0], PALETTE.white),
    B([w - 0.17, d / 2, 1.0], [0.3, d - 0.3, 2.0], PALETTE.white),
    B([0.45, d / 2, 1.8], [0.3, d - 0.4, 0.02], PALETTE.steel, { metal: 0.6 }),
    B([w - 0.45, d / 2, 1.8], [0.3, d - 0.4, 0.02], PALETTE.steel, { metal: 0.6 }),
  ],
  'linen-storage': () => [B([0.2, 1.7, 1.0], [0.34, 3.0, 2.0], PALETTE.white), B([1.2, 1.7, 1.0], [0.34, 3.0, 2.0], PALETTE.white)],
  'downstairs-stairwell': (w) => [
    // twelve stained treads on white risers from the kitchen door down to the basement slab,
    // the oak rail on the east wall, the cage lantern over the top landing
    ...Array.from({ length: 12 }, (_, i) => [
      B([w / 2, 0.14 + i * 0.28, -0.24 * (i + 1) + 0.025], [w - 0.2, 0.28, 0.05], '#7a5636'),
      B([w / 2, i * 0.28 + 0.005, -0.24 * (i + 1) - 0.1], [w - 0.2, 0.03, 0.24], PALETTE.white),
    ]).flat(),
    ...Array.from({ length: 6 }, (_, i) => B([w - 0.06, 0.4 + i * 0.56, 0.75 - 0.48 * i], [0.04, 0.58, 0.05], PALETTE.oak)),
    ...lantern(w / 2, 0.5, 2.1),
  ],
  'entertainment-room': (w, d) => [
    // east wall: tan leather sofa under the landscape canvas, black side tables; oak-framed cream
    // chairs facing it over the round oak table on the checkered rug
    B([w - 0.55, 3.0, 0.22], [0.9, 2.3, 0.44], PALETTE.fabricTan),
    B([w - 0.2, 3.0, 0.52], [0.2, 2.3, 0.42], PALETTE.fabricTan),
    B([w - 0.5, 2.4, 0.55], [0.14, 0.4, 0.4], PALETTE.linen),
    B([w - 0.5, 3.6, 0.55], [0.14, 0.4, 0.4], PALETTE.linen),
    ...art({ w, d }, 'right', 3.0, 1.6, 0.7, 1.55, '#d9d3c8', PALETTE.woodLight),
    B([w - 0.3, 1.55, 0.5], [0.4, 0.4, 0.02], PALETTE.black),
    B([w - 0.3, 4.45, 0.5], [0.4, 0.4, 0.02], PALETTE.black),
    ...tableLamp(w - 0.3, 1.55, 0.5),
    B([w - 1.7, 3.0, 0.01], [2.8, 3.2, 0.02], '#dedad0'),
    C([w - 1.6, 3.0, 0.42], 0.4, 0.04, PALETTE.oak),
    C([w - 1.6, 3.0, 0.2], 0.05, 0.4, PALETTE.oak),
    ...armchair(w - 2.6, 2.2, PALETTE.fabricCream, 'right', PALETTE.oak),
    ...armchair(w - 2.6, 3.8, PALETTE.fabricCream, 'right', PALETTE.oak),
    // north wall: wood blinds on the window beside the rear door, the round mirror, the black
    // console with the two rattan poufs under it
    B([4.6, d - 0.1, 1.5], [1.0, 0.04, 0.9], PALETTE.blinds, { wall: 'rear' }),
    C([1.2, d - 0.12, 1.6], 0.3, 0.03, PALETTE.walnut, { wall: 'rear' }),
    B([1.2, d - 0.25, 0.8], [0.9, 0.3, 0.03], PALETTE.black),
    ...[-1, 1].flatMap((sx) => [B([1.2 + sx * 0.42, d - 0.12, 0.4], [0.03, 0.03, 0.8], PALETTE.black), B([1.2 + sx * 0.42, d - 0.38, 0.4], [0.03, 0.03, 0.8], PALETTE.black)]),
    C([0.95, d - 0.3, 0.22], 0.24, 0.44, PALETTE.rattan),
    C([1.5, d - 0.3, 0.22], 0.24, 0.44, PALETTE.rattan),
    // south-west corner by the stair: oak desk, grey chair, the plant
    B([0.65, 0.6, 0.74], [1.2, 0.6, 0.04], PALETTE.oak),
    B([0.1, 0.6, 0.36], [0.05, 0.55, 0.72], PALETTE.oak),
    B([1.2, 0.6, 0.36], [0.05, 0.55, 0.72], PALETTE.oak),
    ...chair(0.65, 1.15, '#6a7079', 'rear', PALETTE.black),
    ...plant(0.5, 5.4, 1.5),
    ...fan(3.8, 3.0, 2.05),
  ],
  'downstairs-hallway': (w, d) => [B([w / 2, d / 2, 2.1], [w, 0.18, 0.18], PALETTE.walnut), ...lantern(w / 2, d / 2, 1.65)],
  'downstairs-kitchen': (w, d) => [
    // white raised-panel kitchenette: north run with the black sink and the washer under the counter,
    // hex mosaic, stainless fridge in the corner, range with its microwave on the east wall
    B([1.8, d - 0.31, 0.45], [3.0, 0.62, 0.9], PALETTE.white),
    B([1.8, d - 0.32, 0.925], [3.04, 0.66, 0.05], PALETTE.quartz, { rough: 0.3 }),
    B([1.8, d - 0.08, 1.25], [3.0, 0.04, 0.6], PALETTE.hexTile, { rough: 0.3 }),
    B([1.8, d - 0.19, 1.9], [3.0, 0.36, 0.8], PALETTE.white),
    B([1.2, d - 0.3, 0.9], [0.7, 0.5, 0.1], PALETTE.black),
    C([1.2, d - 0.15, 1.2], 0.014, 0.5, PALETTE.black),
    B([2.5, d - 0.33, 0.45], [0.68, 0.64, 0.86], PALETTE.white),
    B([2.5, d - 0.67, 0.5], [0.42, 0.02, 0.42], '#2a2c30'),
    B([w - 0.45, d - 0.5, 0.9], [0.85, 0.8, 1.8], PALETTE.steel, { metal: 0.7, rough: 0.3 }),
    B([w - 0.38, 1.7, 0.46], [0.76, 0.76, 0.92], PALETTE.steel, { metal: 0.7, rough: 0.3 }),
    B([w - 0.2, 1.7, 1.75], [0.4, 0.76, 0.4], PALETTE.steel, { metal: 0.7, rough: 0.3 }),
    B([w - 0.19, 1.7, 2.25], [0.36, 0.76, 0.6], PALETTE.white),
    B([w - 0.09, 1.7, 1.25], [0.04, 0.76, 0.6], PALETTE.hexTile, { rough: 0.3 }),
    ...domePendant(1.8, 2.0, 1.95),
  ],
  'downstairs-bedroom': (w, d) => [...bed(w / 2, d / 2 + 0.3, 1.5, 2.0, 'rear'), B([w / 2, d / 2 - 0.4, 0.01], [2.0, 1.4, 0.02], PALETTE.rug)],
  'downstairs-bathroom': (w, d) => [B([0.7, d - 0.3, 0.42], [1.2, 0.55, 0.85], PALETTE.white), B([0.7, d - 0.3, 0.86], [1.25, 0.6, 0.04], PALETTE.quartz), B([w - 0.5, d / 2, 0.28], [0.9, d - 0.3, 0.55], PALETTE.white), ...toilet(1.8, 0.4, 'rear')],
  'front-porch': (w) => [
    // three turned black posts with brackets along the front, the beam, black rails with white
    // balusters, the gap for the steps at the west end, the swing at the east end, "643" and the
    // lantern by the oak door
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
    B([w - 1.3, 1.1, 0.55], [1.5, 0.6, 0.1], '#e9e4da'),
    B([w - 1.3, 1.38, 0.78], [1.5, 0.1, 0.42], '#e9e4da'),
    C([w - 2.0, 1.1, 1.75], 0.015, 2.4, PALETTE.black),
    C([w - 0.6, 1.1, 1.75], 0.015, 2.4, PALETTE.black),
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
