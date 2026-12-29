import { lazy } from 'react'
import { z } from 'zod'
import { defineWidget } from '../contract'

type Stat = { turns: number; speaking: boolean }

function MiraMini({ stat, active }: { stat: Stat; active: boolean }) {
  return (
    <svg viewBox="0 0 56 56" className="pv">
      <circle cx="28" cy="28" r="20" fill="none" stroke="var(--teal)" strokeOpacity="0.5" strokeWidth="1" strokeDasharray="4 6" className="spin-slow" />
      <circle cx="28" cy="28" r="13" fill="none" stroke="var(--teal)" strokeOpacity="0.35" strokeWidth="1" />
      <circle cx="28" cy="28" r={stat.speaking ? 7 : 6} fill="var(--gold)" opacity={active || stat.speaking ? 1 : 0.85} className="breathe" />
    </svg>
  )
}

export default defineWidget<Stat>({
  id: 'mira',
  name: 'Mira',
  order: 0,
  pod: {
    selectStat: (s) => ({ turns: s.assistant.thread.length, speaking: s.assistant.speaking !== null }),
    formatStat: (st) => (st.speaking ? 'speaking' : st.turns ? `${st.turns} msgs` : 'ready'),
    Visual: MiraMini,
  },
  Panel: lazy(() => import('./MiraPanel')),
  scenes: ['idle'],
  actions: {
    clear_thread: {
      description: 'Clear the conversation',
      args: z.object({}),
      run: async () => ({ ok: true, summary: 'Thread cleared' }),
    },
  },
  intents: [/\b(mira|hey|hello|hi|thanks|who are you|what can you)\b/i],
})
