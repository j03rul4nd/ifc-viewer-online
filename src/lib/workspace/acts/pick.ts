// What every act does first: the things, people and days it was given, as they
// are here. One that is not clear stops all of it, before anything is written.

import { ME, type Entry } from '../work/work-all'
import { personIn, projectIn, thingOf } from './find'
import { no, type Desk, type Done, type World } from './types'

/** Thrown inside of an act and given back as its answer by `run` (./run). */
export class Stop { constructor(readonly why: Done) {} }
export const stop = (...a: Parameters<typeof no>): never => { throw new Stop(no(...a)) }

export function one(w: World, said: string, field = 'thing'): Entry {
  const x = thingOf(w, said)
  return x.is === 'one' ? x.e : x.is === 'several' ? stop('which', field, said, x.list.map((e) => e.key)) : stop('none', field, said, x.near.map((e) => e.key))
}
export const some = (w: World, said: readonly string[], field = 'things'): Entry[] => { if (!said.length) stop('needs', field); return [...new Map(said.map((s) => { const e = one(w, s, field); return [e.key, e] })).values()] }
export function people(w: World, said: readonly string[], field = 'who'): string[] {
  return [...new Set(said.map((s) => { const x = personIn(w, s); return x.is === 'one' ? x.id : x.is === 'several' ? stop('which', field, s, x.list.map(w.name)) : /^\+/.test(s) ? s.slice(1).trim() : stop('none', field, s, x.near.map(w.name)) }))]
}
export function project(w: World, said: string, field = 'project'): string {
  const x = projectIn(w, said); return x.is === 'one' ? x.id : x.is === 'several' ? stop('which', field, said, x.list) : stop('none', field, said, x.near)
}
export const day = (s: string, field = 'day'): string => (s === '' || (/^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s) ? s : stop('none', field, s))
/** Its name for what other people read. */
export const named = (d: Desk, id: string): string => (id === ME ? d.me : id)
export const pathOf = (e: Pick<Entry, 'key'>): string => `work?view=list&mine=0&open=${encodeURIComponent(e.key)}`
