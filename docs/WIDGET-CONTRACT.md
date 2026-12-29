# Widget contract

A widget is one folder under `src/widgets/<id>/` that default-exports a `WidgetDefinition`.
The shell knows nothing about any widget except through this contract and the registry.
Widgets never import each other. Adding a widget is one folder and one line in
`src/widgets/registry.ts`.

## Definition

```ts
// src/widgets/contract.ts
import type { ComponentType, LazyExoticComponent } from 'react'
import type { z } from 'zod'
import type { HelmState } from '@/store'
import type { SceneType } from '@/scene/types'

export type WidgetId =
  | 'mira' | 'home' | 'calendar' | 'energy'
  | 'news' | 'vehicle' | 'projects' | 'media'

export interface WidgetDefinition<Stat = unknown> {
  id: WidgetId
  name: string                       // "Home", shown in the pod and crumb
  order: number                      // position on the arcs and in the columns

  pod: {
    /** Selects the live value from the store. Runs through useShallow: return a FLAT object of primitives
     *  (no nested objects or fresh arrays) or the pod re-renders on every store tick. */
    selectStat: (s: HelmState) => Stat
    /** Text under the micro-visual, e.g. "21.4°" or "3 today". Mono, --t-stat. */
    formatStat: (stat: Stat) => string
    /** 56×56 micro-visual drawn in the pod. Receives the stat, nothing else. SVG or canvas 2D. */
    Visual: ComponentType<{ stat: Stat; active: boolean }>
  }

  /** Lazy so the landing bundle carries only pods. */
  Panel: LazyExoticComponent<ComponentType<PanelProps>>

  /** Scene types this widget may request. Any other request is rejected by the scene engine. */
  scenes: readonly SceneType[]

  /** Actions exposed to Mira and to the panel. Keys are the action names the assistant calls. */
  actions: Record<string, ActionDef>

  /** Phrases that route an ask straight here before the assistant is consulted. Optional. */
  intents?: readonly RegExp[]

  /** Optional bootstrap: subscribe adapters, seed the store slice. Called once at shell mount. */
  init?: (ctx: WidgetContext) => () => void
}

export interface PanelProps {
  /** Argument passed by whoever opened the widget (assistant, alert pill, intent match). */
  focus?: string
  ctx: WidgetContext
}

export interface WidgetContext {
  /** The widget's own store slice; typed per widget in its folder. */
  scene: {
    show: (type: SceneType, props?: Record<string, unknown>) => void
    focus: (target: string | null) => void
    setTimeline: (t: number) => void
  }
  speak: (text: string) => void
  attachCard: (card: ChatCard) => void      // appears in the Mira chat thread
  openWidget: (id: WidgetId, focus?: string) => void
}

export interface ActionDef<A extends z.ZodTypeAny = z.ZodTypeAny> {
  description: string                 // sent to Claude as the tool description
  args: A                             // zod schema, becomes the JSON schema for the tool
  /** True if the action changes the world (lights, climate, blinds). Mira confirms aloud before running these when spoken ambiguously. */
  mutates?: boolean
  run: (args: z.infer<A>, ctx: WidgetContext) => Promise<ActionResult>
}

export type ActionResult =
  | { ok: true; summary: string; card?: ChatCard }
  | { ok: false; error: string }
```

The `Stat` generic keeps pods honest: the selector, the formatter and the visual agree
on one shape, and the shell never sees it.

## Registry

```ts
// src/widgets/registry.ts
export const widgets = [mira, home, calendar, energy, news, vehicle, projects, media] as const
export const byId = Object.fromEntries(widgets.map(w => [w.id, w])) as Record<WidgetId, WidgetDefinition>
```

The registry is the single source for:

- pod order and count (columns page past eight, see DEPTH.md)
- the assistant tool list: each `actions[name]` becomes a tool `run_action` may target,
  validated server-side against the same registry shape shipped as JSON
- intent routing: the ask bar tests `intents` in `order` and opens the first match
- scene permissions: `scene.show` checks the caller's `scenes`

## Scene engine contract

```ts
// src/scene/types.ts
export type SceneType =
  | 'idle'            // landing: grid, radar, arcs, Mira
  | 'house.schematic' // generated iso cutaway from rooms.json
  | 'house.splat'     // Gaussian splat, same origin and scale as schematic
  | 'chart.3d'        // energy / history surfaces
  | 'vehicle'         // car view

export interface SceneState {
  type: SceneType
  props: Record<string, unknown>
  target: string | null     // room id, hotspot id, chart series
  timeline: number          // 0–24 hours, drives replay; NaN = live
  dim: number               // 0–1, world brightness, see DEPTH.md
}
```

Scenes transition, never remount. Each scene component stays mounted while its opacity
cross-fades out, then unmounts after `dur.world.fade`. `house.schematic` and `house.splat`
share the house group transform so switching between them keeps the camera.

## Assistant tools

The Node server exposes exactly these tools to Claude, every one validated against the
registry before anything reaches the client:

| Tool | Args | Validation |
|---|---|---|
| `open_widget` | `id, focus?` | `id ∈ WidgetId` |
| `focus_scene_target` | `target` | target exists in current scene's target list |
| `render_scene` | `type, props` | `type ∈ active widget's scenes` |
| `run_action` | `widget, action, args` | `args` parses with that action's zod schema |
| `set_timeline` | `t` | `0 ≤ t ≤ 24` |
| `speak` | `text` | ≤ 400 chars |

Claude never emits rendering code, CSS, or component names. It emits these calls and the
client performs them. A tool call that fails validation is returned to Claude as a tool
error with the reason, and nothing happens on screen.

## Rules

1. **No cross-imports.** A widget reaches another widget only through `ctx.openWidget` or
   through the assistant. The lint rule `no-restricted-imports` enforces `src/widgets/*`
   boundaries.
2. **Store slices are owned.** Each widget writes only its own slice. Shared state (scene,
   layout, assistant) is owned by the shell.
3. **Adapters live behind interfaces.** Home talks to `HomeAdapter` (mock or Home Assistant),
   Vehicle to `VehicleAdapter`, News to `NewsSource`. Swapping is a config flag, not a code
   change.
4. **Panels do not animate themselves.** The shell wraps every panel in the enter/leave
   motion. Panels animate only their own internals.
5. **Pods stay cheap.** `Visual` renders from the stat alone, no fetching, no store access,
   no effects. Eight pods bobbing on the landing must cost nothing measurable.
6. **One stat.** A pod shows one number and one picture. If a widget wants to show two
   things, it picks.

## Example: Home

```ts
// src/widgets/home/index.ts
export default defineWidget({
  id: 'home', name: 'Home', order: 1,
  pod: {
    selectStat: s => ({ lit: s.home.rooms.filter(r => r.lightsOn).length, temp: s.home.avgTemp }),
    formatStat: st => `${st.temp.toFixed(1)}°`,
    Visual: IsoHouseMini,            // lit rooms glow, from stat.lit
  },
  Panel: lazy(() => import('./HomePanel')),
  scenes: ['house.schematic', 'house.splat'],
  actions: {
    set_light:   { description: 'Turn a room light on or off', args: z.object({ room: RoomId, on: z.boolean() }), mutates: true, run: setLight },
    set_climate: { description: 'Set a room target temperature in °C', args: z.object({ room: RoomId, target: z.number().min(10).max(30) }), mutates: true, run: setClimate },
    show_room:   { description: 'Fly the camera to a room', args: z.object({ room: RoomId }), run: showRoom },
    show_mode:   { description: 'Switch between schematic and photoreal', args: z.object({ mode: z.enum(['schematic', 'photoreal']) }), run: showMode },
  },
  intents: [/\b(light|lamp|temp|thermostat|blind|room|garage|kitchen|bedroom|office)\b/i],
})
```
