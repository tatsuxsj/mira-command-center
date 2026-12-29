import { HomeAssistantAdapter } from './homeAssistant'
import { MockHomeAdapter } from './mock'
import type { HomeAdapter } from './types'

/** VITE_HOME_ADAPTER=ha with VITE_HA_URL and VITE_HA_TOKEN selects Home Assistant; anything else is the mock. */
function pick(): HomeAdapter {
  const env = ((import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {}) as Record<string, string | undefined>
  if (env.VITE_HOME_ADAPTER === 'ha' && env.VITE_HA_URL && env.VITE_HA_TOKEN) {
    return new HomeAssistantAdapter(env.VITE_HA_URL, env.VITE_HA_TOKEN)
  }
  return new MockHomeAdapter()
}

export const homeAdapter: HomeAdapter = pick()
export * from './types'
export { rooms, roomById, roomCenter, roomBounds, houseBounds, levels, interiorRooms, deviceById, lot } from './rooms'
