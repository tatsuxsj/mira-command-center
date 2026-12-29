/**
 * Home Assistant adapter over the WebSocket API. Entity ids map to rooms through rooms.json.
 *
 * Milestone 4 status: written against the documented protocol (auth → get_states →
 * subscribe_events state_changed → call_service), not yet exercised against a live
 * instance. In production the socket goes through the HELM server proxy so the long-lived
 * token never reaches the browser (ARCHITECTURE.md § Home Manager data). For development
 * it can connect directly with VITE_HA_URL and VITE_HA_TOKEN. Replay (`at`) needs the
 * recorder history API and falls back to the live snapshot until that lands.
 */
import { deviceByEntity, rooms as allRooms } from './rooms'
import type { HomeAdapter, HomeAlert, HomeService, HouseSnapshot, Room, RoomLive } from './types'

interface HAState {
  entity_id: string
  state: string
  attributes: Record<string, unknown>
  last_changed: string
}

export class HomeAssistantAdapter implements HomeAdapter {
  readonly name = 'home-assistant'
  readonly rooms = allRooms
  private ws: WebSocket | null = null
  private msgId = 1
  private pending = new Map<number, (result: unknown) => void>()
  private states = new Map<string, HAState>()
  private subs = new Set<(s: HouseSnapshot) => void>()
  private connected = false

  constructor(
    private url: string,
    private token: string,
  ) {}

  private connect(): Promise<void> {
    if (this.connected) return Promise.resolve()
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(this.url.replace(/^http/, 'ws') + '/api/websocket')
      this.ws = ws
      ws.onerror = () => reject(new Error('HA socket error'))
      ws.onmessage = async (ev) => {
        const msg = JSON.parse(ev.data as string)
        switch (msg.type) {
          case 'auth_required':
            ws.send(JSON.stringify({ type: 'auth', access_token: this.token }))
            break
          case 'auth_ok': {
            this.connected = true
            const states = (await this.send({ type: 'get_states' })) as HAState[]
            for (const s of states) this.states.set(s.entity_id, s)
            await this.send({ type: 'subscribe_events', event_type: 'state_changed' })
            this.emit()
            resolve()
            break
          }
          case 'auth_invalid':
            reject(new Error('HA auth invalid'))
            break
          case 'result': {
            const cb = this.pending.get(msg.id)
            if (cb) {
              this.pending.delete(msg.id)
              cb(msg.result)
            }
            break
          }
          case 'event': {
            const ns = msg.event?.data?.new_state as HAState | undefined
            if (ns) {
              this.states.set(ns.entity_id, ns)
              this.emit()
            }
            break
          }
        }
      }
      ws.onclose = () => {
        this.connected = false
        window.setTimeout(() => this.connect().catch(() => {}), 3000)
      }
    })
  }

  private send(payload: Record<string, unknown>): Promise<unknown> {
    const id = this.msgId++
    return new Promise((resolve) => {
      this.pending.set(id, resolve)
      this.ws?.send(JSON.stringify({ id, ...payload }))
    })
  }

  private num(entity: string, attr?: string): number | null {
    const s = this.states.get(entity)
    if (!s) return null
    const v = attr ? s.attributes[attr] : s.state
    const n = typeof v === 'number' ? v : parseFloat(String(v))
    return Number.isFinite(n) ? n : null
  }

  private roomLive(r: Room): RoomLive {
    const lights: Record<string, boolean> = {}
    let temp: number | null = null
    let setpoint: number | null = null
    let blinds: number | null = null
    let occupied = false
    let mediaOn = false
    for (const d of r.devices) {
      const st = this.states.get(d.entity)
      switch (d.kind) {
        case 'light':
          lights[d.id] = st?.state === 'on'
          break
        case 'climate':
          temp = this.num(d.entity, 'current_temperature') ?? temp
          setpoint = this.num(d.entity, 'temperature') ?? setpoint
          break
        case 'sensor':
          if (d.entity.includes('temperature')) temp = this.num(d.entity) ?? temp
          if (d.entity.includes('motion') || d.entity.includes('occupancy')) occupied = occupied || st?.state === 'on'
          break
        case 'blind':
          blinds = (this.num(d.entity, 'current_position') ?? (st?.state === 'open' ? 100 : 0)) / 100
          break
        case 'media':
          mediaOn = st?.state === 'playing'
          break
      }
    }
    return {
      id: r.id,
      name: r.name,
      floor: r.floor,
      temp: temp ?? NaN,
      setpoint,
      humidity: this.num(`sensor.${r.id.replace(/-/g, '_')}_humidity`) ?? NaN,
      occupied,
      lightsOn: Object.values(lights).some(Boolean),
      lights,
      blinds,
      mediaOn,
    }
  }

  snapshot(): HouseSnapshot {
    const alerts: HomeAlert[] = []
    const back = this.states.get('binary_sensor.back_door')
    if (back?.state === 'on') {
      const since = Date.parse(back.last_changed)
      alerts.push({ id: 'back-door-open', text: `Back door open ${Math.round((Date.now() - since) / 60000)} min`, room: 'entertainment-room', since })
    }
    const d = new Date()
    return {
      hour: d.getHours() + d.getMinutes() / 60,
      rooms: this.rooms.map((r) => this.roomLive(r)),
      alerts,
      outdoorC: this.num('weather.home', 'temperature') ?? NaN,
    }
  }

  /** TODO milestone 6: recorder `history/history_during_period` for real replay. */
  at(_hour: number): HouseSnapshot {
    return this.snapshot()
  }

  tempSeries(room: string): number[] {
    const t = this.snapshot().rooms.find((r) => r.id === room)?.temp ?? NaN
    return Array.from({ length: 24 }, () => t)
  }

  subscribe(cb: (s: HouseSnapshot) => void): () => void {
    this.subs.add(cb)
    this.connect().catch((e) => console.warn('[helm] HA connect failed', e))
    return () => this.subs.delete(cb)
  }

  private emit() {
    const s = this.snapshot()
    for (const cb of this.subs) cb(s)
  }

  async call(service: HomeService): Promise<void> {
    await this.connect()
    const svc = (domain: string, name: string, entity: string, data: Record<string, unknown> = {}) =>
      this.send({ type: 'call_service', domain, service: name, service_data: data, target: { entity_id: entity } })
    const roomDevices = (room: string, kind: string) => this.rooms.find((r) => r.id === room)?.devices.filter((d) => d.kind === kind) ?? []
    switch (service.type) {
      case 'light': {
        const e = Object.values(deviceByEntity).find((x) => x.device.id === service.device)?.device.entity
        if (e) await svc('light', service.on ? 'turn_on' : 'turn_off', e)
        break
      }
      case 'room_lights':
        for (const d of roomDevices(service.room, 'light')) await svc('light', service.on ? 'turn_on' : 'turn_off', d.entity)
        break
      case 'climate':
        for (const d of roomDevices(service.room, 'climate')) await svc('climate', 'set_temperature', d.entity, { temperature: service.setpoint })
        break
      case 'blind':
        for (const d of roomDevices(service.room, 'blind')) await svc('cover', 'set_cover_position', d.entity, { position: Math.round(service.position * 100) })
        break
      case 'cover': {
        const e = Object.values(deviceByEntity).find((x) => x.device.id === service.device)?.device.entity
        if (e) await svc('cover', service.open ? 'open_cover' : 'close_cover', e)
        break
      }
    }
  }
}
