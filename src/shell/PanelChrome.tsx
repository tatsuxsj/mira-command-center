import type { ReactNode } from 'react'

/** Shared panel internals: title row, section labels, stat tiles, list rows. Panels compose these. */
export function PanelHeader({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <header className="ph">
      <div>
        <h2 className="ph-title">{title}</h2>
        {sub && <div className="ph-sub mono">{sub}</div>}
      </div>
      {right && <div className="ph-right">{right}</div>}
    </header>
  )
}

export function Label({ children }: { children: ReactNode }) {
  return <div className="label">{children}</div>
}

export function Stat({ label, value, unit, tone }: { label: string; value: string; unit?: string; tone?: 'teal' | 'gold' | 'amber' }) {
  return (
    <div className={`stat ${tone ?? 'teal'}`}>
      <div className="stat-v mono">
        {value}
        {unit && <span className="stat-u">{unit}</span>}
      </div>
      <div className="stat-l">{label}</div>
    </div>
  )
}

export function Row({ left, right, sub, tone }: { left: ReactNode; right?: ReactNode; sub?: ReactNode; tone?: 'teal' | 'gold' | 'amber' | 'dim' }) {
  return (
    <div className={`row ${tone ?? ''}`}>
      <div className="row-main">
        <div className="row-l">{left}</div>
        {sub && <div className="row-sub">{sub}</div>}
      </div>
      {right !== undefined && <div className="row-r mono">{right}</div>}
    </div>
  )
}

export function Sparkline({ data, w = 220, h = 48, tone = 'teal' }: { data: number[]; w?: number; h?: number; tone?: 'teal' | 'gold' }) {
  if (data.length < 2) return null
  const max = Math.max(...data)
  const min = Math.min(...data)
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w
    const y = h - ((v - min) / (max - min || 1)) * (h - 4) - 2
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })
  const color = tone === 'gold' ? 'var(--gold)' : 'var(--teal)'
  return (
    <svg className="spark" width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth="1.5" />
      <polygon points={`0,${h} ${pts.join(' ')} ${w},${h}`} fill={color} opacity="0.12" />
    </svg>
  )
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="note mono">{children}</p>
}
