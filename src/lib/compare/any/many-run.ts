// ─── Several versions at once: of one model, or of a set of them ─────────────
// A column is a version of one model, or a day: what each model was on that day.
// Each model is compared only with its own versions, one after another, and what
// is known is told as it comes. docs/SEVERAL_AT_ONCE.md.

import { streamOf, type Delivery, type Project } from '../../workspace/projects/model'
import { cellOf, manySteps, NO_MODEL, type Against, type Cell, type Many, type ManyRow } from './many'
import { pairOf, type Pair } from './chain'
import { modelOf, UnreadError, type Unread } from './read'
import type { ModelSnapshot } from '../types'
import type { Version } from './version'

export interface Column { key: string; label: string; /** ISO. */ at?: string; /** By model (streamOf; '' with only one). Null: it was not there yet. */ of: Readonly<Record<string, Version | null>> }
export interface PartOf { stream: string; name: string }

export interface PartMany extends PartOf {
  /** The columns that were compared: where it is, and could be read. */
  cols: number[]
  many: Many | null
  /** It had not come yet. */
  missing: number[]
  unread: Array<{ col: number; v: Version; why: Unread }>
  /** The very same file in all its columns. */
  still: boolean
  /** The pieces of the only version there is. */
  only?: number
  /** Versions in between that nobody compared, with identifiers made again on the way. */
  gaps: string[]
  models: ReadonlyArray<ModelSnapshot>
}
export interface Row extends ManyRow { part: PartMany; /** A letter for each column, of the whole. */ whole: string }

const done = new Map<string, PartMany>()
const breathe = (): Promise<void> => new Promise((r) => { setTimeout(r, 0) })
const keyOf = (cols: readonly Column[], p: PartOf): string => [p.stream, ...cols.map((c) => c.of[p.stream]?.key ?? '-')].join('|')

export async function comparePart(cols: readonly Column[], part: PartOf, o: { onPct?: (key: string, pct: number) => void; signal?: AbortSignal } = {}): Promise<PartMany | null> {
  const k = keyOf(cols, part), had = done.get(k)
  if (had) return { ...had, name: part.name }
  const missing: number[] = [], unread: PartMany['unread'] = [], got: Array<{ col: number; v: Version; s: ModelSnapshot }> = []
  for (const [col, c] of cols.entries()) {
    const v = c.of[part.stream]
    if (!v) { missing.push(col); continue }
    // One after another: each one takes several times its size.
    try { got.push({ col, v, s: await modelOf(v, (n) => o.onPct?.(v.key, n)) }) } catch (e) {
      if ((e as Error)?.name === 'AbortError' || o.signal?.aborted) return null
      unread.push({ col, v, why: e instanceof UnreadError ? e.why : 'unreadable' })
    }
    if (o.signal?.aborted) return null
  }
  const gaps = new Set<string>(), ways = new Map<string, ReadonlyMap<string, string>>()
  // What the versions that are not on the table say of identifiers that were made again.
  for (let i = 0; i + 1 < got.length; i++) {
    const a = got[i].v, b = got[i + 1].v
    if (!a.of || !b.of || a.of.projectId !== b.of.projectId || a.key === b.key) continue
    const w = await import('../../workspace/round/free').then((m) => m.knownBetween(a.of!.projectId, a.of!.deliveryId, b.of!.deliveryId, (a.of!.n ?? 0) <= (b.of!.n ?? 0) ? got[i].s : got[i + 1].s)).catch(() => null)
    if (!w) continue
    if (w.known.size) ways.set(`${i}-${i + 1}`, w.from === a.of.deliveryId ? w.known : new Map([...w.known].map(([g, h]) => [h, g])))
    for (const m of w.missing) gaps.add(m)
  }
  let many: Many | null = null
  const still = got.length > 1 && got.every((x) => x.v.key === got[0].v.key)
  if (got.length > 1) {
    const g = manySteps(got.map((x) => x.s), (i, j, known) => pairOf(got[i].s, got[j].s, new Map([...known, ...(ways.get(`${i}-${j}`) ?? [])])), (i, j) => got[i].v.key === got[j].v.key)
    for (;;) { const r = g.next(); if (r.done) { many = r.value; break } await breathe(); if (o.signal?.aborted) return null }
  }
  const again = many && got.some((_, i) => i > 0 && many!.pair(i - 1, i)?.model.guidRegenerated)
  const { isPiece } = await import('../../workspace/round/parts')
  const out: PartMany = { ...part, cols: got.map((x) => x.col), many, missing, unread, still, gaps: again ? [...gaps] : [], models: got.map((x) => x.s), ...(got.length === 1 ? { only: got[0].s.elements.filter((e) => isPiece(e.ifcClass)).length } : {}) }
  // A failure is not kept: the file may be there the next time.
  if (!unread.length) { done.set(k, out); for (const old of done.keys()) { if (done.size <= 6) break; done.delete(old) } }
  return out
}

/** The letters of a row in all the columns. */
export const wholeOf = (p: PartMany, r: ManyRow, n: number): string => { const l = new Array<string>(n).fill(NO_MODEL); p.cols.forEach((c, i) => { l[c] = r.mark[i] }); return l.join('') }
export const rowsOf = (parts: readonly PartMany[], n: number): Row[] => parts.flatMap((p) => p.many?.rows.map((r): Row => ({ ...r, part: p, whole: wholeOf(p, r, n) })) ?? [])

const backwards = new WeakMap<Many, Map<string, Pair>>()
/** What a row says in a column, measured against another one. */
export function cellIn(r: Row, col: number, against: Against): Cell | { is: 'unread' } {
  const p = r.part, v = p.cols.indexOf(col)
  if (v < 0) return p.unread.some((x) => x.col === col) ? { is: 'unread' } : { is: 'no-model' }
  // The first, and the one before, of the ones where this model is.
  const b = typeof against === 'number' ? p.cols.indexOf(against) : against
  if (b === -1) return { is: 'no-model' }
  return cellOf(p.many!, r, v, b, (i, j) => {
    const m = backwards.get(p.many!) ?? new Map<string, Pair>(), k = `${i}-${j}`; backwards.set(p.many!, m)
    if (!m.has(k)) m.set(k, pairOf(p.models[i], p.models[j], new Map(p.many!.rows.concat(p.many!.left.shapeless, p.many!.left.unknown).flatMap((x) => (x.ids[i] && x.ids[j] && x.ids[i] !== x.ids[j] ? [[x.ids[i]!, x.ids[j]!] as const] : [])))))
    return m.get(k)!
  })
}

// ── A set of models, by days ─────────────────────────────────────────────────

/** What each model was on a day (YYYY-MM-DD, that day included): the last version that had come. */
export function onDay(p: Project, streams: readonly string[], day: string): Record<string, Delivery | null> {
  return Object.fromEntries(streams.map((s) => [s, p.deliveries.filter((d) => streamOf(d) === s && dayOf(d) <= day).pop() ?? null]))
}
const two = (n: number): string => String(n).padStart(2, '0')
/** The day it came, where the person is. */
export const dayOf = (d: Pick<Delivery, 'at'>): string => { const x = new Date(d.at); return `${x.getFullYear()}-${two(x.getMonth() + 1)}-${two(x.getDate())}` }
/** The days when something of these models came: nothing is different in between. */
export const daysWith = (p: Project, streams: readonly string[]): string[] => [...new Set(p.deliveries.filter((d) => streams.includes(streamOf(d))).map(dayOf))].sort()
/** When all came on one day the days say nothing: the first of each, the second… One with fewer goes on being its last one. */
export const turnsOf = (p: Project, streams: readonly string[]): number => Math.max(0, ...streams.map((s) => p.deliveries.filter((d) => streamOf(d) === s).length))
export const onTurn = (p: Project, streams: readonly string[], k: number): Record<string, Delivery | null> => Object.fromEntries(streams.map((s) => { const l = p.deliveries.filter((d) => streamOf(d) === s); return [s, l[Math.min(k, l.length - 1)] ?? null] }))
/**
 * Up to `most` days that say the most: the last one, and from it back each time
 * to the day when every model that had one before was still in it. One a week and
 * another each month: from set to set, all of them have moved.
 */
export function daysProposed(p: Project, streams: readonly string[], most: number): string[] {
  const days = daysWith(p, streams), out = days.slice(-1)
  while (out.length < most) {
    const now = onDay(p, streams, out[0]), came = streams.flatMap((s) => { const d = now[s]; return d && p.deliveries.some((x) => streamOf(x) === s && dayOf(x) < dayOf(d)) ? [dayOf(d)] : [] }).sort()[0], next = came ? days.filter((d) => d < came).pop() : undefined
    if (!next) break
    out.unshift(next)
  }
  return out.length > 1 ? out : days.slice(-most)
}

/** How much there is of a version: m³ of what could be measured, and by class. */
export interface Amount { n: number; m3: number; blind: number }
export function amountsOf(s: ModelSnapshot, isPiece: (c: string) => boolean): Map<string, Amount> {
  const by = new Map<string, Amount>(), wholes = new Set(s.elements.flatMap((e) => (e.partOf ?? []).filter((p) => p.relation === 'IFCRELAGGREGATES').map((p) => p.parentExpressId)))
  for (const e of s.elements) {
    if (!isPiece(e.ifcClass)) continue
    const c = e.ifcClass.toUpperCase().replace(/(STANDARDCASE|ELEMENTEDCASE)$/, ''), a = by.get(c) ?? { n: 0, m3: 0, blind: 0 }
    a.n++
    // A stair has its shape in its flights.
    if (e.geo?.v != null) a.m3 += e.geo.v - (e.geo.t ?? 0); else if (!wholes.has(e.expressId)) a.blind++
    by.set(c, a)
  }
  return by
}
