// The list of all of them, one way to do any, and what each needs written as a
// JSON Schema, for whoever calls them from outside.

import { GIVEN_ACTS } from './acts-given'
import { LOOK_ACTS } from './acts-look'
import { WORK_ACTS } from './acts-work'
import { Stop } from './pick'
import { no, type Act, type Desk, type Done, type Field, type World } from './types'

export const ACTS: readonly Act[] = [...LOOK_ACTS, ...WORK_ACTS, ...GIVEN_ACTS]
export const actOf = (name: string): Act | undefined => ACTS.find((a) => a.name === name)

const LISTS = new Set(['things', 'people', 'texts'])
/** What came is what it asks for. Null: it is. If not, the field. */
function wrong(a: Act, input: Record<string, unknown>): string | null {
  for (const [k, f] of Object.entries(a.needs)) {
    const v = input[k]
    if (v === undefined || v === null) { if (f.optional) continue; return k }
    const ok = LISTS.has(f.type) ? Array.isArray(v) && v.every((x) => typeof x === 'string') : f.type === 'points' ? Array.isArray(v) && v.every((x) => typeof x?.text === 'string' && typeof x?.proof === 'string') : f.type === 'number' ? typeof v === 'number' && Number.isFinite(v) : f.type === 'yes' ? typeof v === 'boolean' : f.type === 'one' ? f.of.includes(v as string) : typeof v === 'string'
    if (!ok) return k
  }
  // A field that nobody asks for is something that would be left undone in silence.
  return Object.keys(input).find((k) => input[k] !== undefined && !(k in a.needs)) ?? null
}
/** Looks at what was asked, at who may, and does it. `w`: what was read a moment ago, so that what was said is what is done. */
export async function run(name: string, input: Record<string, unknown>, d: Desk, w?: World): Promise<Done> {
  const a = actOf(name); if (!a) return no('none', 'name', name)
  if (!d.may(a.may)) return no('may')
  if (d.agent && a.person) return no('person')
  const bad = wrong(a, input); if (bad) return no('needs', bad)
  try { return await a.run(input as never, d, w ?? await d.read()) } catch (e) { if (e instanceof Stop) return e.why; throw e }
}

const typeOf = (f: Field): object => {
  if (LISTS.has(f.type)) return { type: 'array', items: { type: 'string' } }
  if (f.type === 'points') return { type: 'array', items: { type: 'object', properties: { text: { type: 'string' }, ok: { type: 'boolean' }, proof: { type: 'string' } }, required: ['text', 'ok', 'proof'], additionalProperties: false } }
  return f.type === 'number' ? { type: 'number' } : f.type === 'yes' ? { type: 'boolean' } : f.type === 'one' ? { type: 'string', enum: [...f.of] } : f.type === 'day' ? { type: 'string', pattern: '^(\\d{4}-\\d{2}-\\d{2})?$' } : { type: 'string' }
}
export const schemaOf = (a: Act): object => ({ type: 'object', properties: Object.fromEntries(Object.entries(a.needs).map(([k, f]) => [k, { ...typeOf(f), description: f.says }])), required: Object.entries(a.needs).filter(([, f]) => !f.optional).map(([k]) => k), additionalProperties: false })
/** As a tool: what it is, what it needs and whether it only looks. */
export const toolOf = (a: Act): { name: string; description: string; inputSchema: object; annotations: { readOnlyHint: boolean; destructiveHint: boolean } } => ({ name: a.name, description: a.says, inputSchema: schemaOf(a), annotations: { readOnlyHint: a.does === 'look' || a.does === 'open', destructiveHint: a.does === 'delete' } })
