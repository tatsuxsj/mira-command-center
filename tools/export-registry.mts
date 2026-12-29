/**
 * Exports the widget registry as data for the server: ids, names, intents (as source), and
 * every action with its JSON schema. The server builds Claude's tool list from this file and
 * validates calls against it, so client and server agree by construction (D-009).
 *
 *   npm run registry      → data/registry.json
 */
import { writeFileSync } from 'node:fs'
import { zodToJsonSchema } from 'zod-to-json-schema'
import { widgets } from '../src/widgets/registry'

const out = {
  generated: new Date().toISOString(),
  widgets: widgets.map((w) => ({
    id: w.id,
    name: w.name,
    order: w.order,
    scenes: w.scenes,
    intents: (w.intents ?? []).map((re) => re.source),
    actions: Object.fromEntries(
      Object.entries(w.actions).map(([name, a]) => [
        name,
        {
          description: a.description,
          mutates: a.mutates ?? false,
          args: zodToJsonSchema(a.args, { $refStrategy: 'none', target: 'jsonSchema7' }),
        },
      ]),
    ),
  })),
}
writeFileSync('data/registry.json', JSON.stringify(out, null, 2) + '\n')
console.log(`registry: ${out.widgets.length} widgets, ${out.widgets.reduce((n, w) => n + Object.keys(w.actions).length, 0)} actions → data/registry.json`)
