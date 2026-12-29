/**
 * Mock Home adapter: a deterministic, plausible late-December weekday in the house.
 * Occupancy follows a schedule, lights follow occupancy after dusk, temperatures relax
 * toward a setpoint schedule with per-room offsets, blinds open at eight and close at dusk.
 * Every value is a pure function of (hour, overrides), so replay is exact and cheap.
 */
import { rooms as allRooms, roomById } from './rooms'
import type { HomeAdapter, HomeAlert, HomeService, HouseSnapshot, Room, RoomLive } from './types'

const SUNRISE = 7.8
const SUNSET = 16.75
const OUTDOOR_MEAN = 4
const TICK_MS = 5000

const hourNow = () => {
  const d = new Date()
  return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600
}

/** Deterministic noise in [-1, 1] from a string and a number. */
function noise(key: string, h: number): number {
  let x = 2166136261
  for (let i = 0; i < key.length; i++) x = Math.imul(x ^ key.charCodeAt(i), 16777619)
  x = Math.imul(x ^ Math.floor(h * 4), 16777619)
  x ^= x >>> 13
  x = Math.imul(x, 1274126177)
  return (((x >>> 0) % 20000) / 10000) - 1
}

const between = (h: number, a: number, b: number) => h >= a && h < b
const isDark = (h: number) => h < SUNRISE + 0.4 || h > SUNSET - 0.4

/** Which rooms are occupied at an hour. */
function occupancy(h: number): Set<string> {
  const s = new Set<string>()
  if (between(h, 0, 6.5) || between(h, 22.5, 24)) s.add('master-bedroom')
  if (between(h, 6.5, 7.1)) s.add('master-bathroom')
  if (between(h, 7.1, 8.0)) s.add('main-kitchen')
  if (between(h, 8.0, 12.0) || between(h, 13.0, 17.5)) {
    s.add('office-james')
    s.add('office-sj')
  }
  if (between(h, 10.4, 10.6) || between(h, 15.2, 15.4)) s.add('entrance-hallway')
  if (between(h, 12.0, 13.0) || between(h, 17.5, 19.5)) {
    s.add('main-kitchen')
    if (h > 18.2 && h < 19.5) s.add('dining-room')
  }
  if (between(h, 19.5, 21.0)) s.add('living-room')
  if (between(h, 21.0, 22.5)) s.add('entertainment-room')
  if (between(h, 20.95, 21.05)) s.add('downstairs-stairwell')
  if (between(h, 22.3, 22.5)) s.add('master-bathroom')
  return s
}

/** Rooms with no daylight: lights follow occupancy at any hour. */
const WINDOWLESS = new Set(['half-bath', 'laundry', 'pantry', 'shared-bathroom', 'downstairs-stairwell', 'downstairs-hallway', 'downstairs-bathroom'])
/** Lights that stay on from dusk until bedtime regardless of occupancy. */
const DUSK_TO_BED = new Set(['hall-light', 'drive-light', 'yard-light', 'living-lamp', 'stair-light'])

function setpointAt(h: number): number {
  if (h < 6.0 || h >= 22.5) return 17
  if (h < 7.0) return 19
  return 21
}

function outdoorAt(h: number): number {
  return OUTDOOR_MEAN - 2 * Math.cos(((h - 14.5) / 24) * Math.PI * 2) + 0.3 * noise('outdoor', h)
}

const ROOM_OFFSET: Record<string, number> = {
  'main-kitchen': 0.9,
  'master-bedroom': -0.8,
  'master-bathroom': 0.4,
  'living-room': 0.3,
  'dining-room': 0.1,
  'office-james': 0.6,
  'office-sj': 0.2,
  'entrance-hallway': -0.5,
  laundry: -0.3,
  pantry: -0.6,
}

interface Override {
  until: number
  value: boolean | number
}

export class MockHomeAdapter implements HomeAdapter {
  readonly name = 'mock'
  readonly rooms = allRooms
  private overrides = new Map<string, Override>()
  private subs = new Set<(s: HouseSnapshot) => void>()
  private timer = 0
  private garageOpenedAt: number | null = Date.now() - 12 * 60000

  snapshot(): HouseSnapshot {
    return this.at(hourNow(), true)
  }

  at(hour: number, live = false): HouseSnapshot {
    const occ = occupancy(hour)
    const dark = isDark(hour)
    const sp = setpointAt(hour)
    const out = outdoorAt(hour)
    const roomsLive = this.rooms.map((r) => this.roomAt(r, hour, occ, dark, sp, out, live))
    const alerts: HomeAlert[] = []
    if (live && this.garageOpenedAt !== null) {
      const min = Math.round((Date.now() - this.garageOpenedAt) / 60000)
      alerts.push({ id: 'garage-open', text: `Garage door open ${min} min`, room: 'garage', since: this.garageOpenedAt })
    }
    return { hour, rooms: roomsLive, alerts, outdoorC: Math.round(out * 10) / 10 }
  }

  private roomAt(r: Room, h: number, occ: Set<string>, dark: boolean, sp: number, out: number, live: boolean): RoomLive {
    const occupied = occ.has(r.id)
    const lights: Record<string, boolean> = {}
    for (const d of r.devices) {
      if (d.kind !== 'light') continue
      let on = false
      if (WINDOWLESS.has(r.id)) on = occupied
      else if (DUSK_TO_BED.has(d.id)) on = h > SUNSET - 0.4 && h < 23.2
      else on = occupied && dark
      if (r.floor === 'exterior') on = h > SUNSET - 0.3 && h < 23
      const ov = live ? this.override(d.id, h) : undefined
      lights[d.id] = typeof ov === 'boolean' ? ov : on
    }
    // temperature: room relaxes toward the setpoint with a lag; unheated spaces track outdoors
    let temp: number
    let setpoint: number | null = sp
    if (r.floor === 'exterior') {
      temp = out
      setpoint = null
    } else if (r.id === 'garage') {
      temp = out * 0.55 + 6 + 0.3 * noise(r.id, h)
      setpoint = null
    } else {
      const lagSp = setpointAt(h - 1.2)
      const base = lagSp * 0.7 + sp * 0.3
      const floorOffset = r.floor === 'lower' ? -1.6 : 0
      const occupiedWarmth = occupied ? 0.4 : 0
      temp = base + (ROOM_OFFSET[r.id] ?? 0) + floorOffset + occupiedWarmth + 0.25 * noise(r.id, h)
      const ov = live ? this.override(`sp:${r.id}`, h) : undefined
      if (typeof ov === 'number') {
        setpoint = ov
        temp += (ov - sp) * 0.35
      }
    }
    const hasBlinds = r.devices.some((d) => d.kind === 'blind')
    let blinds: number | null = null
    if (hasBlinds) {
      blinds = h >= 8 && h < SUNSET - 0.2 ? 1 : 0
      const ov = live ? this.override(`blind:${r.id}`, h) : undefined
      if (typeof ov === 'number') blinds = ov
    }
    const mediaOn = r.devices.some((d) => d.kind === 'media') && occupied && (r.id === 'entertainment-room' || h > 19.5)
    return {
      id: r.id,
      name: r.name,
      floor: r.floor,
      temp: Math.round(temp * 10) / 10,
      setpoint,
      humidity: Math.round(38 + 6 * noise(`h:${r.id}`, h) + (r.id.includes('bath') && occupied ? 14 : 0)),
      occupied,
      lightsOn: Object.values(lights).some(Boolean),
      lights,
      blinds,
      mediaOn,
    }
  }

  private override(key: string, h: number): boolean | number | undefined {
    const o = this.overrides.get(key)
    if (!o) return undefined
    if (h > o.until) {
      this.overrides.delete(key)
      return undefined
    }
    return o.value
  }

  tempSeries(room: string, step = 1): number[] {
    const out: number[] = []
    const occNow = hourNow()
    for (let h = 0; h <= Math.min(24, occNow); h += step) {
      const snap = this.at(h)
      out.push(snap.rooms.find((r) => r.id === room)?.temp ?? NaN)
    }
    return out
  }

  subscribe(cb: (s: HouseSnapshot) => void): () => void {
    this.subs.add(cb)
    cb(this.snapshot())
    if (!this.timer) this.timer = window.setInterval(() => this.emit(), TICK_MS)
    return () => {
      this.subs.delete(cb)
      if (this.subs.size === 0) {
        window.clearInterval(this.timer)
        this.timer = 0
      }
    }
  }

  private emit() {
    const s = this.snapshot()
    for (const cb of this.subs) cb(s)
  }

  async call(service: HomeService): Promise<void> {
    const until = hourNow() + 2 // overrides hold for two hours of the day, then the schedule resumes
    switch (service.type) {
      case 'light':
        this.overrides.set(service.device, { until, value: service.on })
        break
      case 'room_lights': {
        const r = roomById[service.room]
        if (!r) throw new Error(`unknown room ${service.room}`)
        for (const d of r.devices) if (d.kind === 'light') this.overrides.set(d.id, { until, value: service.on })
        break
      }
      case 'climate':
        this.overrides.set(`sp:${service.room}`, { until: until + 4, value: service.setpoint })
        break
      case 'blind':
        this.overrides.set(`blind:${service.room}`, { until: until + 4, value: service.position })
        break
      case 'cover':
        if (service.device === 'garage-door') this.garageOpenedAt = service.open ? Date.now() : null
        break
    }
    await new Promise((r) => setTimeout(r, 120)) // a device round-trip
    this.emit()
  }
}
