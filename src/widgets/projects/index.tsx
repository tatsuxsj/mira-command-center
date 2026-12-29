import { lazy } from 'react'
import { z } from 'zod'
import { defineWidget } from '../contract'

type Stat = { active: number; blocked: number }

function KanbanMini({ stat, active }: { stat: Stat; active: boolean }) {
  return (
    <svg viewBox="0 0 56 56" className="pv">
      {[0, 1, 2].map((c) => (
        <g key={c} transform={`translate(${9 + c * 14} 12)`}>
          <rect x="0" y="0" width="10" height="32" rx="2" fill="none" stroke={active ? 'var(--gold)' : 'var(--teal)'} strokeOpacity="0.35" />
          {Array.from({ length: c === 0 ? stat.active : c === 1 ? stat.blocked : 1 }).map((_, i) => (
            <rect key={i} x="2" y={3 + i * 7} width="6" height="4" rx="1" fill={c === 1 ? 'var(--amber)' : 'var(--teal)'} opacity={c === 1 ? 0.9 : 0.6} />
          ))}
        </g>
      ))}
    </svg>
  )
}

export default defineWidget<Stat>({
  id: 'projects',
  name: 'Projects',
  order: 6,
  pod: {
    selectStat: (s) => ({ active: s.projects.items.filter((p) => p.status === 'active').length, blocked: s.projects.items.filter((p) => p.status === 'blocked').length }),
    formatStat: (st) => `${st.active} active`,
    Visual: KanbanMini,
  },
  Panel: lazy(() => import('./ProjectsPanel')),
  scenes: ['idle'],
  actions: {
    list_projects: { description: 'List active projects', args: z.object({}), run: async () => ({ ok: true, summary: 'Listed' }) },
  },
  intents: [/\b(project|task|todo|backlog|blocked|working on)\b/i],
})
