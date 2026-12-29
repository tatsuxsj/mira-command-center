import Parser from 'rss-parser'

/** Default feeds. Override with HELM_FEEDS="name|url,name|url". */
const DEFAULT_FEEDS: { name: string; url: string }[] = [
  { name: 'CBC Toronto', url: 'https://www.cbc.ca/webfeed/rss/rss-canada-toronto' },
  { name: 'The Verge', url: 'https://www.theverge.com/rss/index.xml' },
  { name: 'Ars Technica', url: 'https://feeds.arstechnica.com/arstechnica/index' },
  { name: 'Home Assistant', url: 'https://www.home-assistant.io/atom.xml' },
]

export interface NewsItem {
  id: string
  title: string
  source: string
  at: number
  url: string
}

const parser = new Parser({ timeout: 8000 })
let cache: { at: number; items: NewsItem[]; errors: string[] } | null = null
const TTL = 10 * 60_000

function feeds(): { name: string; url: string }[] {
  const env = process.env.HELM_FEEDS
  if (!env) return DEFAULT_FEEDS
  return env.split(',').map((pair) => {
    const [name, url] = pair.split('|')
    return { name: (name ?? url ?? '').trim(), url: (url ?? '').trim() }
  })
}

export async function getNews(force = false): Promise<{ items: NewsItem[]; errors: string[]; fetchedAt: number }> {
  if (!force && cache && Date.now() - cache.at < TTL) return { items: cache.items, errors: cache.errors, fetchedAt: cache.at }
  const errors: string[] = []
  const results = await Promise.all(
    feeds().map(async (f) => {
      try {
        const feed = await parser.parseURL(f.url)
        return (feed.items ?? []).slice(0, 8).map((it, i) => ({
          id: `${f.name}-${it.guid ?? it.link ?? i}`,
          title: (it.title ?? '').trim(),
          source: f.name,
          at: it.isoDate ? Date.parse(it.isoDate) : it.pubDate ? Date.parse(it.pubDate) : Date.now(),
          url: it.link ?? '#',
        }))
      } catch (e) {
        errors.push(`${f.name}: ${e instanceof Error ? e.message : String(e)}`)
        return []
      }
    }),
  )
  const items = results
    .flat()
    .filter((i) => i.title)
    .sort((a, b) => b.at - a.at)
    .slice(0, 30)
  cache = { at: Date.now(), items, errors }
  return { items, errors, fetchedAt: cache.at }
}
