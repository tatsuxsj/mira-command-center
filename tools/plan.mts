/**
 * Top-down floor plan of the dollhouse, for review and markup.
 *
 * Draws exactly what scene/Dollhouse.tsx builds: rooms from data/rooms.json, every wall edge
 * with its openings from scene/walls.ts (open spans, arches, doors, barn doors, windows, the
 * range niche, exterior doors), the stair well, and the floor-standing furniture from
 * scene/furniture.ts. Each room shows its id and size; each wall shows its edge index so a
 * correction can name it ("living-room e2: no wall here").
 *
 *   npm run plan      → docs/plan/floor-plan.svg and floor-plan.png
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { houseBounds, roomBounds, rooms } from '../src/adapters/home/rooms'
import type { Room } from '../src/adapters/home/types'
import { floorColor, furnitureFor } from '../src/scene/furniture'
import { EXTERIOR_DOOR_WIDTH, EXTRA_OPENINGS, NICHES, STAIR, STAIR_RUN, exteriorDoorOn, isExteriorEdge, openingsOn, windowsOn } from '../src/scene/walls'
import type { Opening } from '../src/scene/walls'

const S = 64 // px per metre
const PAD = 70
const WALL_PX = 7
const INK = '#1b1d22'
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const f = (n: number) => (Math.round(n * 100) / 100).toString()

interface Panel {
  title: string
  rooms: Room[]
  bounds: { minX: number; maxX: number; minY: number; maxY: number }
}

function panel(title: string, floor: 'main' | 'lower'): Panel {
  // the stair well belongs to both storeys; the porch is the only exterior room worth drawing
  const set = rooms.filter((r) => r.floor === floor || r.id === STAIR || (floor === 'main' && r.id === 'front-porch'))
  const b = houseBounds('main')
  const porch = roomBounds(rooms.find((r) => r.id === 'front-porch')!)
  const lower = houseBounds('lower')
  const bounds = floor === 'main' ? { ...b, minY: Math.min(b.minY, porch.minY) } : { minX: b.minX, maxX: b.maxX, minY: Math.min(lower.minY, roomBounds(rooms.find((r) => r.id === STAIR)!).minY), maxY: b.maxY }
  return { title, rooms: set, bounds }
}

/** house metres → panel pixels; the street is at the bottom, so y is flipped */
function mapper(p: Panel, ox: number, oy: number) {
  return (x: number, y: number): [number, number] => [ox + (x - p.bounds.minX) * S, oy + (p.bounds.maxY - y) * S]
}

function drawPanel(p: Panel, ox: number, oy: number): string {
  const M = mapper(p, ox, oy)
  const W = (p.bounds.maxX - p.bounds.minX) * S
  const H = (p.bounds.maxY - p.bounds.minY) * S
  const out: string[] = []
  out.push(`<text x="${ox}" y="${oy - 28}" class="title">${esc(p.title)}</text>`)
  // metre grid and axis labels
  out.push(`<g class="grid">`)
  for (let x = Math.ceil(p.bounds.minX); x <= p.bounds.maxX; x++) {
    const [px] = M(x, 0)
    out.push(`<line x1="${px}" y1="${oy}" x2="${px}" y2="${oy + H}"/>`)
    out.push(`<text x="${px}" y="${oy + H + 16}" class="tick" text-anchor="middle">${x}</text>`)
  }
  for (let y = Math.ceil(p.bounds.minY); y <= p.bounds.maxY; y++) {
    const [, py] = M(0, y)
    out.push(`<line x1="${ox}" y1="${py}" x2="${ox + W}" y2="${py}"/>`)
    out.push(`<text x="${ox - 8}" y="${py + 4}" class="tick" text-anchor="end">${y}</text>`)
  }
  out.push(`</g>`)
  out.push(`<text x="${ox + W / 2}" y="${oy + H + 40}" class="axis" text-anchor="middle">STREET · front of house · x in metres from the left boundary as seen from the street</text>`)
  out.push(`<text transform="translate(${ox - 40} ${oy + H / 2}) rotate(-90)" class="axis" text-anchor="middle">y in metres from the front wall → back yard</text>`)

  const floors: string[] = []
  const furn: string[] = []
  const walls: string[] = []
  const labels: string[] = []

  for (const room of p.rooms) {
    const b = roomBounds(room)
    const w = b.maxX - b.minX
    const d = b.maxY - b.minY
    const pts = room.footprint.map(([x, y]) => M(room.origin[0] + x, room.origin[1] + y).join(',')).join(' ')
    const isWell = room.id === STAIR
    floors.push(`<polygon points="${pts}" fill="${isWell ? '#d8d8d6' : floorColor(room)}" fill-opacity="${room.floor === 'exterior' ? 0.35 : 0.22}" stroke="none"/>`)

    // furniture: everything that stands on the floor; pendants, fans and wall-hung pieces are left out
    if (!isWell) {
      const prims = furnitureFor(room, w, d)
        .map((q) => ({ q, bottom: q.at[2] - (q.kind === 'box' ? q.size[2] : q.h) / 2 }))
        .filter(({ q, bottom }) => bottom < 1.2 && !q.wall)
        .sort((a, b) => a.bottom - b.bottom)
      for (const { q } of prims) {
        const [cx, cy] = M(room.origin[0] + q.at[0], room.origin[1] + q.at[1])
        if (q.kind === 'box') {
          const pw = q.size[0] * S
          const pd = q.size[1] * S
          const rot = q.rz ? ` transform="rotate(${-(q.rz * 180) / Math.PI} ${cx} ${cy})"` : ''
          furn.push(`<rect x="${cx - pw / 2}" y="${cy - pd / 2}" width="${pw}" height="${pd}" fill="${q.color}" fill-opacity="0.55" stroke="${INK}" stroke-opacity="0.35" stroke-width="0.6"${rot}/>`)
        } else {
          furn.push(`<circle cx="${cx}" cy="${cy}" r="${q.r * S}" fill="${q.color}" fill-opacity="0.55" stroke="${INK}" stroke-opacity="0.35" stroke-width="0.6"/>`)
        }
      }
    }

    // walls edge by edge, exactly as buildRoom does
    const n = room.footprint.length
    if (room.floor !== 'exterior') {
      for (let i = 0; i < n; i++) {
        const [ax, ay] = room.footprint[i]!
        const [bx, by] = room.footprint[(i + 1) % n]!
        const len = Math.hypot(bx - ax, by - ay)
        const dx = (bx - ax) / len
        const dy = (by - ay) / len
        // interior is to the left of the direction of travel (footprints wind counter-clockwise)
        const nx = -dy
        const ny = dx
        const P = (u: number, v: number) => M(room.origin[0] + ax + u * dx + v * nx, room.origin[1] + ay + u * dy + v * ny)
        const exterior = isExteriorEdge(room, ax, ay, bx, by)
        const horizontal = Math.abs(ay - by) < 1e-6
        const openings: Opening[] = [...openingsOn(room, ax, ay, bx, by, i), ...windowsOn(room, ax, ay, bx, by)]
        const outer = exteriorDoorOn(room, ax, ay, bx, by)
        if (outer !== null) {
          const u = horizontal ? Math.abs(outer.at - ax) : Math.abs(outer.at - ay)
          const half = (EXTERIOR_DOOR_WIDTH[outer.id] ?? 1.0) / 2
          openings.push({ lo: u - half, hi: u + half, kind: 'door', owner: true, leaf: outer.id === 'front-door' ? 'front' : 'ext' })
        }
        const niche = NICHES[room.id]
        if (niche && niche.edge === i) openings.push({ lo: niche.at - niche.width / 2, hi: niche.at + niche.width / 2, kind: 'arch', leaf: 'niche' })
        for (const x of EXTRA_OPENINGS[room.id] ?? []) if (x.edge === i) openings.push({ lo: x.at - x.width / 2, hi: x.at + x.width / 2, kind: 'door', owner: true })
        openings.sort((p, q) => p.lo - q.lo)

        const seg = (u0: number, u1: number, cls: string) => {
          const [x0, y0] = P(u0, 0)
          const [x1, y1] = P(u1, 0)
          walls.push(`<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" class="${cls}"/>`)
        }
        let cursor = 0
        for (const o of openings) {
          const lo = Math.max(0, o.lo)
          const hi = Math.min(len, o.hi)
          if (hi - lo < 0.2) continue
          if (lo - cursor > 0.05) seg(cursor, lo, exterior ? 'wall ext' : 'wall')
          if (o.kind === 'open') {
            seg(lo, hi, 'open')
          } else if (o.kind === 'window') {
            seg(lo, hi, 'window')
            const [x0, y0] = P(lo, 0.08)
            const [x1, y1] = P(hi, 0.08)
            const [x2, y2] = P(lo, -0.08)
            const [x3, y3] = P(hi, -0.08)
            walls.push(`<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" class="windowline"/><line x1="${x2}" y1="${y2}" x2="${x3}" y2="${y3}" class="windowline"/>`)
          } else if (o.kind === 'arch') {
            if (o.leaf === 'niche') {
              // the recess behind the arch, drawn outward
              const q = [P(lo, 0), P(lo, -niche!.depth), P(hi, -niche!.depth), P(hi, 0)].map((c) => c.join(',')).join(' ')
              walls.push(`<polyline points="${q}" class="wall niche"/>`)
              const [tx, ty] = P((lo + hi) / 2, -niche!.depth - 0.18)
              labels.push(`<text x="${tx}" y="${ty}" class="note" text-anchor="middle">range nook</text>`)
            } else {
              seg(lo, hi, 'arch')
              const [tx, ty] = P((lo + hi) / 2, 0.3)
              labels.push(`<text x="${tx}" y="${ty}" class="note" text-anchor="middle">arch</text>`)
            }
          } else if (o.kind === 'door') {
            seg(lo, hi, 'gap')
            const barn = o.barn || false
            if (barn && o.owner) {
              const bw = hi - lo + 0.1
              const q = [P(lo - 0.05, 0.1), P(lo - 0.05 + bw, 0.1), P(lo - 0.05 + bw, 0.2), P(lo - 0.05, 0.2)].map((c) => c.join(',')).join(' ')
              walls.push(`<polygon points="${q}" class="leaf"/>`)
              const [tx, ty] = P((lo + hi) / 2, 0.42)
              labels.push(`<text x="${tx}" y="${ty}" class="note" text-anchor="middle">barn</text>`)
            } else if (o.owner) {
              // hinged leaf at the opening's start, swung 70° into the room, with its swing arc
              const lw = hi - lo - 0.06
              const a = (70 * Math.PI) / 180
              const [hx, hy] = P(lo + 0.03, 0)
              const [ex, ey] = P(lo + 0.03 + lw * Math.cos(a), lw * Math.sin(a))
              const [sx, sy] = P(lo + 0.03 + lw, 0)
              const color = o.leaf === 'front' ? '#a8784a' : INK
              walls.push(`<line x1="${hx}" y1="${hy}" x2="${sx}" y2="${sy}" stroke="${color}" stroke-width="3"/>`)
              walls.push(`<path d="M ${sx} ${sy} A ${lw * S} ${lw * S} 0 0 1 ${ex} ${ey}" class="swing"/>`)
            }
          }
          cursor = Math.max(cursor, hi)
        }
        if (len - cursor > 0.05) seg(cursor, len, exterior ? 'wall ext' : 'wall')
        // edge index, just inside the wall at its midpoint
        const [ex, ey] = P(len / 2, 0.26)
        labels.push(`<text x="${ex}" y="${ey + 3}" class="edge" text-anchor="middle">e${i}</text>`)
      }
    } else {
      // the porch: a deck outline, no walls
      floors.push(`<polygon points="${pts}" fill="none" stroke="${INK}" stroke-width="1" stroke-dasharray="4 3"/>`)
    }

    // the stair well: treads descending along its long axis (west, from the landing at its east end)
    if (isWell) {
      const run = Math.min(STAIR_RUN, b.maxX - b.minX)
      const treads = Math.round(run / 0.26)
      for (let t = 0; t <= treads; t++) {
        const x = b.maxX - (run * t) / treads
        const [x0, y0] = M(x, b.minY)
        const [x1, y1] = M(x, b.maxY)
        walls.push(`<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" stroke="${INK}" stroke-width="0.8" stroke-opacity="0.5"/>`)
      }
      const [ax, ay] = M(b.maxX - 0.2, (b.minY + b.maxY) / 2)
      const [bx2, by2] = M(b.maxX - run + 0.1, (b.minY + b.maxY) / 2)
      walls.push(`<line x1="${ax}" y1="${ay}" x2="${bx2}" y2="${by2}" stroke="${INK}" stroke-width="1.2" marker-end="url(#arrow)"/>`)
      labels.push(`<text x="${ax}" y="${ay + 14}" class="note" text-anchor="middle">${p.title.startsWith('Main') ? 'DN' : 'UP'}</text>`)
    }

    // the living room's freestanding double-sided chimney (scene/Dollhouse.tsx buildRoom, CHIMNEY_X)
    if (room.id === 'living-room') {
      const fy = room.origin[1] + d
      const [cx, cy] = M(room.origin[0] + 2.25, fy)
      walls.push(`<rect x="${cx - 0.75 * S}" y="${cy - 0.425 * S}" width="${1.5 * S}" height="${0.85 * S}" fill="#54565a" stroke="${INK}" stroke-width="1"/>`)
      labels.push(`<text x="${cx}" y="${cy + 4}" class="note light" text-anchor="middle">fireplace</text>`)
    }

    // room label: name, id, size
    const [lx, ly] = M((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2)
    const tiny = w * d < 3.5
    if (tiny) {
      labels.push(`<text x="${lx}" y="${ly + 3}" class="room small" text-anchor="middle">${esc(room.name)}</text>`)
    } else {
      labels.push(`<text x="${lx}" y="${ly - 6}" class="room" text-anchor="middle">${esc(room.name)}</text>`)
      labels.push(`<text x="${lx}" y="${ly + 10}" class="id" text-anchor="middle">${room.id} · ${f(w)} × ${f(d)} m</text>`)
    }
  }

  out.push(...floors, ...furn, ...walls, ...labels)
  return out.join('\n')
}

const main = panel('Main floor · z = 0', 'main')
const lower = panel('Lower level · z = −2.9 m (under the rear half)', 'lower')
const mainW = (main.bounds.maxX - main.bounds.minX) * S
const lowerW = (lower.bounds.maxX - lower.bounds.minX) * S
const mainH = (main.bounds.maxY - main.bounds.minY) * S
const lowerH = (lower.bounds.maxY - lower.bounds.minY) * S
const gap = 150
const width = PAD + mainW + gap + lowerW + PAD
const height = PAD + 40 + Math.max(mainH, lowerH) + 170
const lowerOy = PAD + 40 + (mainH - lowerH) // both panels share the same y scale: the rear wall lines up

const legendY = PAD + 40 + mainH + 70
const legend = `
<g transform="translate(${PAD} ${legendY})" class="legend">
  <line x1="0" y1="0" x2="40" y2="0" class="wall ext"/><text x="48" y="4">exterior wall</text>
  <line x1="170" y1="0" x2="210" y2="0" class="wall"/><text x="218" y="4">interior wall</text>
  <line x1="340" y1="0" x2="380" y2="0" class="open"/><text x="388" y="4">open span (no wall)</text>
  <line x1="560" y1="0" x2="600" y2="0" class="arch"/><text x="608" y="4">arch</text>
  <line x1="680" y1="0" x2="720" y2="0" class="window"/><line x1="680" y1="-5" x2="720" y2="-5" class="windowline"/><line x1="680" y1="5" x2="720" y2="5" class="windowline"/><text x="728" y="4">window</text>
  <line x1="820" y1="0" x2="850" y2="0" class="gap"/><line x1="820" y1="0" x2="850" y2="0" stroke="${INK}" stroke-width="3"/><path d="M 850 0 A 30 30 0 0 0 832 -28" class="swing"/><text x="860" y="4">door, closed, with its swing shown faintly</text>
  <text x="0" y="34" class="edge">e0 e1 e2 …</text><text x="70" y="34">wall index within the room: footprint corner 0→1 is e0, counter-clockwise</text>
  <rect x="0" y="48" width="40" height="14" fill="#8a6a45" fill-opacity="0.55" stroke="${INK}" stroke-opacity="0.35"/><text x="48" y="60">furniture footprint (floor-standing pieces only; fans, pendants and wall art left out)</text>
  <text x="0" y="90" class="note">Generated by tools/plan.mts from data/rooms.json + src/scene/walls.ts + src/scene/furniture.ts. Mark it up: cross out walls that do not exist, draw missing ones, arrow which way a piece faces, name rooms by id and walls by e-number.</text>
</g>`

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Inter, Helvetica, Arial, sans-serif">
<defs>
  <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="${INK}"/></marker>
  <style>
    .title { font-size: 20px; font-weight: 600; fill: ${INK}; }
    .grid line { stroke: #9aa0a6; stroke-opacity: 0.28; stroke-width: 0.8; }
    .tick { font-size: 10px; fill: #5f6368; }
    .axis { font-size: 11px; fill: #5f6368; letter-spacing: 0.04em; }
    .wall { stroke: ${INK}; stroke-width: ${WALL_PX}px; stroke-linecap: butt; fill: none; }
    .wall.ext { stroke-width: ${WALL_PX + 3}px; }
    .wall.niche { stroke-width: 4px; }
    .open { stroke: #2f7d4f; stroke-width: 2px; stroke-dasharray: 2 6; }
    .arch { stroke: #b36b00; stroke-width: 2px; stroke-dasharray: 6 4; }
    .gap { stroke: #ffffff; stroke-width: ${WALL_PX + 4}px; }
    .window { stroke: #ffffff; stroke-width: ${WALL_PX + 4}px; }
    .windowline { stroke: #1f6fb2; stroke-width: 1.4px; }
    .swing { stroke: ${INK}; stroke-width: 0.9px; stroke-dasharray: 3 3; fill: none; }
    .leaf { fill: #3b3f44; stroke: none; }
    .room { font-size: 13px; font-weight: 600; fill: ${INK}; }
    .room.small { font-size: 10px; }
    .id { font-size: 10px; fill: #3c4043; font-family: "JetBrains Mono", Menlo, monospace; }
    .edge { font-size: 9px; fill: #8a1c7c; font-family: "JetBrains Mono", Menlo, monospace; }
    .note { font-size: 10px; fill: #5f6368; font-style: italic; }
    .note.light { fill: #ffffff; font-style: normal; font-weight: 600; }
    .legend text { font-size: 12px; fill: ${INK}; }
  </style>
</defs>
<rect width="100%" height="100%" fill="#ffffff"/>
<text x="${PAD}" y="34" class="title">643 Gillette Ave SW · dollhouse plan as currently modelled</text>
<text x="${PAD}" y="54" class="note">Street at the bottom of each panel. Both panels are at the same scale and the same y; the lower level sits directly under the rear half of the main floor.</text>
${drawPanel(main, PAD, PAD + 40)}
${drawPanel(lower, PAD + mainW + gap, lowerOy)}
${legend}
</svg>`

mkdirSync('docs/plan', { recursive: true })
writeFileSync('docs/plan/floor-plan.svg', svg)
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: Math.ceil(width), height: Math.ceil(height) }, deviceScaleFactor: 2 })
await page.setContent(svg.replace('<svg ', '<svg style="display:block" '))
await page.screenshot({ path: 'docs/plan/floor-plan.png', fullPage: true })
await browser.close()
console.log(`docs/plan/floor-plan.svg and .png, ${Math.ceil(width)}×${Math.ceil(height)} at ${S} px/m`)
