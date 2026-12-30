// ─── The same field, changed by two at once ──────────────────────────────────
// Joining two copies keeps everything that is added; of a field with one value
// it can keep only one. What each thing had the last time that both agreed is
// remembered in short, so it is known when both have changed it since: the one
// that arrives second is asked, with both values, and nothing goes away in silence.

import type { Issue } from '../issues/model'
import { deliveryValues } from '../projects/check-join'
import type { Project } from '../projects/model'
import type { WorkItem } from '../work/model'

export type FieldName = 'title' | 'text' | 'due' | 'state' | 'who' | 'priority'
const FIELDS: readonly FieldName[] = ['title', 'text', 'due', 'state', 'who', 'priority']
/** What else is of one value: it is not asked about, and what only one changed is not lost either. New ones go at the end: they are kept by their place. */
const MORE = { i: ['labels', 'project', 'type', 'models'], t: ['whom', 'labels', 'project', 'list', 'links', 'job'], p: ['name', 'client', 'discipline', 'check', 'minScore', 'archived', 'onDelivery', 'prices'], d: ['check', 'note'] } as const
export type Kept = FieldName | (typeof MORE)['i' | 't' | 'p' | 'd'][number]
const order = (thing: string): readonly Kept[] => (thing[0] === 'p' || thing[0] === 'd' ? MORE[thing[0]] : [...FIELDS, ...MORE[thing[0] as 'i' | 't'] ?? []])
/** By thing (`i|guid`, `t|when it was written`, `p|id`, `d|id` of a version), its values. */
export type Values = Map<string, Partial<Record<Kept, string>>>
/** The same in short: a hash by field, in their order. */
export type Short = Record<string, string>
export interface Twice {
  /** `i|guid` or `t|created`. */
  thing: string; field: FieldName; mine: string; theirs: string
  /** Who changed it to `theirs`. '' when it cannot be told apart. */
  by: string; at: string
  /** What was written here when it was asked, if it has been written over since without answering, and when that was. */
  first?: string; from?: string
  /** Of a text: what it said before both of them, when both went on from it. */
  base?: string
}

const text = (x: unknown): string => (x === undefined || x === null ? '' : JSON.stringify(x))
export const issueValues = (i: Issue): Partial<Record<Kept, string>> => ({ title: i.title, text: i.description.trim(), due: i.due ?? '', state: i.status, who: i.assignee, priority: i.priority, labels: text(i.labels?.length ? i.labels : undefined), project: i.projectId ?? '', type: i.type ?? '', models: text([i.model, i.models].some(Boolean) ? [i.model ?? null, i.models ?? null] : undefined) })
/** `me`: how the person of that copy is called, who in it is only "m1". */
export const workValues = (w: WorkItem, me: string): Partial<Record<Kept, string>> => ({ title: w.title, text: w.body.trim(), due: w.due ?? '', state: w.state, priority: w.priority, whom: text(w.assignees.map((x) => (x === 'm1' ? me : x).trim().toLowerCase()).sort()), labels: text(w.labels), project: w.projectId ?? '', list: text(w.checklist), links: text(w.links), job: text(w.job) })
export const projectValues = (p: Project): Partial<Record<Kept, string>> => Object.fromEntries(MORE.p.map((k) => [k, text(p[k])]))
/** Of one project. Whoever has a task is joined by its history, one by one: nobody is asked about it. */
export function valuesOf(issues: readonly Issue[], work: readonly WorkItem[], me = '', projects: readonly Project[] = []): Values {
  const out: Values = new Map()
  for (const i of issues) out.set(`i|${i.guid}`, issueValues(i))
  for (const w of work) out.set(`t|${w.created}`, workValues(w, me))
  for (const p of projects) { out.set(`p|${p.id}`, projectValues(p)); for (const d of p.deliveries ?? []) out.set(`d|${d.id}`, deliveryValues(d)) }
  return out
}
export const short = (s: string): string => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0; return h.toString(36) }
export const shortOf = (v: Values): Short => Object.fromEntries([...v].map(([k, f]) => [k, order(k).map((n) => (f[n] === undefined ? '' : short(f[n]!))).join('.')]))

/**
 * Of two copies of one thing, what each field was the last time that both agreed: who changed it is known without
 * looking at any clock, and two computers never have the same hour. 'mine' and 'theirs': only that one changed it.
 * 'both': it is asked. Null: nobody remembers, and the hour that each one wrote it decides.
 */
export type Agreed = (thing: string, mine: Partial<Record<Kept, string>>, theirs: Partial<Record<Kept, string>>) => (field: Kept) => 'mine' | 'theirs' | 'both' | null
export function agreedOn(was: Short | undefined, onBoth?: (thing: string, field: FieldName, mine: string, theirs: string) => void, /** What this browser sent without hearing the answer. */ sent?: Short): Agreed | undefined {
  if (!was) return undefined
  return (thing, m, t) => {
    const b = was[thing]?.split('.'), own = sent?.[thing]?.split('.'), l = order(thing)
    return (field) => {
      const x = m[field], y = t[field], had = b?.[l.indexOf(field)]
      if (x === undefined || y === undefined || !had) return null
      if (x === y || short(y) === had || short(y) === own?.[l.indexOf(field)]) return 'mine'
      if (short(x) === had) return 'theirs'
      if ((FIELDS as readonly string[]).includes(field)) onBoth?.(thing, field as FieldName, x, y)
      return 'both'
    }
  }
}
/** What of a thing is not as the last time that both agreed. */
export const changedSince = (was: Short, thing: string, v: Partial<Record<Kept, string>>): Set<Kept> => { const b = was[thing]?.split('.'); return new Set(b ? order(thing).filter((f, k) => v[f] !== undefined && !!b[k] && short(v[f]!) !== b[k]) : []) }
/** Something here is not as in the other copy: it has to be sent. */
export const differs = (mine: Values, theirs: Values): boolean => [...mine].some(([k, v]) => { const t = theirs.get(k); return !t || order(k).some((f) => v[f] !== undefined && v[f] !== t[f]) })

/** `was`: what both had. Without it (the first time that this browser joins them) nothing is asked. */
export function twiceIn(was: Short | undefined, mine: Values, theirs: Values, who: (thing: string, field: FieldName) => string, at: string, sent?: Short): Twice[] {
  const out: Twice[] = []
  const agreed = agreedOn(was, (thing, field, x, y) => { out.push({ thing, field, mine: x, theirs: y, by: who(thing, field), at }) }, sent)
  if (agreed) for (const [thing, t] of theirs) { const m = thing[0] === 'p' || thing[0] === 'd' ? undefined : mine.get(thing); if (m) { const of = agreed(thing, m, t); FIELDS.forEach(of) } }
  return out
}
const firstOf = (x: Twice): Pick<Twice, 'first' | 'from'> => ({ first: x.first ?? x.mine, from: x.from ?? x.at })
/**
 * The ones that still have to be answered. Somebody who goes on writing has not answered: with a third value the
 * question stays, about what is written now. `whose`: who can have put it there.
 */
export const stillTwice = (l: readonly Twice[], now: Values, whose: 'mine' | 'theirs' = 'theirs'): Twice[] => l.flatMap((x) => {
  const v = now.get(x.thing)?.[x.field]; if (v === undefined) return []
  if (v === x.mine || v === x.theirs) return [x]
  const next = { ...x, ...(whose === 'mine' ? firstOf(x) : {}), [whose]: v }; return next.mine === next.theirs ? [] : [next]
})
/** One for each field, the last. What was written here in the one of before goes with it: nobody has answered it. */
export const joinTwice = (had: readonly Twice[], more: readonly Twice[]): Twice[] => { const m = new Map(had.map((x) => [`${x.thing}|${x.field}`, x])); for (const x of more) { const k = `${x.thing}|${x.field}`, old = m.get(k); m.set(k, old && (old.first ?? old.mine) !== x.mine ? { ...x, ...firstOf(old) } : x) } return [...m.values()].slice(-100) }
