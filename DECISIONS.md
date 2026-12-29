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
