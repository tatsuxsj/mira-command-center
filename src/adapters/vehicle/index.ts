/**
 * Vehicle adapter boundary. The stub simulates a plugged-in EV charging toward its target on a
 * home Level 2 charger. A real adapter (Hyundai Bluelink, Tesla, OVMS…) implements the same
 * interface and the widget does not change.
 */
export interface VehicleState {
  name: string
  soc: number
  rangeKm: number
  charging: boolean
  pluggedIn: boolean
  targetSoc: number
  readyAt: number | null
  cabinPreheat: string | null
  tyres: 'nominal' | 'check'
}

export interface VehicleAdapter {
  readonly name: string
  snapshot(): VehicleState
  subscribe(cb: (s: VehicleState) => void): () => void
  setTarget(soc: number): Promise<void>
  setCharging(on: boolean): Promise<void>
}

const RANGE_AT_FULL_KM = 440
const KW = 7.2
const KWH = 77

export class StubVehicleAdapter implements VehicleAdapter {
  readonly name = 'stub'
  private state: VehicleState = {
    name: 'Ioniq 5',
    soc: 0.62,
    rangeKm: Math.round(0.62 * RANGE_AT_FULL_KM),
    charging: true,
    pluggedIn: true,
    targetSoc: 0.8,
    readyAt: null,
    cabinPreheat: '07:10 weekdays',
    tyres: 'nominal',
  }
  private subs = new Set<(s: VehicleState) => void>()
  private timer = 0

  snapshot(): VehicleState {
    return { ...this.state, readyAt: this.readyAt() }
  }

  private readyAt(): number | null {
    if (!this.state.charging || this.state.soc >= this.state.targetSoc) return null
    const hours = ((this.state.targetSoc - this.state.soc) * KWH) / KW
    return Date.now() + hours * 3600_000
  }

  subscribe(cb: (s: VehicleState) => void): () => void {
    this.subs.add(cb)
    cb(this.snapshot())
    if (!this.timer) {
      // simulated: one real minute adds what one real minute of 7.2 kW would
      this.timer = window.setInterval(() => {
        if (this.state.charging && this.state.soc < this.state.targetSoc) {
          this.state.soc = Math.min(this.state.targetSoc, this.state.soc + (KW / 60) / KWH)
          this.state.rangeKm = Math.round(this.state.soc * RANGE_AT_FULL_KM)
          if (this.state.soc >= this.state.targetSoc) this.state.charging = false
        }
        this.emit()
      }, 60_000)
    }
    return () => {
      this.subs.delete(cb)
      if (!this.subs.size) {
        window.clearInterval(this.timer)
        this.timer = 0
      }
    }
  }

  private emit() {
    const s = this.snapshot()
    for (const cb of this.subs) cb(s)
  }

  async setTarget(soc: number): Promise<void> {
    this.state.targetSoc = Math.max(0.5, Math.min(1, soc))
    if (this.state.pluggedIn && this.state.soc < this.state.targetSoc) this.state.charging = true
    this.emit()
  }

  async setCharging(on: boolean): Promise<void> {
    this.state.charging = on && this.state.pluggedIn
    this.emit()
  }
}

export const vehicleAdapter: VehicleAdapter = new StubVehicleAdapter()
