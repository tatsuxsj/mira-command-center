import { useStore, selectActive } from '@/store'
import { byId } from '@/widgets/registry'

export function HudBar() {
  const active = useStore(selectActive)
  const now = useStore((s) => s.clock.now)
  const alert = useStore((s) => s.home.alerts[0] ?? null)
  const weather = useStore((s) => s.weather)
  const kw = useStore((s) => s.energy.kw)
  const soc = useStore((s) => s.vehicle.soc)
  const nextEvent = useStore((s) => [...s.calendar.events].sort((a, b) => a.start - b.start).find((e) => e.end > s.clock.now)?.title ?? null)

  const ticker = [
    `${weather.tempC}°C ${weather.condition}`,
    `${kw.toFixed(2)} kW`,
    `EV ${Math.round(soc * 100)}%`,
    nextEvent ? `next · ${nextEvent}` : 'calendar clear',
    alert ? alert.text : 'all systems nominal',
  ]

  return (
    <header className="hud">
      <div className="hud-left">
        <span className="wordmark">HELM</span>
        <span className="crumb mono">
          <span className="crumb-sep">/</span>
          {active ? byId[active].name : 'Landing'}
        </span>
      </div>
      <div className="ticker" aria-hidden>
        <div className="ticker-track">
          {[...ticker, ...ticker].map((x, i) => (
            <span key={i} className="mono">
              {x}
              <i>·</i>
            </span>
          ))}
        </div>
      </div>
      <div className="hud-right">
        {alert && (
          <button className="pill amber" onClick={() => useStore.getState().openWidget('home', alert.room)}>
            <i />
            {alert.text}
          </button>
        )}
        <time className="clock mono">{new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
      </div>
    </header>
  )
}
