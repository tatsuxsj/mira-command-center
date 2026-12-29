/**
 * HELM motion tokens. The only place a duration, easing or loop period is written.
 * See docs/MOTION.md. Values are exported as TS constants and mirrored onto :root as
 * CSS custom properties by installMotionTokens().
 */

export type Bezier = readonly [number, number, number, number]

/** Milliseconds. */
export const dur = {
  enter: 650,
  layout: 900,
  state: 300,
  mira: { collapse: 950 },
  world: { fade: 800 },
} as const

export const ease = {
  enter: [0.2, 0.8, 0.2, 1] as Bezier,
  layout: [0.4, 0, 0.2, 1] as Bezier,
  state: [0.4, 0, 0.2, 1] as Bezier,
} as const

/** Milliseconds. */
export const delay = {
  stagger: 50,
  panel: 450,
  panelSecond: 120,
  tether: 600,
  /** landing tiles re-enter with their own stagger, from the board */
  tiles: [0, 90, 180, 270] as const,
} as const

/** Seconds. */
export const loop = {
  ring: { inner: 16, mid: 26, outer: 44 },
  core: 4.5,
  radar: 7,
  float: 5.5,
  floatPhase: 0.7,
  dash: 9,
  scan: 4.5,
  halo: 3.4,
  waveform: 1.6,
  reveal: 1.2,
} as const

/** Reduced motion swaps the whole table in one place. */
const REDUCED = {
  enter: 150,
  layout: 150,
  state: 300,
  mira: { collapse: 150 },
  world: { fade: 150 },
} as const

export const motion = {
  reduced:
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
}

if (typeof window !== 'undefined') {
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => {
    motion.reduced = e.matches
    installMotionTokens()
  })
}

/** Seconds, for Motion transitions. Honours reduced motion. */
export function sec(ms: number): number {
  return ms / 1000
}

export function D(key: 'enter' | 'layout' | 'state'): number {
  return motion.reduced ? REDUCED[key] : dur[key]
}
export function Dmira(): number {
  return motion.reduced ? REDUCED.mira.collapse : dur.mira.collapse
}
export function Dworld(): number {
  return motion.reduced ? REDUCED.world.fade : dur.world.fade
}
export function stagger(i: number): number {
  return motion.reduced ? 0 : i * delay.stagger
}

export function bezierCss(b: Bezier): string {
  return `cubic-bezier(${b.join(', ')})`
}

/** Motion transition presets. */
export const tr = {
  enter: () => ({ duration: sec(D('enter')), ease: ease.enter }),
  leave: () => ({ duration: sec(D('state')), ease: ease.state }),
  layout: (i = 0) => ({ duration: sec(D('layout')), ease: ease.layout, delay: sec(stagger(i)) }),
  state: () => ({ duration: sec(D('state')), ease: ease.state }),
} as const

export function installMotionTokens(): void {
  const r = document.documentElement.style
  r.setProperty('--dur-enter', `${D('enter')}ms`)
  r.setProperty('--dur-layout', `${D('layout')}ms`)
  r.setProperty('--dur-state', `${D('state')}ms`)
  r.setProperty('--dur-mira-collapse', `${Dmira()}ms`)
  r.setProperty('--dur-world-fade', `${Dworld()}ms`)
  r.setProperty('--ease-enter', bezierCss(ease.enter))
  r.setProperty('--ease-layout', bezierCss(ease.layout))
  r.setProperty('--ease-state', bezierCss(ease.state))
  r.setProperty('--loop-ring-inner', `${loop.ring.inner}s`)
  r.setProperty('--loop-ring-mid', `${loop.ring.mid}s`)
  r.setProperty('--loop-ring-outer', `${loop.ring.outer}s`)
  r.setProperty('--loop-core', `${loop.core}s`)
  r.setProperty('--loop-radar', `${loop.radar}s`)
  r.setProperty('--loop-float', `${loop.float}s`)
  r.setProperty('--loop-dash', `${loop.dash}s`)
  r.setProperty('--loop-scan', `${loop.scan}s`)
  r.setProperty('--loop-halo', `${loop.halo}s`)
  r.setProperty('--loop-waveform', `${loop.waveform}s`)
  r.setProperty('--loop-reveal', `${loop.reveal}s`)
  r.setProperty('--loop-play', motion.reduced ? 'paused' : 'running')
}
