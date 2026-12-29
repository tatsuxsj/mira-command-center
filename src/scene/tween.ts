import { clamp01 } from '@/lib/bezier'

/**
 * Time-driven value that moves toward a target at a fixed duration, interrupt-safe.
 * Used inside useFrame; no React involved.
 */
export class Tween {
  value: number
  constructor(initial: number) {
    this.value = initial
  }
  /** Advance toward target by dtMs at a rate of 1/durationMs. Returns the new linear value. */
  step(target: number, dtMs: number, durationMs: number): number {
    if (durationMs <= 0) {
      this.value = target
      return target
    }
    const rate = dtMs / durationMs
    if (this.value < target) this.value = Math.min(target, this.value + rate)
    else if (this.value > target) this.value = Math.max(target, this.value - rate)
    return clamp01(this.value)
  }
  get settled(): boolean {
    return this.value === 0 || this.value === 1
  }
}
