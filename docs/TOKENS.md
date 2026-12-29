# Design tokens

All tokens are CSS custom properties on `:root`, defined in `src/tokens/design.css`. Dark
only. Components reference tokens, never literals. The motion tokens are separate, see
MOTION.md.

## Colour

Three accents, each with one meaning. If a colour is used for a second meaning the
system is lying to the user.

| Token | Value | Meaning |
|---|---|---|
| `--teal` | `#5EE1C6` | **machine data**: live stats, sensor values, rings, radar, grid, brackets |
| `--gold` | `#E2C47F` | **presence**: Mira's core, her voice, the tether, hover glow, active state |
| `--amber` | `#F2B05E` | **attention**: alerts, the alert pill, anything that wants a decision |

Gold is spent sparingly. On the landing it appears in Mira's core, her greeting, one
satellite dot and the two guide arcs. Nothing else. A widget earns gold only by being
active or hovered.

### Surfaces

| Token | Value | Use |
|---|---|---|
| `--bg-0` | `#060A12` | body, the void |
| `--bg-1` | `#0B1220` | column lanes, panel inset wells |
| `--bg-2` | `#121B2E` | hover fill on list rows, chips |
| `--glass` | `rgba(13, 20, 36, 0.62)` | pods, panels, tiles, with `backdrop-filter: blur(14px)` |
| `--glass-hi` | `rgba(18, 27, 46, 0.78)` | side panel inside Home, chat input |
| `--line` | `rgba(94, 225, 198, 0.10)` | hairlines, dividers, grid |
| `--line-glass` | `rgba(94, 225, 198, 0.18)` | glass borders and brackets |
| `--line-gold` | `rgba(226, 196, 127, 0.55)` | active or hovered glass border |

### Text

| Token | Value | Use |
|---|---|---|
| `--ink` | `#E8EDF5` | primary text |
| `--ink-2` | `#9AA7BD` | secondary, labels |
| `--ink-3` | `#5B6880` | tertiary, placeholders, inactive mono |
| `--ink-teal` | `--teal` | data values |
| `--ink-gold` | `--gold` | Mira's words |

### Tints at fixed alphas

`--teal-08`, `--teal-16`, `--teal-32`, `--gold-08`, `--gold-16`, `--gold-32`,
`--amber-16` are the accents at 8 / 16 / 32 % alpha. These are the only alpha
variants. Fills use 08, hover fills 16, glows 32.

### Glows

Glows are box-shadows on a pre-rendered pseudo-element whose opacity animates, so the
shadow itself is never animated.

| Token | Value |
|---|---|
| `--glow-teal` | `0 0 24px var(--teal-32)` |
| `--glow-gold` | `0 0 28px var(--gold-32), 0 0 2px var(--gold)` |
| `--glow-amber` | `0 0 20px rgba(242, 176, 94, 0.35)` |

## Type

Three families, three jobs.

| Token | Family | Job |
|---|---|---|
| `--font-ui` | Inter | UI copy, labels, buttons, list rows |
| `--font-mono` | JetBrains Mono | machine data, stats, timestamps, ticker, wordmark |
| `--font-voice` | Cormorant Garamond, italic | Mira's voice only. Greeting, answer strip, her chat replies |

Self-hosted through `@fontsource-variable/inter`, `@fontsource-variable/jetbrains-mono`,
`@fontsource/cormorant-garamond` (400 and 500 italic). No network fonts.

### Scale

| Token | Size / line | Use |
|---|---|---|
| `--t-greeting` | 32 / 40, voice | landing greeting |
| `--t-answer` | 20 / 28, voice | answer strip, chat replies |
| `--t-title` | 18 / 24, ui 600 | panel titles |
| `--t-body` | 14 / 20, ui 400 | body copy |
| `--t-label` | 12 / 16, ui 500, `letter-spacing: 0.04em`, uppercase | section labels |
| `--t-stat` | 22 / 24, mono 500 | pod live stat, stat tiles |
| `--t-mono` | 12 / 16, mono 400 | timestamps, ticker, entity ids |
| `--t-micro` | 10 / 12, mono 500, `letter-spacing: 0.08em`, uppercase | pod names, brackets labels |
| `--t-wordmark` | 13, mono 600, `letter-spacing: 4px` | HELM |

Mira's voice is never set in Inter or Mono, and no machine value is ever set in Cormorant.
When a reply contains a number, the number is still voice: she is speaking it.

## Space and shape

| Token | Value |
|---|---|
| `--grid` | 64 px, the world grid and the layout rhythm |
| `--s-1 … --s-8` | 4, 8, 12, 16, 24, 32, 48, 64 px |
| `--r-pod` | 14 px |
| `--r-panel` | 16 px |
| `--r-chip` | 999 px |
| `--r-tile` | 12 px |
| `--bracket` | 10 px bracket length, 1 px stroke, `--line-glass`, gold when active |
| `--hud-h` | 52 px |
| `--answer-h` | 62 px |
| `--ask-h` | 56 px, ask bar 24 px from the bottom |
| `--pod` | 104 px |
| `--tile-w / --tile-h` | 190 / 150 px |
| `--column-inner` | 160 px, lit lane width |

## Z bands

`--z-world: 100`, `--z-data: 200`, `--z-hud: 300`, `--z-toast: 400`. See DEPTH.md.

## Focus and state

| Token | Value |
|---|---|
| `--focus` | `0 0 0 2px var(--bg-0), 0 0 0 4px var(--teal)` on `:focus-visible` only |
| `--dim` | `0.3` opacity for dimmed rooms and unfocused pods |
| `--disabled` | `0.4` |

Hover on glass: border → `--line-gold`, glow → `--glow-gold`, `translateY(-3px) scale(1.03)`
on `dur.state`. Active (open widget) is the same without the translate.
