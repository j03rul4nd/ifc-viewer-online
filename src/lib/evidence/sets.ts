// ─── The set that counted ────────────────────────────────────────────────────
// Pure. Two things that are not mixed: what was together on a day is worked out
// from the dates of the versions, and nobody has to save it; a set with a name
// is what somebody says that counted. It is frozen, with where each model was,
// and a new version does not change it.

import { localDayOf } from '../site/local-date'
import { officialStreams } from '../workspace/projects/lines'
import { inStream, streamOf, type Delivery, type Project } from '../workspace/projects/model'
import type { Placing } from './fit'
import { placingOf, signOf } from './positions'
import { valueOf, type Row } from './rows'

/** What `signOf` writes, as numbers: x and y of the zero of its file, height and turn. */
export type SidePlace = [x0: number, y0: number, dz: number, turnDeg: number]
export interface Side { stream: string; /** Null: this discipline had nothing that day. */ delivery: string | null; /** Null: where its file says. */ position: SidePlace | null }
/** `out`: somebody took it off the list. It is one more thing said of it, so it can be taken back and the set is still there. */
export interface FrozenSet { name: string; /** YYYY-MM-DD, of the calendar of who saved it. */ day: string; sides: Side[]; out?: boolean }
export interface KeptSet extends FrozenSet { id: string }

export const setRow = (id: string): string => `st:${id}`
const DAY = /^\d{4}-\d{2}-\d{2}$/
export const isDay = (s: unknown): s is string => typeof s === 'string' && DAY.test(s)

/** What was together at the end of that day: of each discipline and piece that counts, the last version that had come. */
export const setAt = (project: Project, day: string, dayOf: (iso: string) => string = localDayOf): Array<{ stream: string; d: Delivery | null }> =>
  officialStreams(project).map((stream) => ({ stream, d: inStream(project, stream).filter((d) => dayOf(d.at) <= day).pop() ?? null }))

/** What a photo of that day is looked at with: of each discipline the version that counted, and when none had come yet its first one, that is `late`. Without a day, the last ones. */
export const lookedWith = (project: Project, day: string | null): Array<{ d: Delivery; late: boolean }> =>
  setAt(project, day ?? '9999-12-31').flatMap(({ stream, d }) => { const one = d ?? inStream(project, stream)[0]; return one ? [{ d: one, late: !d }] : [] })

const sidePlace = (p: Placing | undefined): SidePlace | null => { const s = signOf(p); return s ? (s.split(',').map(Number) as SidePlace) : null }
export const cleanName = (s: string): string => s.trim().replace(/\s+/g, ' ').slice(0, 120)
/** `positions`: what is done to each discipline that day to put it in its place, by its chain. */
export const freeze = (project: Project, day: string, name: string, positions: ReadonlyMap<string, Placing>): FrozenSet =>
  ({ name: cleanName(name), day, sides: setAt(project, day).map(({ stream, d }) => ({ stream, delivery: d?.id ?? null, position: d ? sidePlace(positions.get(stream)) : null })) })
/** The moves of a set, as the 3D and the clashes ask for them. */
export const movesOf = (s: FrozenSet): Map<string, Placing> => new Map(s.sides.flatMap((x) => { const p = x.position && placingOf(x.position.join()); return p ? [[x.stream, p] as const] : [] }))

const isSide = (v: unknown): v is Side => { const s = v as Side; return !!s && typeof s === 'object' && typeof s.stream === 'string' && (s.delivery === null || typeof s.delivery === 'string') && (s.position === null || (Array.isArray(s.position) && s.position.length === 4 && s.position.every(Number.isFinite))) }
/** Half a set would be another set: one with something that is not understood is left out whole. */
function setOf(r: Row): (KeptSet & { at: string }) | null {
  try {
    const v = r.kind === 'set' && r.id.startsWith('st:') ? valueOf(r as unknown as Row<'set'>) : null
    return v && typeof v.name === 'string' && isDay(v.day) && Array.isArray(v.sides) && v.sides.every(isSide) && !v.out ? { id: r.id.slice(3), name: v.name, day: v.day, sides: v.sides, at: r.said.reduce((m, s) => (s.at < m ? s.at : m), r.said[0].at) } : null
  } catch { return null }
}
/** The ones on the list, newest day first; of one day, the last one saved first. */
export const readSets = (rows: readonly Row[]): KeptSet[] =>
  rows.flatMap((r) => setOf(r) ?? []).sort((a, b) => (a.day === b.day ? (a.at < b.at ? 1 : -1) : a.day < b.day ? 1 : -1)).map(({ at: _, ...s }) => s)

export interface SideNow {
  stream: string
  /** Null: nothing that day, or it is not in the project any more. */
  d: Delivery | null
  /** now: it is the last one. gone: its version is not in the project any more. none: there was nothing that day. */
  is: 'now' | 'behind' | 'gone' | 'none'
  /** How many versions came after it in its discipline. */
  behind: number
}
/** A set against the project of today. `missing`: disciplines of the project that the set knows nothing of. A set is never repaired by itself. */
export function standing(project: Project, set: FrozenSet): { sides: SideNow[]; missing: string[] } {
  const sides = set.sides.map(({ stream, delivery }): SideNow => {
    const d = project.deliveries.find((x) => x.id === delivery)
    if (!d) return { stream, d: null, is: delivery === null ? 'none' : 'gone', behind: 0 }
    const chain = inStream(project, streamOf(d)), behind = chain.length - 1 - chain.indexOf(d)
    return { stream, d, is: behind ? 'behind' : 'now', behind }
  })
  return { sides, missing: officialStreams(project).filter((s) => !set.sides.some((x) => x.stream === s)) }
}
