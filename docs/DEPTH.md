# Depth model

HELM is three planes stacked front to back. Each plane has one renderer, one job, and a
fixed `z-index` band. Nothing crosses planes.

```
 z 300  HUD    ─ top bar · answer strip · alert pill · ask bar · toasts      DOM, position: fixed
 z 200  DATA   ─ pods · tiles · panels · tethers · rail lanes · chat         DOM, Motion
 z 100  WORLD  ─ grid · radar · guide arcs · Mira · house · splat · charts   one R3F canvas
 z   0  VOID   ─ body background, --bg-0
```

## World (z 100)

One `<Canvas>` mounted once in the shell frame, never unmounted, `pointer-events: none`
by default. It owns everything that is spatial or alive:

- the 64 px grid, radar sweep, two rings and gold guide arcs of the landing
- Mira's core and three rings (the companion mark is a DOM copy, see below)
- the schematic house, the Gaussian splat, 3D charts, the vehicle view

The canvas holds a **scene store** (`type`, `props`, `target`, `timeline`). Switching
scene type cross-fades between scene components inside the same canvas on `dur.world.fade`.
Geometry that both scenes share, such as the house origin, stays put so the camera does not
jump. Lazy-loaded scene bundles (splat renderer, chart kit) mount into the live canvas via
`Suspense` with the previous scene still rendering underneath.

Hit testing is opt-in. A scene turns on `pointer-events: auto` for itself only while it
has clickable geometry (rooms, hotspots, Mira's core on landing). The DOM above it must
never be clicked through by accident, so the data plane keeps `pointer-events: auto` on
every element it draws and `none` on its container.

**Brightness is the depth cue.** The world plane renders at full value on the landing and
dims to 35 % while a widget is open, unless that widget owns the scene (Home, Energy
charts, Vehicle), in which case it stays at full value and the panel sits beside it. The
dim is a uniform in the post pass, not a DOM overlay, so it costs nothing.

### Canvas ↔ DOM anchoring

The data plane sometimes has to point at world geometry: hotspot labels on the splat, the
room side panel aligning with a focused room, the tether ending on a pod. The canvas
projects anchor points each frame into a `Float32Array` in the store (`anchors[id] = x, y,
depth`). DOM consumers read it in a `requestAnimationFrame`, not a React render, and write
`transform: translate3d()`. Anchors behind the camera or outside the viewport report
`depth < 0` and the consumer hides itself.

## Data (z 200)

Everything the user manipulates. DOM so it gets text rendering, accessibility and
Motion's layout animations for free.

| Element | Landing | Open |
|---|---|---|
| Pods | two arcs flanking Mira | two edge columns, lit lanes behind |
| Tiles | four, perspective-tilted ±10°, flanking Mira | gone |
| Panel | none | centre, flush with the lanes' inner edges (x 170 at 1280), under the answer strip, 40 px above the ask bar |
| Tether | none | gold curve from active pod to panel edge |
| Chat | none | inside the Mira widget panel |

Glass surfaces (pods, panels, tiles, columns) share one recipe: `--glass` fill, 1 px
`--line-glass` border, 14 px backdrop blur, corner brackets drawn as a pseudo-element.
A glass surface never casts a shadow downward. Depth comes from the plane behind
being blurred, not from drop shadows.

Panels never overlap columns. The panel's horizontal extent is computed from the column
width and the viewport, so at 1280 the panel is 940 px wide and at 1920 it is 1580 px wide.
Panels cap their content width at 1180 px and centre it.

## HUD (z 300)

Fixed chrome that never moves: 52 px top bar, 62 px answer strip under it, ask bar 24 px
from the bottom. The companion mark lives here under the bar at the left, 44 px, as its own
SVG. It is a different object from the world-plane Mira, which is why the collapse is a
hand-off: world Mira shrinks toward the mark's position and fades while the mark fades in
on the last 200 ms. On return the hand-off reverses.

The HUD has no blur and no transparency except the ask bar, so the ticker and clock stay
legible over any scene.

## Mira as the way home

Mira is the only element present in every state:

- landing: full world-plane Mira with greeting and waveform
- widget open: companion mark in HUD, speaking answers in the answer strip
- Mira widget open: companion mark in HUD plus chat in the data plane

Clicking the mark, or the active pod, returns to the landing. There is no other home
control.

## Layout grid

The 64 px grid is drawn by the world plane and positions in the data plane snap to it.
Viewport-relative anchors replace the board's fixed 1280 × 800 artboard:

| Anchor | Value |
|---|---|
| Mira centre | `(50vw, 44vh)` |
| Pod arcs | two shallow arcs bowing *toward* Mira, as on the board: outer pods at `x = 120px`, inner pods 50 px closer to centre, 120 px vertical pitch, arc centred on Mira's y. Mirrored on the right |
| Open columns | pod centres at `x = 90px` and `x = 100vw − 90px`, `y = 180 + i × 130` |
| Tiles | inner edge 24 px outside Mira's outer ring, two per side, 180 px vertical pitch |
| Minimum viewport | 1280 × 760. Below that the shell shows a resize notice |

Columns hold eight pods on a 800 px viewport. Past eight, the columns page: a ninth pod
appears as a stacked "+1" chip at the column foot and the column scrolls on wheel with
snap. Pagination is a column concern, not a widget concern.
