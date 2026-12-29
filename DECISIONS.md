# Decisions

Numbered, append-only. A reversed decision gets a new entry that points back.

## D-001 · Repo lives at `~/workspace/helm`, photos stay in Downloads
2026-12-28. Greenfield product in its own repo beside James's other projects. Source photos
are never moved or edited; keepers are copied into `capture/` which is gitignored (2.7 GB).
The manifest in `capture/manifest.json` is the record of what was kept and why.

## D-002 · Match the Round 3 Fusion board, depart only where the product needs it
2026-12-28. The board's timings, composition and behaviour are the spec. Departures,
each listed below, are for viewport independence, real data, and rendering cost. Anything
not listed matches the board.

## D-003 · Viewport-relative layout, 1280 × 760 minimum
2026-12-28. The board is a fixed 1280 × 800 artboard. The product anchors to Mira's
centre and the viewport edges (DEPTH.md § Layout grid) so it fills a 1920 or 2560 display
without scaling. Below the minimum it shows a resize notice rather than a broken layout.
Desktop only is a v1 non-goal.

## D-004 · One react-three-fiber Canvas owns the world plane, including Mira
2026-12-28. The board draws the radar, rings and Mira in SVG and CSS. Moving them to the
single canvas means one GPU surface, one clock, and Mira shares depth with the house and
splat so camera moves and dims apply to everything spatial at once. The companion mark is
a separate DOM SVG with a hand-off (DEPTH.md § HUD) because it must sit in the fixed HUD
and be clickable regardless of scene state.

## D-005 · HUD, pods, panels and chat stay DOM, animated with Motion
2026-12-28. Text rendering, focus management and layout animation are free in the DOM.
Pods and panels are glass surfaces with one blur each; capped at three blurred surfaces
on screen (MOTION.md § Performance budget).

## D-006 · One motion token file, families not ad hoc values
2026-12-28. `src/tokens/motion.ts` exports durations, easings and loop periods as both
TS constants and CSS variables. Two named exceptions to the four families, both from the
board: `mira.collapse` at 950 ms and `world.fade` at 800 ms. Reduced motion swaps the
whole table in one place.

## D-007 · Real room graph from the capture, not the board's six generic rooms
2026-12-28. `data/rooms.json` holds the twenty areas identified in triage across main
floor, lower walkout level and exterior. Floor assignment of the master suite, offices,
half-bath and laundry is inferred from the 84 s walking clip and must be confirmed before
the schematic is built (CAPTURE-PLAN.md § 7).

## D-008 · Widgets are plug-ins behind one contract, registry-driven
2026-12-28. WIDGET-CONTRACT.md. Pod count and order, assistant tools, intent routing and
scene permissions all derive from the registry. Columns page past eight pods. No widget
imports another; enforced by lint.

## D-009 · Assistant tools validated server-side against the registry
2026-12-28. The server builds Claude's tool list from `registry.json` exported at build
time and validates every call before it reaches the client; the client re-validates. Claude
never emits rendering code. Model `claude-sonnet-5-5` for latency; revisit if routing
quality is poor.

## D-010 · Spark for splat rendering, tentative
2026-12-28. `@sparkjsdev/spark` integrates as a three.js object inside the existing R3F
canvas, supports PLY and SPZ, and sorts on the GPU. Gaussian Splats 3D is the fallback if
Spark's load time or memory on multi-room scenes disappoints. Decided for real in
milestone 5 with the first room loaded.

## D-011 · Voice behind interfaces; browser speechSynthesis first
2026-12-28. `TTS` and `STT` interfaces (ARCHITECTURE.md § Voice). Milestone 3 uses the
browser's own synthesis so Mira speaks from day one with no key or cost. Streaming TTS
audition (two or three voices: warm, mid-range, unhurried) is a later milestone. Hold-to-talk
is a UI hook on a `NullSTT` until then; real recognition is a v1 non-goal.

## D-012 · Mock Home adapter simulates a plausible day
2026-12-28. Occupancy and lighting follow a schedule, temperatures drift with the weather
tile, and the history buffer is pre-filled so replay works on first load. The Home
Assistant adapter speaks the WebSocket API through the server proxy so the token stays
off the browser. Switching adapters is a config flag.

## D-013 · Tether is a drawn curve, not a stub
2026-12-28. The board's 32 px gold stub at the pod edge becomes a quadratic curve from the
active pod to the panel edge, drawn after the pod lands (`delay.tether`). It is the only
line that crosses the lit lane, which is what makes it read as a connection.

## D-014 · World dim as a post-pass uniform
2026-12-28. Dimming the world when a widget opens is a uniform in the composer, not a DOM
overlay, so it is free and does not add a fourth translucent layer.

## D-015 · Documents before code
2026-12-28. Milestone 2 ships MOTION.md, DEPTH.md, TOKENS.md, WIDGET-CONTRACT.md,
ARCHITECTURE.md and this file before the Vite scaffold, so milestone 3 copies tokens and
interfaces rather than inventing them under time pressure.

## D-016 · Intent routing is local and stays local; the server adds answers, not routing
2026-12-28. The regex intents in each widget definition decide which widget opens before
any model is consulted, so opening Home on "garage" is instant and works offline. Milestone 6
replaces the templated local answers in `assistant/router.ts` with Claude's, routed through
the same registry tools. If a phrase matches no intent, Mira's chat opens and the question
goes to the model.

## D-017 · Landing Mira is clickable through a DOM hit area, not canvas picking
2026-12-28. The canvas keeps `pointer-events: none` always. A 140 px invisible button over
the core (in `Greeting`) opens Mira's chat. Scenes that need real picking (rooms, hotspots)
will opt in per scene in milestone 4, as DEPTH.md says; the landing does not need it.

## D-018 · Pod stat selectors return flat objects
2026-12-28. Pod selectors run through zustand's `useShallow`. A selector that returns a
nested fresh object re-renders every store tick and, in milestone 3, produced an infinite
update loop in the calendar pod. The contract now states it: one level, primitives only.

## D-019 · Mira sits in front of the world dim
2026-12-28. The dim plane is at z 50; Mira's group is at z 60. When a widget dims the world
she is not dimmed, she collapses to the companion mark instead. Dimming her would read as
her leaving.

## D-020 · npm, React 19, three r175, R3F 9
2026-12-28. Versions picked at scaffold time against Node 20.19. pnpm is not on the machine
and the project does not need workspaces. React 19 is what R3F 9 targets.

## D-021 · Lower level drawn as a plate beside the main floor, not stacked under it
2026-12-28. At 35° elevation the main floor's front rooms project over anything less than
about 13 m below the rear rooms, so a stacked lower level either overlaps or forces the
whole model to shrink by half. Side by side, both plates stay legible in the panel's slot,
a dashed gold run links the stairwells, and a focused lower room flies in like any other.
Revisit if the splat-derived geometry makes a true section view worth the space.

## D-022 · Playwright Chromium for verification and frame timing
2026-12-28. The desktop app's browser pane throttles the page whenever it is hidden, which
made every frame number after the first two unusable. `tools/verify.mjs` drives the flows
in Playwright's Chromium (headless still gets the Metal GPU on this Mac), saves screenshots
to docs/screens and samples frame times through each transition. The pane remains the
place to look while working; the script is the record.

## D-023 · The store mirrors the adapter; the adapter is the truth
2026-12-28. `home.rooms` in the store is whatever the adapter last emitted. Panels call the
adapter for mutations and for replay, never write the slice themselves, so swapping mock
for Home Assistant changes nothing above the adapter boundary.

## D-024 · Room labels are DOM, positioned from canvas anchors
2026-12-28. Text in WebGL costs atlases and blurs under scale; DOM labels get crisp type,
hover and focus for free. The scene projects room centres into a shared Float32Array each
frame and the labels follow in their own rAF with no React render. Overview shows labels
for rooms of 9 m² or more; a focused room shows itself and its neighbours.

## D-025 · Spark renders splats in a second, perspective pass scissored to the panel slot
2026-12-28. The world canvas is orthographic at 1 unit = 1 px so DOM and canvas agree on
position. Gaussian splats need a perspective camera. Rather than give up pixel alignment,
`HouseSplat` renders the main scene itself, then renders a sub-scene holding the splats
with its own perspective camera, scissored and viewported to `homeSceneRect`. One canvas,
one GL context, no remount; the schematic fades out as the splat becomes ready because the
two projections cannot overlay. Spark chosen over Gaussian Splats 3D (confirms D-010):
three.js-native `SplatMesh`, `opacity` for the cross-fade, PLY and SPZ, GPU sort.

## D-026 · Sparse stand-in splat from the SfM points before any training
2026-12-28. The Mac cannot train (no CUDA; Brush on Metal is hours per room). The COLMAP
sparse cloud converted to one small gaussian per point exercises the whole browser path:
loading, alignment transform, scissored camera, hotspot anchors, cross-fade. It is labelled
"sparse stand-in" in the badge under 200 k splats, and the trained file replaces it with no
code change, because the alignment is a property of the reconstruction, not the file.

## D-027 · Alignment is a stored 4×4 per room, estimated coarsely then refined by eye
2026-12-28. `tools/align_room.py` gets up from camera orientations, scale from camera
height, origin from the room centre, and takes yaw as an argument. ICP against the
schematic walls would be more precise than the schematic's own estimated dimensions, so it
is not worth building until the schematic is measured from the splats themselves.

## D-028 · Exterior reconstruction is registered on the driveway entry
2026-12-28. rooms.json has no "exterior" room; the exterior splat (house, driveway, yard)
hangs off `driveway` so hotspots and focus have an owner. A dedicated exterior entry can
replace it once the yard and front are separate reconstructions.

## D-029 · pycolmap for Structure-from-Motion, not the Homebrew binary
2026-12-28. COLMAP 4.2.1 from Homebrew has no GPU support and its CPU feature matcher aborts
in faiss (`inverted_list_context == nullptr`) on every matcher type and thread count tried.
pycolmap 3.11.1 from PyPI bundles its own COLMAP with FLANN matching and runs the same
extract → sequential match → incremental mapping steps from `tools/colmap_pipeline.py`.
The shell script stays as documentation of the equivalent CLI for a machine with a working
build.

## D-030 · Google Photorealistic 3D Tiles deferred
2026-12-28. Evaluated in docs/PIPELINE.md. Useful for neighbourhood context, but it needs a
billed Maps Platform key, mandatory attribution in the HUD, georeferencing of the house,
and masking where the splat sits; the house itself would look worse than the splat. Not for
v1. Candidate for a Vehicle "route home" scene later.

## D-031 · Up from the dominant plane, not from the phone
2026-12-28. The first alignment used the mean camera up vector; it was 8–15° off because
the phone pointed down the path. A RANSAC plane over the sparse points finds the ground in
a walk-around capture (59–90 % of points) and its normal, signed toward the cameras, is up.
Falls back to camera up when no plane holds a quarter of the points, e.g. a room scan where
walls and floor compete.

## D-032 · Photoreal frames the largest splat, a focused room frames its own
2026-12-28. Framing the union of far-apart partial scans shrinks all of them to specks.
Default framing is the largest loaded splat; focusing a room with a splat frames that
splat's trimmed bounds; a room without one falls back to its footprint.

## D-033 · Mira answers with `claude-opus-5-5` at low effort (supersedes the model in D-009)
2026-12-28. D-009 named Sonnet for latency. The Opus 5.5 line is the current default and
its `low` effort setting is the latency lever: fewer, more consolidated tool calls and
terse replies, which is what a spoken assistant wants. `HELM_MODEL` overrides it. Thinking
cannot be disabled on this model; effort is the only control, so it is set explicitly.

## D-034 · One model pass per ask; state goes in, tool calls come out
2026-12-28. The model never waits on tool results. A compact snapshot of everything it may
be asked about rides in the system prompt, so it can say "the garage has been open twelve
minutes" and call `open_widget` in the same turn. Mutating actions run client-side through
the widget's zod-validated `run`, and their summaries appear as cards. A tool-result
round-trip would double latency for answers that are a sentence long.

## D-035 · The server is optional at runtime
2026-12-28. Intent routing and the templated answers live in the client (D-016), so the
shell is fully usable with the server down or without credentials. `/api/health` reports
`ready` / `nokey` / `offline` and the landing status line and Mira panel say which brain is
answering. Nothing in the shell hard-depends on the model.

## D-036 · chart.3d and vehicle scenes deferred past v1
2026-12-28. The scene types stay in the contract and the registry permissions, but Energy
and Vehicle ship as glass panels with 2D charts and stats. Building two more world scenes
would have displaced the server work; neither carries state the house needs. The widget
`layout` flag (`glass` | `scene`) makes the switch a one-line change when a scene exists.

## D-037 · News is real, calendar stays mocked in v1
2026-12-28. RSS through the server with a ten-minute cache costs nothing and needs no
account. A calendar source (Google / CalDAV) needs OAuth or an app password and a decision
about which calendars; it is the first adapter to add after v1.

## D-038 · Splat files stay in the reconstruction frame; rooms.json holds the alignment
2026-12-28. The first stand-ins had the alignment baked into the PLY while the renderer also
applied `rooms[].splat.transform`, so the clouds were transformed twice: scaled, and dropped
twenty metres below the house. That was the "weird something" in Photoreal. The rule now:
files are never rewritten for alignment; the transform is data beside the file, and a
trained PLY from the same COLMAP model drops in unchanged. `points_to_splat.py --bake` exists
for viewers that cannot apply a transform, and then rooms.json must hold the identity.

## D-039 · Photoreal shows its own footing until a trained splat exists
2026-12-28. The photoreal pass draws the main-floor footprint and a ground grid in the same
perspective view, frames the largest scan together with the house, and carries a notice that
says what the points are and what is missing. Drag orbits, wheel zooms, double-click resets,
and the slow drift pauses for twenty seconds after input. A sparse preview that explains
itself beats an empty slot.

## D-040 · Train splats on the Mac with Brush
2026-12-28. The handoff to a CUDA machine (PIPELINE § 5) is no longer the only route: Brush
builds from source with Rust 1.88+ and trains on Apple silicon through wgpu/Metal at about
8 steps/s for 141 frames at 1200 px. Built with James's explicit go-ahead because it is
third-party code the project chose. Nerfstudio and Postshot stay documented for a faster
machine; the exported PLY from any of them goes through the same prune and alignment.

## D-041 · The Photoreal camera starts at capture viewpoints
2026-12-28. A trained splat is only photoreal from near the poses it was trained on; the
first attempt framed it from above and showed fog. `tools/export_views.py` turns the COLMAP
camera poses into a handful of viewpoints in house metres stored on the room, the camera
starts at the first and "next view" cycles them; orbit, zoom and reset work from there.

## D-042 · Serve the early front export; coverage, not steps, limits the side wall
2026-12-29. Three front trainings: default growth to 12 000 steps (5 M splats, streaks),
capped growth to 12 000 (1.2 M, still streaks: half the gaussians are needles), and the
4 000-step export of the first run (coherent). The served file is the early export. The
side wall was walked once at arm's length with thin motion-blurred frames; the backyard,
walked twice on different lines, trains clean at 12 000 steps. Capture geometry decides
splat quality more than training length, which is written into the reshoot plan.

## D-043 · The Schematic is a lit 3D dollhouse, not a wireframe isometric
2026-12-29. James's reference turned out to be DesignCode's "3D Smart Home" video: a
designed, lit cutaway model of a house with furniture, warm lamps, a car in the garage and a
lot around it, not a photo scan. `scene/Dollhouse.tsx` replaces the SVG-style iso schematic:
rooms from rooms.json get a floor slab, 1.25 m cutaway walls with doorways cut on shared
edges, exterior walls in siding white with dark trim, furniture presets per room kind
(`scene/furniture.ts`), one warm point light per room driven by the adapter, lamp dots at
light anchors, and a lot with grass, deck, fence and trees. Rendered in its own perspective
pass (same mechanism as the splat) with ACES tone mapping and soft shadows; the sun follows
the hour of day and replay. Drag orbits, click picks a room, the rest shades down. 61 fps in
the headless run. Photoreal stays as the secondary mode for the trained splats; the two
share the pass mechanics and the anchor bridge.

## D-044 · The room graph follows the listing and the walk-through, not a guess
2026-12-29. rooms.json was redrawn for 643 Gillette Ave SW from the FMLS listing (bungalow,
one storey, 2,038 sq ft main + 780 sq ft finished daylight walkout basement, 10 ft ceilings,
entrance foyer and hall, double-sided fireplace living/dining, open dining to kitchen with a
walk-in pantry, laundry in the hall, master on main with vaulted ceiling and walk-in closet,
2 full + 1 half bath on the main, 3 bedrooms main + 1 below), the order of rooms in the
walking clips (office → hall → half bath → laundry → kitchen; stairs → entertainment room →
lower hall → kitchenette), and the exterior photos (porch across the front, wheel-strip
driveway on the right, rear two-storey block over the basement with the deck on its left,
retaining wall at the street, privacy fence). Areas come to 1,991 and 678 sq ft. Dimensions
remain estimates until measured; the lot is 0.148 acres at roughly 15 × 39 m. The garage
in the first graph did not exist (parking is a driveway) and its alert became a back-door
alert.

## D-045 · Detail pass from the photographs
2026-12-29. Second pass on rooms.json and furniture.ts against the full-size photos: the
living room is the street-facing gable flush with the porch line and the porch is recessed
beside it with the door at its left end, three black posts with brackets, railing with a gap
for the steps, the swing at the right end; the hall is L-shaped with a cross-hall at its end
(barn-door laundry, half bath, thermostat) and three arches (living, dining, full-width into
the kitchen); the kitchen is 5.8 m wide with the gas range in a tiled niche on the left wall
flanked by sconces, the farmhouse sink under the rear window, the black fridge under walnut
uppers in the rear-right corner, the green island with two stools and two black pendants;
downstairs the stair lands in a 6 × 4 m entertainment room with the tan sofa under the art,
a hall with doors leads to the kitchenette whose white L-run holds the washer under the
counter and the walk-out door. Main floor now 2,153 sq ft against the listing's 2,038;
the difference is the porch-line gable, which the listing may count differently.

## D-046 · Walls at 2.4 m, open top, no roof
2026-12-29. The 1.25 m cutaway hid everything hung on a wall. Walls now rise to 2.4 m (the
master's vaulted room 2.7) with no ceiling or roof, so sconces, mirrors, art, the hall beams
and the barn door show, and the camera sits higher (elevation 0.78 rad) to see over them.
Wall-hung pieces are data in furniture.ts: `art(room, wall, along, w, h, z)` and `sconce()`
helpers place framed pieces and black fixtures on any wall.

## D-047 · Walls are built from per-edge openings: open spans, arches, doors, niches
2026-12-29. Each footprint edge is now a sequence of openings derived from the room graph:
`OPEN_PAIRS` (living/dining, dining/kitchen) draw no wall at all, `ARCH_PAIRS` (hall to
living, dining and kitchen) cut a 2.0 m arch to a 2.3 m crown with a real header above it,
every other adjacency cuts a 0.95 m door with a lintel, `*-door` sensors cut exterior doors,
and `NICHES` recess an arch into a wall (the kitchen's range alcove, 0.35 m deep with a tiled
back). Walls are 2.7 m so the headers exist. A focused room is viewed from lower down
(0.5 rad) and from its front-left so wall faces, arches and art read; the overview stays high.

## D-048 · Faithful finishes pass: plan fixes, cutaway focus, materials per room from the photos
2026-12-29. The user's three named fixes and a room-by-room materials pass from the 11 Dec photos.
Plan: the kitchen is now 4.0 m wide (it overlapped the hall's rear leg before) with the sink run
under a window on the exterior left wall, the arched range nook on the right wall, the fridge in
the rear-right corner and the green island between; the pantry sits off the hall's end (the dark
door at the end of the hall in the photos); the half bath and laundry line the hall's right side,
with the master bath behind them entered from the bedroom by a barn door. The double-sided
fireplace is a freestanding grey plaster chimney (base, shoulder, stack, cast-iron insert and slate
hearth each face) standing 0.3 m inside the living room on the dining boundary. `OPENING_AT`
places the hall-to-living arch 1.5 m from the front wall instead of centred. `openingsOn` measures
along the edge's own direction (reversed edges mirrored their openings before, so paired walls
disagreed and blocked each other's doorways). Exterior walls carry `WINDOWS` (sill and head cut
through the slab); doorways carry a dark-grey leaf swung 70° open, the front door an oak leaf
with its glass lite, barn doors a slab on a track. The stairwell is a 1.6 m well with treads,
risers, oak rail and lantern, punched through the lawn and ground. Finishes are named in
`PALETTE` (walnut shaker, white quartz, picket tile, butcher block, island green, boucle cream,
charcoal sofa, brass in the navy half bath, marble in the shared bath, black-and-white checker in
the master bath, hex mosaic in the kitchenette) and each room's preset follows its photo sheet.
Focused rooms cut away: every wall facing the camera drops to a 10% stub (`CUT_SCALE`) with its
wall-hung pieces hidden, the camera sits closer (span·1.15 + 2) and `FOCUS_YAW` picks the side
per room so the defining wall is the far one. Daylight is brighter (sun higher, hemisphere 1.0,
ambient 0.3) so interiors read without the lamps.

## D-049 · Strict photo audit; the house is one two-storey structure on a sloping lot
2026-12-29. Every photo and clip was audited room by room (docs/HOUSE-AUDIT.md) and the dollhouse
rebuilt from it. The plan changed materially: the kitchen's sink window faces the back yard and
shares the rear wall with the stair door and the arched range nook; the fridge turns the corner
onto the hall wall beside the kitchen arch, with the counter run south of it; the hall's east side
reads Office SJ, shared bath, Office James, half bath, laundry barn door, then ends at the master
bedroom door; the master suite spans the rear with a sitting alcove, the bath and closet west of
it; the living room's console wall runs from the west wall to the chimney with the passage to the
dining room east of it; the pantry does not exist. The lower level is no longer a plate beside the
house: it sits at z = -2.9 under the rear half, white inside and clad in black block outside, with
the entertainment room, lower hall, bedroom, bath and kitchenette, the rear door and the stair
landing. The stair is a two-storey well with its treads from the kitchen door down to the slab.
The lot is a height field (`grade(y)`): raised lawn behind the street wall, falling three metres to
the walkout yard, with the driveway, gravel and stepping stones, patio chairs, fire bowl, rear
stair and fence following it; the front half stands on a dark skirt. Focusing a basement room
lifts the main storey (`LIFT`) clear of it, drops its shadows and shows the basement labels; the
back-door alert moved with the door to the entertainment room. Every preset in `furniture.ts` was
rewritten wall by wall from the audit.

## D-050 · Owner corrections from the photo folders, and a plan the owner can mark up
2026-12-29. The 3D view is a poor review surface, so `tools/plan.mts` (`npm run plan`) now draws
both floors top-down from the same rules the scene uses: the wall rules moved out of Dollhouse.tsx
into `scene/walls.ts` (open pairs, arch pairs, barn pairs, opening positions, windows, niches,
extra openings, exterior door widths) so the plan and the model cannot disagree. Rooms carry their
id and size, walls their edge index, doors their swing. The plan showed rooms.json had drifted from
HOUSE-AUDIT.md in the master suite; the owner then corrected the model room by room from the
per-room photo folders in ~/Downloads/house-photos:
- living, dining and kitchen are one open room: no partition beside the chimney, which stands free
  on the living/dining line (x = 2.0) with the console on the west wall;
- the kitchen has counter runs on both side walls (the farmhouse sink under the west wall's
  window), the island runs north-south with its stools on the east side, and the rear wall reads
  pantry, range nook, stair door from west to east: the walk-in pantry wraps the north-west corner
  and its dark door (093424, 094447) is set across that corner, which needed the wall rules to
  learn diagonal shared edges (`roomAcrossEdge` in walls.ts); the nook is centred between pantry
  and stair with walnut counters both sides of the range, and the stair (094646, 095641) is
  a straight flight down in a 1 m well at x 3.3 – 4.3 between the nook and the master bedroom
  door, running to the rear wall where a landing at the slab holds the glass door to the yard
  (the `back-door` sensor now lives on the stair) and opens west into the entertainment room;
- the master suite is on the EAST side of the bedroom (a first pass put it west, where the owner
  says there are only windows): the bedroom spans 4.3 – 10.6 with a wing north of the suite, the
  bath (8.4 – 10.6 × 11.8 – 15.6) is entered end-on from the wing's south wall, vanity along the
  east wall under the window, shower across the south end, the walk-in closet (6.9 – 8.4 ×
  14.1 – 15.6) and the toilet compartment off its west side; the storage room is gone and the
  yard reaches the kitchen wall west of the stair, which is what the sink window looks onto;
- the shared bath is a Jack-and-Jill: both office doors on one line (x = 7.0), no hall door, toilet
  compartment, tub across the east end;
- the porch swing faces the house;
- the lower level has no hall and the entertainment room has three ways in: the stair lands in
  it, a door on its east wall leads to the kitchenette, and a door on its south wall (the desk
  wall) leads to the bedroom (2.6 – 7.4 × 10.0 – 13.0); the bath (6.4 – 10.6 × 13.0 – 15.5) sits
  between bedroom and kitchenette with a door to each, and the kitchenette has double doors to
  the yard (`kitchenette-door` sensor, 1.6 m).
Windows are now cut wherever a stretch of wall is really outside, not only on edges with no
neighbour at all, so the kitchen's rear wall can hold the sink window beside the stair well.

## D-051 · The plan is traced from the listing's CubiCasa floor plans
2026-12-29. The owner found the two CubiCasa plans on the Georgia MLS listing (saved under
docs/plan/source/). They replace every inferred dimension: rooms.json is now traced from them at
41.7 px/m (main sheet), with finishes, furniture and lighting kept from the photo audit. What the
plans settled that photos could not: the living/dining/kitchen column is 4.6 m wide; the foyer is
1.5 m and runs straight from the front door (0.65 m behind the gable face) to the primary bedroom;
the stair leaves a landing in the kitchen's north-east corner and descends WEST along the rear wall
with the range nook recessed under the flight, arriving beside the yard door at the lower level's
north-west corner; the pantry is the kitchen's north-west corner with its door across the corner;
the primary suite (bath with the vanity on the east wall, water closet, walk-in closet) is south of
the primary bedroom's east end, and the bedroom itself spans the rear 4.05 – 10.6 × 14.15 – 17.75;
the Jack-and-Jill bath is entered from Office SJ through a passage at its west end with the toilet
in its own room; both offices have bifold closets toward the powder room; the lower kitchenette and
bath sit under the primary bedroom, the kitchenette's double doors face west, and the lower
bedroom opens off the entertainment room's east wall with a vestibule to the bath. The wall rules
gained `SOLID_EDGES` (edges kept solid whatever the graph says), `OPENING_AXIS` (pairs that share two
walls but have one door) and a `stair-landing` room, and door widths now shrink only to the shared
stretch minus 0.1 m so short shared walls still get a door.

