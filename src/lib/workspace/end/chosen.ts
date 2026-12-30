// ─── What somebody chose, while the folder is not made ───────────────────────
// Only what they said, and not what was ticked by itself: a document that comes
// later follows the rule of all, and one that is gone says nothing.

import { hash32 } from '../../clash/quality'
import { startsTicked } from './choose'
import { lineOf } from '../projects/lines'
import { streamOf } from '../projects/model'
import { KINDS, chosenIn, issuesOf, placed, type Job, type Kind } from './job'

export const PRIVATE = ['place', 'talk', 'notes', 'options'] as const
export type Private = (typeof PRIVATE)[number]
export interface Chosen {
  lang?: string; off: Kind[]
  /** Documents that they ticked and that they took off, by the start of their ids. */ on: string[]; no: string[]
  /** Of what only goes with a tick: what there was in it when it was ticked. */ told: Partial<Record<Private, string>>
  /** The day of the folder that was made with this: the next one starts like it, and that is said, because it can be for somebody else. */ made?: string
}
export const NOTHING: Chosen = { off: [], on: [], no: [], told: {} }

const texts = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
export function readChosen(v: unknown): Chosen {
  if (!v || typeof v !== 'object') return NOTHING
  const c = v as Partial<Chosen>, told = (c.told && typeof c.told === 'object' ? c.told : {}) as Record<string, unknown>
  return { ...(typeof c.lang === 'string' ? { lang: c.lang } : {}), ...(typeof c.made === 'string' ? { made: c.made } : {}), off: KINDS.filter((k) => texts(c.off).includes(k)), on: texts(c.on), no: texts(c.no), told: Object.fromEntries(PRIVATE.flatMap((k) => (typeof told[k] === 'string' ? [[k, told[k]]] : []))) }
}

const short = (id: string): string => id.slice(0, 16)
/** Ticked when nothing took its place, it is not ticked for the day when something does. */
const ticked = (id: string, job: Pick<Job, 'later'>): string => { const now = job.later.get(id)?.now; return now ? `${short(id)}>${short(now.id)}` : short(id) }
export function docsOf(job: Job, c: Chosen): Set<string> {
  const out = startsTicked(job), on = new Set(c.on), no = new Set(c.no)
  for (const { p } of job.documents) if (no.has(short(p.id))) out.delete(p.id); else if (on.has(ticked(p.id, job))) out.add(p.id)
  return out
}
export function withDocs(c: Chosen, job: Job, ids: readonly string[], go: boolean): Chosen {
  const its = new Set(ids.map(short)), on = c.on.filter((x) => !its.has(short(x))), no = c.no.filter((x) => !its.has(x))
  return { ...c, on: go ? [...on, ...ids.map((id) => ticked(id, job))] : on, no: go ? no : [...no, ...its] }
}

/** What a tick would let out now. A word written afterwards does not go with a tick of before. */
export function stampOf(job: Job, k: Private): string {
  const l = k === 'place' ? placed(job).map((x) => x.p.id) : k === 'talk' ? [...job.talk.values()].flatMap((s) => [...s]) : k === 'options' ? job.options.map((d) => `${d.id}|${lineOf(job.project, streamOf(d))?.end ? 'away' : 'open'}`).concat(chosenIn(job).map((x) => `${x.d.id}|chosen`)).concat(issuesOf(job).aside.map((i) => i.guid)) : job.project.deliveries.flatMap((d) => (d.note?.trim() ? [`${d.id}|${d.note}`] : []))
  return `${l.length}:${hash32(l.sort().join('\n')).toString(36)}`
}
