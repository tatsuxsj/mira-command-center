# Motion

One token file drives every animation in HELM: `src/tokens/motion.ts`. It exports the
values below as TypeScript constants for Motion and the frame loop, and emits the same
values as CSS custom properties (`--dur-*`, `--ease-*`, `--loop-*`) on `:root` at boot.
Nothing hard-codes a duration or an easing anywhere else. If a number is not in this file,
it is a bug.

## Rule

Every animation means something. Each one answers one of three questions:

| Question | Family | Example |
|---|---|---|
| Where did this come from? | **enter** | panel rises from the pods that just moved aside |
| Where did things go? | **layout** | pods glide from the arcs into the edge columns |
| Is this alive? | **ambient** | Mira's rings, radar sweep, pod float |
| What just changed? | **state** | pod stat ticks, hover glow, switch flips |

Decoration without an answer gets cut.

## Tokens

### Durations and easings

| Token | Value | Use |
|---|---|---|
| `dur.enter` | 650 ms | anything appearing: panels, chat cards, answer strip, tiles on landing |
| `ease.enter` | `cubic-bezier(.2, .8, .2, 1)` | rise-and-fade. Fast out, long settle |
| `dur.layout` | 900 ms | anything moving to a new home: pods to columns, Mira to companion mark, tiles leaving |
| `ease.layout` | `cubic-bezier(.4, 0, .2, 1)` | symmetric, no overshoot. Things in transit should feel driven, not thrown |
| `stagger` | 50 ms | per-item delay in a layout change, in pod order. Eight pods span 350 ms |
| `dur.state` | 300 ms | hover, focus, toggle, stat tick, dim and undim |
| `ease.state` | `cubic-bezier(.4, 0, .2, 1)` | |
| `dur.mira.collapse` | 950 ms | Mira landing → companion mark. Runs on `ease.enter` so the mark settles as the pods arrive |
| `dur.world.fade` | 800 ms | world plane dims when a widget opens, brightens when returning home |
| `delay.panel` | 450 ms | panel waits for the pods to clear the centre before it rises. Second panel (split layout) adds 120 ms |
| `delay.tether` | 600 ms | gold tether draws after its pod has landed in the column |

Entering is `opacity 0 → 1` with `translateY(14px) → 0`. Leaving is the reverse at
`dur.state`, never at `dur.enter`. Things leave faster than they arrive.

### Ambient loops

| Token | Period | Element |
|---|---|---|
| `loop.ring.inner` | 16 s | Mira inner ring (r 104), clockwise, carries the gold satellite |
| `loop.ring.mid` | 26 s | Mira middle ring (r 138), counter-clockwise |
| `loop.ring.outer` | 44 s | Mira outer ring (r 170), clockwise |
| `loop.core` | 4.5 s | core breathing, scale 1 → 1.04 → 1 |
| `loop.radar` | 7 s | world radar sweep, one revolution |
| `loop.float` | 5.5 s | pod bob, ±4 px, phase offset `i × 0.7 s` so no two pods move together |
| `loop.dash` | 9 s | pod dashed ring rotation |
| `loop.scan` | 4.5 s | schematic house scan sweep |
| `loop.halo` | 3.4 s | ask-bar input halo, teal ↔ gold |
| `loop.waveform` | 1.6 s | idle waveform bars, per-bar phase from index |
| `loop.reveal` | 1.2 s | chat reply typewriter, `steps(30)` |

Ambient loops are the only animations allowed to run forever. They live in the world and
HUD planes and never move anything a user is about to click except the pod float, which is
why the float is 4 px and not more.

Ring periods are chosen so the three rings realign only every 1144 s. The rings should
never look like a clock.

## Choreography

### Landing → widget open

```
t=0        pod[i] starts glide to column, delay i×50     (layout 900)
t=0        Mira starts collapse to companion mark        (mira.collapse 950)
t=0        tiles drop 24px and fade                      (state 300)
t=0        world plane dims                              (world.fade 800)
t=0        rail lanes light                              (world.fade 800)
t=450      panel rises                                   (enter 650)
t=600      tether draws from active pod                  (state 300)
t=950      Mira mark settled; pods settled at t≈1250
```

Nothing new appears in the centre until the centre has been cleared. The panel starting
at 450 ms means it is visible while the last pods are still landing, which reads as the
panel being made room for.

### Widget → landing

The reverse, with the panel leaving first at `dur.state`, then pods and Mira returning on
`dur.layout`, tiles re-entering at `dur.enter` with the landing stagger (0, 90, 180, 270 ms).

### Widget → another widget

Pods do not move. The active tether retargets (`dur.state`), the old panel leaves
(`dur.state`), the new panel enters (`dur.enter`) with no `delay.panel`. The world scene
transitions rather than remounting, see DEPTH.md.

### Room focus in Home

Camera fly-in on `dur.layout` and `ease.layout`. Other rooms dim to 30 % on `dur.state`.
Side panel enters on `dur.enter` after `delay.panel / 2`.

## Reduced motion

`prefers-reduced-motion: reduce` is honoured fully, not softened:

- Every ambient loop stops. Rings, radar, float, dash, scan, halo, waveform render their
  frame-0 state. The core does not breathe.
- `dur.enter`, `dur.layout`, `dur.mira.collapse`, `dur.world.fade` collapse to 150 ms
  opacity-only crossfades. No translate, no scale.
- `stagger` is 0.
- `dur.state` stays 300 ms for hover and toggles. Instant toggles read as broken.
- Camera moves in the 3D scene are cuts with a 150 ms fade.
- The typewriter reveal shows the whole reply at once.

The token file exposes `motion.reduced: boolean` from the media query, and every component
reads durations through the token helpers so the swap happens in one place.

## Performance budget

60 fps on the target machine with the splat loaded. To hold it:

- DOM animations touch only `transform` and `opacity`. No animated `box-shadow`, `filter`,
  `width`, `height`, `top` or `left`. Glows are pre-rendered layers whose opacity animates.
- Pods, panels and the Mira mark get `will-change: transform` only while in transit.
- The canvas runs its own clock through the zustand store, read in `useFrame`. No React
  renders inside the frame loop.
- Backdrop blur is applied to at most three surfaces at once: the two columns and the
  open panel.
