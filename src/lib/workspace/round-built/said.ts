// ─── What somebody said is built ─────────────────────────────────────────────
// One row for each thing said (docs/SITE_EVIDENCE.md, "The memory of the site",
// part 2). Never written over: of each piece the last day counts, and of one day
// the last word. Nothing said is "nobody has said", and not "not done". Pure,
// but for `sayBuilt`.

import { localDate } from '../../site/local-date'
import { tellRows, valueOf, type Row, type Telling } from '../../evidence/rows'

export type BuiltState = 'done' | 'part' | 'none'
export const BUILT_STATES: readonly BuiltState[] = ['done', 'part', 'none']

export interface BuiltSaid {
  state: BuiltState
  /** GlobalIds, as they are in `d`. */
  ids: string[]
  /** The version it was said on, and its discipline. */
  d: string
  s: string
  /** The day it was so on the site, yyyy-mm-dd: not the one it was written. */
  day: string
  /** Photos or scans that show it. */
  proof?: string[]
  note?: string
  /**
   * Said by mistake, and it does not count: of some rows, some of their pieces.
   * A row with it says nothing else, and it is taken back like any other.
   */
  off?: ReadonlyArray<{ row: string; ids: readonly string[] }>
}
/** One thing said, with who and when. */
export interface BuiltLine extends BuiltSaid { row: string; at: string; by: string }
/** What counts of one piece. `g`: its id in the version it was said on. */
export interface BuiltOne extends Omit<BuiltLine, 'ids' | 'off'> {
  g: string
  /** The first day it was already like this, and who said so: built on the 9th and seen built on the 26th is built since the 9th. */
  since: { day: string; by: string; /** When that was written down. */ at?: string }
  /** When somebody first wrote down that it is so: a report made before did not have it. */
  first?: string
  /** What had been said before, when it was another thing: what was done and is not says so. */
  before?: { state: BuiltState; day: string; by: string }
  /** The rows that say so, with its id in each: what goes if somebody said it by mistake. */
  told: ReadonlyArray<{ row: string; g: string }>
}

const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v))
/** Pieces of one row: a whole building said in one go goes in several, taken back together. */
export const MAX_IDS = 5000

/** What was said and nobody took back. One that this version cannot read is left out, and stays where it is. */
export function builtLines(rows: readonly Row[]): BuiltLine[] {
  const out: BuiltLine[] = [], off = new Map<string, Set<string>>()
  for (const r of rows) {
    if (r.kind !== 'built') continue
    const v = valueOf(r as Row<'built'>), last = [...r.said].filter((l) => !l.undone).sort((a, b) => (a.at < b.at ? -1 : 1)).pop()
    if (v && last && Array.isArray(v.off)) { for (const o of v.off) { const had = off.get(o.row) ?? new Set<string>(); for (const g of o.ids ?? []) had.add(g); off.set(o.row, had) } continue }
    if (!v || !last || !BUILT_STATES.includes(v.state!) || !isDay(v.day) || typeof v.d !== 'string' || typeof v.s !== 'string' || !Array.isArray(v.ids)) continue
    const ids = v.ids.filter((g) => typeof g === 'string' && !!g)
    if (ids.length) out.push({ state: v.state!, ids, d: v.d, s: v.s, day: v.day, ...(v.proof?.length ? { proof: v.proof } : {}), ...(v.note ? { note: v.note } : {}), row: r.id, at: last.at, by: last.by })
  }
  return !off.size ? out : out.flatMap((l) => { const no = off.get(l.row), ids = no ? l.ids.filter((g) => !no.has(g)) : l.ids; return ids.length ? [{ ...l, ids }] : [] })
}

/**
 * Of each piece, what counts today. `now`: what a piece of that version is called
 * where it is being looked at; null when nobody can say, and it goes in `lost`.
 */
export function builtOf(lines: readonly BuiltLine[], now: (d: string, g: string) => string | null = (_, g) => g): { of: Map<string, BuiltOne>; lost: BuiltOne[] } {
  const of = new Map<string, BuiltOne>(), gone = new Map<string, BuiltOne>()
  // In the order it was so on the site; of one day, in the order it was said.
  for (const { ids, off: _, ...l } of [...lines].sort((a, b) => (a.day !== b.day ? (a.day < b.day ? -1 : 1) : a.at < b.at ? -1 : a.at > b.at ? 1 : 0))) for (const g of ids) {
    const x = now(l.d, g), into = x === null ? gone : of, k = x ?? g, had = into.get(k), same = had?.state === l.state ? had : null
    const proof = [...new Set([...(l.proof ?? []), ...(same?.proof ?? [])])]
    const old = had && !same && had.state !== l.state ? { state: had.state, day: had.since.day, by: had.since.by } : same?.before
    into.set(k, { ...l, ...(old ? { before: old } : {}), ...(proof.length ? { proof } : {}), g, since: same?.since ?? { day: l.day, by: l.by, at: l.at }, first: same?.first && same.first < l.at ? same.first : l.at, told: [...(same?.told ?? []), { row: l.row, g }] })
  }
  return { of, lost: [...gone.values()] }
}

export const isBuilt = (o: Pick<BuiltOne, 'state'> | undefined): boolean => o?.state === 'done' || o?.state === 'part'

/** The id that takes it back (`untellRows`), or null: nothing was saved. */
export async function sayBuilt(projectId: string, by: string, said: BuiltSaid | readonly BuiltSaid[]): Promise<string | null> {
  const parts: Telling<'built'>[] = []
  for (const x of Array.isArray(said) ? said as readonly BuiltSaid[] : [said as BuiltSaid]) {
    const ids = [...new Set(x.ids)]
    // Nobody has seen what is built on a day that has not come.
    if (!ids.length || !isDay(x.day) || x.day > localDate()) return null
    for (let i = 0; i < ids.length; i += MAX_IDS) parts.push({ id: `bu:${crypto.randomUUID()}`, kind: 'built', set: { ...x, ids: ids.slice(i, i + MAX_IDS) } })
  }
  return !parts.length ? null : tellRows(projectId, by, 'person', parts)
}

/** What was said of these pieces, by mistake, stops counting: what they were before it counts again. The id that takes this back, or null. */
export async function dropBuilt(projectId: string, by: string, its: readonly Pick<BuiltOne, 'told'>[]): Promise<string | null> {
  const rows = new Map<string, Set<string>>()
  for (const o of its) for (const { row, g } of o.told) { const had = rows.get(row); if (had) had.add(g); else rows.set(row, new Set([g])) }
  return !rows.size ? null : tellRows(projectId, by, 'person', [{ id: `bu:${crypto.randomUUID()}`, kind: 'built', set: { off: [...rows].map(([row, ids]) => ({ row, ids: [...ids] })) } }])
}
