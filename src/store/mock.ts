/**
 * Mock data for milestone 3. Real adapters replace these per widget in later milestones;
 * each widget's init() will own its slice. Everything here is plausible, nothing is real.
 */
import { useStore, type RoomState } from './index'

const rooms: RoomState[] = [
  { id: 'entrance-hallway', name: 'Entrance hall', floor: 'main', lightsOn: true, temp: 20.1, occupied: false },
  { id: 'living-room', name: 'Living room', floor: 'main', lightsOn: true, temp: 21.4, occupied: true },
  { id: 'dining-room', name: 'Dining', floor: 'main', lightsOn: false, temp: 21.0, occupied: false },
  { id: 'main-kitchen', name: 'Kitchen', floor: 'main', lightsOn: true, temp: 22.2, occupied: true },
  { id: 'half-bath', name: 'Half bath', floor: 'main', lightsOn: false, temp: 20.4, occupied: false },
  { id: 'laundry', name: 'Laundry', floor: 'main', lightsOn: false, temp: 19.8, occupied: false },
  { id: 'office-james', name: 'Office · James', floor: 'main', lightsOn: true, temp: 21.9, occupied: true },
  { id: 'office-sj', name: 'Office · SJ', floor: 'main', lightsOn: false, temp: 21.1, occupied: false },
  { id: 'shared-bathroom', name: 'Shared bath', floor: 'main', lightsOn: false, temp: 20.6, occupied: false },
  { id: 'master-bedroom', name: 'Master bedroom', floor: 'main', lightsOn: false, temp: 19.6, occupied: false },
  { id: 'master-bathroom', name: 'Master bath', floor: 'main', lightsOn: false, temp: 20.2, occupied: false },
  { id: 'downstairs-stairwell', name: 'Stairwell', floor: 'lower', lightsOn: true, temp: 19.2, occupied: false },
  { id: 'entertainment-room', name: 'Entertainment', floor: 'lower', lightsOn: false, temp: 18.9, occupied: false },
  { id: 'downstairs-hallway', name: 'Lower hall', floor: 'lower', lightsOn: false, temp: 18.8, occupied: false },
  { id: 'downstairs-kitchen', name: 'Kitchenette', floor: 'lower', lightsOn: false, temp: 18.7, occupied: false },
  { id: 'downstairs-bedroom', name: 'Lower bedroom', floor: 'lower', lightsOn: false, temp: 18.5, occupied: false },
  { id: 'downstairs-bathroom', name: 'Lower bath', floor: 'lower', lightsOn: false, temp: 18.6, occupied: false },
  { id: 'garage', name: 'Garage', floor: 'main', lightsOn: false, temp: 9.4, occupied: false },
]

const hourMs = 3600_000
const dayStart = new Date().setHours(0, 0, 0, 0)

export function installMock(): () => void {
  const s = useStore.getState()
  s.patch('home', { rooms, alert: { id: 'garage-open', text: 'Garage door open 12 min', room: 'garage' } })
  s.patch('calendar', {
    events: [
      { id: 'e1', title: 'Standup', start: dayStart + 9.5 * hourMs, end: dayStart + 9.75 * hourMs },
      { id: 'e2', title: 'Design review · HELM', start: dayStart + 11 * hourMs, end: dayStart + 12 * hourMs, where: 'Meet' },
      { id: 'e3', title: 'Dentist', start: dayStart + 15.5 * hourMs, end: dayStart + 16.25 * hourMs, where: 'Bayview Dental' },
      { id: 'e4', title: 'Dinner · Hana & Tom', start: dayStart + 19 * hourMs, end: dayStart + 22 * hourMs, where: 'Home' },
    ],
  })
  s.patch('energy', {
    kw: 1.84,
    todayKwh: 14.2,
    solarKw: 0.0,
    history: Array.from({ length: 48 }, (_, i) => 0.6 + Math.abs(Math.sin(i / 5.3)) * 2.2 + (i > 34 && i < 40 ? 1.6 : 0)),
  })
  s.patch('news', {
    items: [
      { id: 'n1', title: 'Ontario sets 2027 target for grid-scale storage procurement', source: 'The Globe', at: Date.now() - 42 * 60000, url: '#' },
      { id: 'n2', title: 'Three.js r175 ships WebGPU renderer as default path', source: 'three.js', at: Date.now() - 2 * hourMs, url: '#' },
      { id: 'n3', title: 'Home Assistant 2026.12: new energy dashboard, matter 1.4', source: 'HA blog', at: Date.now() - 5 * hourMs, url: '#' },
      { id: 'n4', title: 'Snow squall watch for the GTA overnight', source: 'ECCC', at: Date.now() - 6 * hourMs, url: '#' },
    ],
  })
  s.patch('projects', {
    items: [
      { id: 'p1', name: 'HELM', status: 'active', next: 'Milestone 3 · shell' },
      { id: 'p2', name: 'Garage splat reshoot', status: 'blocked', next: 'Needs lights-off pass' },
      { id: 'p3', name: 'Basement bedroom', status: 'active', next: 'Order trim' },
      { id: 'p4', name: 'Tax prep', status: 'done', next: '' },
    ],
  })
  s.patch('media', {
    nowPlaying: null,
    items: [
      { id: 'm1', title: 'Promises · Floating Points', kind: 'album', progress: 0.3 },
      { id: 'm2', title: 'Acquired · Nvidia pt 3', kind: 'podcast', progress: 0.62 },
      { id: 'm3', title: 'Perfect Days', kind: 'film', progress: 0.0 },
    ],
  })

  let tick = 0
  const timer = window.setInterval(() => {
    tick++
    const st = useStore.getState()
    st.patch('clock', { now: Date.now() })
    if (tick % 3 === 0) {
      const kw = 1.4 + Math.abs(Math.sin(tick / 9)) * 1.1
      st.patch('energy', { kw, todayKwh: st.energy.todayKwh + kw / 1200 })
    }
    if (tick % 5 === 0) {
      st.patch('vehicle', { soc: Math.min(0.8, st.vehicle.soc + 0.001), charging: true })
    }
  }, 1000)
  return () => window.clearInterval(timer)
}
