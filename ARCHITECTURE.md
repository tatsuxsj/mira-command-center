# HELM architecture

Desktop web command centre with an always-present assistant, Mira. One shell, one 3D
canvas, widgets as plug-ins, a small Node server that holds the Anthropic key and the
Home Assistant socket.

Status: milestone 6, v1 feature-complete on this machine. Shell, Home Manager (schematic and
photoreal), the Node server with Mira's streamed answers and validated tool calls, real RSS
news, a vehicle adapter boundary with a stub, calendar/energy/projects/media on mock data.
Photoreal shows two splats trained on this Mac with Brush (backyard, side of the house), each
entered at its capture viewpoints. Not yet exercised: the live Claude path (no credentials on
the build machine) and the Home Assistant adapter against a real instance. The street facade
needs its own capture pass. docs/PIPELINE.md has the full pipeline and results. Sections marked *planned* describe what later milestones build. Run with
`npm run dev` on port 5180; `node tools/verify.mjs --perf` drives the flows in Playwright's
Chromium and writes screenshots to `docs/screens/`.

## Repo layout

```
helm/
  CAPTURE-PLAN.md          photo triage and splat pipeline
  ARCHITECTURE.md          this file
  DECISIONS.md             numbered decisions with reasons
  docs/
    MOTION.md              motion tokens and choreography
    DEPTH.md               three-plane depth model
    TOKENS.md              design tokens
    WIDGET-CONTRACT.md     widget definition, registry, scene and tool contracts
  capture/                 gitignored. keepers, manifest.json, contact sheets
  data/
    rooms.json             room graph: floor, position, footprint, height, adjacency, devices
    splats/                gitignored. trained PLY/SPZ per room plus alignment transforms
  src/
    main.tsx               fonts, tokens, Frame
    tokens/                design.css · motion.ts (the only place durations live)
    lib/                   layout.ts (shared geometry, px) · bezier.ts
    store/                 index.ts (zustand root, slices, actions) · mock.ts (milestone 3 data)
    shell/                 Frame · HudBar · MiraMark · AnswerStrip · AskBar · Lanes · Pods · Tiles ·
                           Tether · PanelHost · Greeting · PanelChrome · shell.css
    scene/                 SceneCanvas (one Canvas, dim plane) · IdleScene · Mira3D · Dollhouse (+ furniture.ts) ·
                           HouseSplat · mainPass · anchors (canvas→DOM bridge) · shaders · textures · tween · coords
    assistant/             router.ts (intents, server-first ask, local fallback) · client.ts (SSE) · dispatch.ts (tool calls) ·
                           snapshot.ts (state the model sees) · context.ts (WidgetContext, speak) · tts.ts
    adapters/news/         startNews: /api/news every ten minutes, mock fallback when the server is down
    adapters/vehicle/      VehicleAdapter interface · StubVehicleAdapter (L2 charging simulation)
    widgets/
      contract.ts · registry.ts
      mira/ home/ calendar/ energy/ news/ vehicle/ projects/ media/   index.tsx + *Panel.tsx each
    adapters/home/         types.ts · rooms.ts (typed graph + geometry helpers) · mock.ts · homeAssistant.ts · index.ts
    adapters/              *(planned)* vehicle (stub) · news (rss)
  server/                  index.ts (node:http, /api/health /api/ask /api/news) · ask.ts (Anthropic stream) ·
                           registry.ts (tools from data/registry.json, validation) · news.ts (rss-parser, 10 min cache)
  data/registry.json       exported by `npm run registry` from src/widgets/registry.ts; the server's view of the widgets
  tools/                   verify.mjs (Playwright flow + frame sampling) · extract_frames.py · colmap_pipeline.sh ·
                           align_room.py · points_to_splat.py · requirements.txt
  public/splats/           gitignored. aligned PLY/SPZ per room, served as /splats/<file>
  data/transforms/         alignment JSON per reconstruction (committed; small)
  docs/screens/            milestone screenshots
```

## Layers

```
┌──────────────────────────────────────────────────────────────┐
│ HUD        top bar · answer strip · ask bar · Mira mark      │ DOM, fixed
├──────────────────────────────────────────────────────────────┤
│ DATA       pods · tiles · panels · tethers · chat            │ DOM, Motion layout animations
├──────────────────────────────────────────────────────────────┤
│ WORLD      one react-three-fiber Canvas, scene store         │ WebGL, useFrame reads store
└──────────────────────────────────────────────────────────────┘
          ▲ zustand store (layout · scene · assistant · widget slices)
          │
   ┌──────┴───────┐        ┌───────────────┐        ┌──────────────────┐
   │ widgets      │◀──────▶│ adapters      │◀──────▶│ server (Node)    │◀──▶ Anthropic
   │ (registry)   │        │ mock / HA /   │  ws    │ ask · tts · ha   │◀──▶ Home Assistant
   └──────────────┘        │ rss / stub    │        └──────────────────┘
                           └───────────────┘
```

See DEPTH.md for the planes and WIDGET-CONTRACT.md for the registry.

## Shell frame

`<Frame>` mounts once and never unmounts: the Canvas, the HUD, the two columns, the ask
bar. Layout state is one enum in the store:

```ts
type Layout = { mode: 'landing' } | { mode: 'widget'; active: WidgetId; focus?: string }
```

Everything on screen derives from `layout` plus the registry. Pods compute their own
positions from `layout.mode` and their `order` (arc parametric on the landing, column slot
when open), and Motion animates between them with `dur.layout` and `stagger`. Panels mount
from `byId[active].Panel` inside a shell wrapper that applies enter and leave. Opening a
widget is one store write.

## Store

Root zustand store with `subscribeWithSelector`. Slices:

| Slice | Owner | Contents |
|---|---|---|
| `layout` | shell | mode, active, focus, reducedMotion, viewport |
| `scene` | shell | type, props, target, timeline, dim, anchors (Float32Array) |
| `assistant` | shell | thread, pending tool calls, speaking text, listening flag |
| `clock` | shell | now, tick 1 Hz for HUD; frame time comes from R3F, not here |
| `home` | Home widget | rooms, devices, history ring buffer for replay |
| `calendar` · `energy` · `news` · `vehicle` · `projects` · `media` | each widget | own |

The frame loop reads the store with `useStore.getState()` inside `useFrame`, never through
hooks, so nothing in the canvas re-renders on store changes. DOM components subscribe with
selectors and shallow equality.

## Scene engine

One Canvas, `frameloop="always"` on the landing and while any scene is live. Scene
components are selected by `scene.type` and cross-fade, see WIDGET-CONTRACT.md § Scene
engine. Heavy scenes lazy-load: the Spark splat renderer and the chart kit are separate
chunks loaded on first request and kept mounted-but-hidden afterwards.

Post-processing is one `EffectComposer` with bloom at low threshold for gold emissives and
the world dim uniform. Nothing else. Bloom is turned off under `reducedMotion` and when the
frame time exceeds 20 ms for 30 consecutive frames (adaptive quality flag in `scene`).

## Assistant

```
ask bar ──▶ intent router ──match──▶ openWidget(id, focus)
             │ no match
             ▼
     POST /api/ask (SSE) ──▶ server: Anthropic Messages, tools from registry
             ▲                        │ tool_use
             │ tool_result            ▼
     client dispatcher ◀── validated call ── registry check (server) ──✗ tool error back to Claude
             │
             ▼ speak(text) → answer strip + TTS stream
```

**Built.** `npm run registry` exports `data/registry.json` (ids, scenes, intents, action JSON
schemas via zod-to-json-schema). The server builds five tools from it (`open_widget`,
`focus_scene_target`, `render_scene`, `run_action`, `set_timeline`; speech is the reply text
itself) and validates every call before forwarding it; the client dispatcher re-validates
against the live zod schemas and performs it, attaching a card to the thread. One pass per
ask: the model gets a compact state snapshot in the system prompt (rooms, alerts, calendar,
energy, vehicle, headlines, projects, media) so it answers without a tool round-trip; text
deltas stream into the answer strip and the chat, TTS reads the final text.

Model: `claude-opus-5-5` at `effort: low` (D-033), `max_tokens` 600 because the answer is
spoken, persona block cached with `cache_control`, last ten turns sent. Refusals surface as
an error event and fall back to the local answer. Without credentials the server reports
`nokey` on `/api/health`, the landing status line says so, and the regex router answers
alone.

### Voice *(interfaces now, implementations later)*

```ts
interface TTS   { speak(text: string): AsyncIterable<AudioChunk>; stop(): void }
interface STT   { start(): void; stop(): Promise<string> }   // hold-to-talk
```

`WebSpeechTTS` (browser `speechSynthesis`, picks a female en voice) and a `NullSTT` ship.
Audition of warmer streaming voices is a later task, see DECISIONS.md D-011.

## Home Manager data

`data/rooms.json` is the one description of the house: 22 areas for 643 Gillette Ave SW
drawn from the listing, the walk-through clips and the exterior photos (D-044), plus a `lot`
block the dollhouse uses for the yard, fence, driveway and street. The schematic is generated from it,
the splat alignment references its room ids, hotspots reference its device ids, and the
assistant's system prompt lists its rooms.

```ts
interface Room {
  id: string; name: string; floor: 'main' | 'lower' | 'exterior'
  origin: [x: number, y: number]        // metres, plan view, house origin at front door
  footprint: [number, number][]         // polygon in room-local metres
  height: number
  adjacent: string[]                    // room ids with a shared opening
  devices: Device[]
  splat?: { file: string; transform: number[16] }   // present once trained and aligned
}
interface Device {
  id: string; kind: 'light' | 'climate' | 'blind' | 'sensor' | 'switch' | 'media'
  entity: string                        // Home Assistant entity id
  anchor: [x: number, y: number, z: number]   // room-local metres, used for hotspots
}
```

`HomeAdapter` (adapters/home/types.ts): `snapshot()`, `at(hour)`, `tempSeries(room)`,
`subscribe(cb)`, `call(service)`. The store's `home` slice is a mirror of the adapter's
snapshot, written by the Home widget's `init`. `MockHomeAdapter` is a pure function of
(hour, overrides): a weekday occupancy schedule, lights following occupancy after dusk
(windowless rooms at any hour, hall and exterior dusk-to-bed), setpoint schedule 17/19/21 °C
with per-room offsets and a lag, blinds open 08:00 to dusk, deterministic noise. User
actions become overrides that hold for two hours of the day. `HomeAssistantAdapter` speaks
the WebSocket API (auth, get_states, state_changed, call_service) and maps entities through
rooms.json; written, not yet run against a live instance; real replay needs the recorder API.

Replay scrubs `scene.timeline`; the schematic and the side panel read `adapter.at(hour)`
instead of live state. Live is `timeline = NaN`. Controls are disabled during replay.

## Build

Vite 6, React 19, TypeScript strict, three r175 with react-three-fiber 9, Motion 12,
zustand 5, zod 3. npm (no pnpm on the machine). `npm run dev` serves the client on 5180;
the server joins the script in milestone 6. Manual chunks: `three`, `motion`; every widget
panel is its own lazy chunk; the splat renderer and chart kit will be lazy scene chunks.
ESLint widget-boundary rule is still to add.

## Performance contract

60 fps at 1920 × 1080 with the splat loaded. Budget per frame: 6 ms canvas, 4 ms DOM, rest
headroom.

Milestone 3 measurement (M4 Mac, 1440 × 900, dpr 2, canvas capped at 1.5): landing idle,
open-widget and switch-widget transitions all ran at the display's 120 Hz with no frame
over 20 ms. The return-to-landing transition measured 51 fps with a 47 ms worst frame in
the one sample taken while the pane was on screen; later samples were taken with the pane
hidden and are invalid. Re-measured in Playwright Chromium (Metal, headless): every shell
transition at the 60 Hz cap with no frame over 20 ms.

Photoreal (2026-12-29, two trained splats, 1.0 M gaussians total): 38 fps steady in the
headless run, 41 fps entering, worst frames 60–70 ms. Halving the splat count from 1.8 M
changed it from 32 to 38 fps, so the cost is mostly per-frame sorting and the second render
pass, not gaussian count. Open items, in order: lower the pixel ratio for the splat pass
only, try Spark's `lod` option, skip the main-scene render when the slot covers the view.
A `?perf` stats overlay is still to add.
