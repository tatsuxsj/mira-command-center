import type { HelmState } from '@/store'
import { selectActive } from '@/store'

/** Compact state the model sees with every ask. Kept small: it is sent on each turn. */
export function snapshot(s: HelmState): Record<string, unknown> {
  const now = new Date(s.clock.now)
  const todayEnd = new Date(now).setHours(23, 59, 59, 999)
  return {
    time: now.toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' }),
    active_widget: selectActive(s),
    scene: { type: s.scene.type, target: s.scene.target, replay_hour: Number.isNaN(s.scene.timeline) ? null : s.scene.timeline },
    weather: s.weather,
    house: {
      adapter: s.home.adapter,
      outdoor_c: s.home.outdoorC,
      alerts: s.home.alerts.map((a) => a.text),
      rooms: s.home.rooms.map((r) => ({
        id: r.id,
        name: r.name,
        floor: r.floor,
        temp_c: r.temp,
        setpoint_c: r.setpoint,
        lights_on: r.lightsOn,
        occupied: r.occupied,
        blinds: r.blinds,
      })),
    },
    calendar_today: s.calendar.events
      .filter((e) => e.end > s.clock.now && e.start < todayEnd)
      .sort((a, b) => a.start - b.start)
      .map((e) => ({ title: e.title, start: new Date(e.start).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), where: e.where ?? null })),
    energy: { now_kw: s.energy.kw, today_kwh: Math.round(s.energy.todayKwh * 10) / 10, solar_kw: s.energy.solarKw },
    vehicle: { name: s.vehicle.name, battery_pct: Math.round(s.vehicle.soc * 100), range_km: s.vehicle.rangeKm, charging: s.vehicle.charging, plugged_in: s.vehicle.pluggedIn },
    news: s.news.items.slice(0, 8).map((n) => ({ title: n.title, source: n.source })),
    projects: s.projects.items.map((p) => ({ name: p.name, status: p.status, next: p.next })),
    media: { now_playing: s.media.items.find((i) => i.id === s.media.nowPlaying)?.title ?? null, queue: s.media.items.map((i) => `${i.title} (${i.kind})`) },
  }
}
