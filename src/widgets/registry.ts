import type { AnyWidget, WidgetId } from './contract'
import mira from './mira'
import home from './home'
import calendar from './calendar'
import energy from './energy'
import news from './news'
import vehicle from './vehicle'
import projects from './projects'
import media from './media'

/** The one list. Pod order, assistant tools, intent routing and scene permissions derive from it. */
export const widgets: readonly AnyWidget[] = [mira, home, calendar, energy, news, vehicle, projects, media].sort((a, b) => a.order - b.order)

export const byId = Object.fromEntries(widgets.map((w) => [w.id, w])) as Record<WidgetId, AnyWidget>

export const widgetIds = widgets.map((w) => w.id) as WidgetId[]
