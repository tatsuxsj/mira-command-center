export type Floor = 'main' | 'lower' | 'exterior'
export type DeviceKind = 'light' | 'climate' | 'blind' | 'sensor' | 'switch' | 'media'

export interface Device {
  id: string
  kind: DeviceKind
  /** Home Assistant entity id */
  entity: string
  /** room-local metres: x, y in plan, z up */
  anchor: [number, number, number]
}

export interface Room {
  id: string
  name: string
  floor: Floor
  origin: [number, number]
  footprint: [number, number][]
  height: number
  adjacent: string[]
  devices: Device[]
  /**
   * Aligned Gaussian splat for this room. `transform` is a column-major 4×4 into house metres.
   * `offFile` is the lights-off counterpart for the cross-fade; without it, lit devices glow.
   */
  splat?: {
    file: string
    transform: number[]
    offFile?: string
    /** capture viewpoints in house metres; the photoreal camera starts here (tools/export_views.py) */
    views?: { position: [number, number, number]; lookAt: [number, number, number] }[]
  }
}

export interface RoomsFile {
  levels: Record<Floor, { elevation: number; label: string }>
  rooms: Room[]
}

/** Live or historical state of one room. Flat on purpose: pods select from it through a shallow compare. */
export interface RoomLive {
  id: string
  name: string
  floor: Floor
  temp: number
  setpoint: number | null
  humidity: number
  occupied: boolean
  /** any light in the room on */
  lightsOn: boolean
  /** per light device id */
  lights: Record<string, boolean>
  /** 0 closed … 1 open, null if the room has no blinds */
  blinds: number | null
  mediaOn: boolean
}

export interface HomeAlert {
  id: string
  text: string
  room: string
  since: number
}

export interface HouseSnapshot {
  /** hour of day 0–24 this snapshot describes */
  hour: number
  rooms: RoomLive[]
  alerts: HomeAlert[]
  outdoorC: number
}

export type HomeService =
  | { type: 'light'; device: string; on: boolean }
  | { type: 'room_lights'; room: string; on: boolean }
  | { type: 'climate'; room: string; setpoint: number }
  | { type: 'blind'; room: string; position: number }
  | { type: 'cover'; device: string; open: boolean }

export interface HomeAdapter {
  readonly name: string
  readonly rooms: Room[]
  /** current live state */
  snapshot(): HouseSnapshot
  /** state at an hour of today, for replay */
  at(hour: number): HouseSnapshot
  /** temperature series for a room, one point per `step` hours from 0 to 24 */
  tempSeries(room: string, step?: number): number[]
  subscribe(cb: (s: HouseSnapshot) => void): () => void
  call(service: HomeService): Promise<void>
}
