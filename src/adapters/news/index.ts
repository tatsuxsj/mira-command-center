import { useStore } from '@/store'

/** News comes from the server's merged RSS endpoint; refreshed every ten minutes. */
export function startNews(): () => void {
  let timer = 0
  const load = async () => {
    try {
      const res = await fetch('/api/news')
      if (!res.ok) throw new Error(String(res.status))
      const data = (await res.json()) as { items: { id: string; title: string; source: string; at: number; url: string }[]; errors: string[] }
      if (data.items.length) useStore.getState().patch('news', { items: data.items, source: 'rss', errors: data.errors })
      else useStore.getState().patch('news', { source: 'rss', errors: data.errors.length ? data.errors : ['no items'] })
    } catch (e) {
      useStore.getState().patch('news', { source: 'mock', errors: [`server unreachable: ${e instanceof Error ? e.message : e}`] })
    }
  }
  void load()
  timer = window.setInterval(load, 10 * 60_000)
  return () => window.clearInterval(timer)
}
