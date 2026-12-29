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
