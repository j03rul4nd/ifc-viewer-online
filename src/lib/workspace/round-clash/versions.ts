// ─── The clashes of a version against the ones of the version before ─────────
// Pure. A pair is its two elements, each followed by the trail of its own
// discipline: any of the two models may have changed, or both. "Solved" is the
// last answer left: both elements are in the files of this search, with a shape,
// the two models were crossed and meet, the same tolerance, no list was cut, and
// the pair is not among the crossings nor among the ones left out as normal.
//
// The run before is the last one with an earlier version of this discipline and
// none newer of the others, whoever asked for it (../decide/open looks for it).

import { officialOf } from '../projects/lines'
import type { ClashState, ClashTrend, ClashUnknownWhy } from '../decide/types'
import { parted, type Moved, type Seen, type Trail } from './follow'
import { cut } from './pairs'
import { signIn } from './place'
import type { ClashElement, ClashRun, RoundClash } from './types'

export interface RunCtx {
  /** What this search saw in its files (./store loadSeen). Without it nothing is said to be solved. */
  seen: Seen | null
  /** The same of the run before: to know that a crossing is new and not one that could not be seen. */
  seenBefore?: Seen | null
  /** By discipline (officialOf): the way of its elements from the version of the run before to the one of this run. None needed for a discipline that did not change version. */
  trails: ReadonlyMap<string, Trail>
}

const pairs = <T,>(m: Map<string, T[]>, k: string, v: T): void => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]) }
const mm = (v: number): number => Math.round(v * 1000) / 1000 + 0

export function compareRuns(before: ClashRun | null, now: ClashRun, ctx: RunCtx): ClashTrend {
  const counts: Record<ClashState, number> = { new: 0, same: 0, resolved: 0, gone: 0, unknown: 0 }
  if (!before) { counts.unknown = now.clashes.length; return { fromId: null, counts, now: now.clashes.map(() => ({ state: 'unknown', why: 'first-run' })), before: [] } }

  /** A discipline, and not a version: an option is crossed in the place of the current one. */
  const place = (r: ClashRun, d: number): string => officialOf(r.sides[d]?.stream ?? ''), two = (a: string, b: string): string => [a, b].sort().join('~')
  const sidesOf = (r: ClashRun): Map<string, { id: string; stream: string }> => new Map(r.sides.map((s) => [officialOf(s.stream), { id: s.deliveryId, stream: s.stream }]))
  const here = sidesOf(now), there = sidesOf(before), notNow = new Set(now.notChecked.map((x) => officialOf(x.side.stream))), notThen = new Set(before.notChecked.map((x) => officialOf(x.side.stream)))
  const apart = new Set((now.apart ?? []).map(([a, b]) => two(place(now, a), place(now, b))))
  const changed = (s: string): boolean => here.get(s)?.id !== there.get(s)?.id
  const file = (s: string): ReturnType<Seen['files']['get']> => ctx.seen?.files.get(here.get(s)?.stream ?? ''), old = (s: string): ReturnType<Seen['files']['get']> => ctx.seenBefore?.files.get(there.get(s)?.stream ?? '')
  const plain = (n: ReadonlySet<string> | undefined): Set<string> => new Set([...(n ?? [])].flatMap((p) => { const x = cut(p)?.map((e) => { const k = e.indexOf('|'); return `${officialOf(e.slice(0, k))}${e.slice(k)}` }); return x ? [two(x[0], x[1])] : [] }))
  const normalNow = plain(ctx.seen?.normal), normalThen = plain(ctx.seenBefore?.normal)

  /** That they do not cross any more is nobody's work. */
  const apartNow = (a: string, b: string): boolean => a !== b && parted(...([a, b].map((s) => (changed(s) ? ctx.trails.get(s)?.moved() : undefined)) as [Moved?, Moved?]))

  /** Somebody put one of the two in its place, or took that back: what went, or came, with it is nobody's work either. */
  const signOfSide = (r: ClashRun, s: string): string => signIn(r, r.sides.find((x) => officialOf(x.stream) === s)?.deliveryId ?? ''), placedSince = (a: string, b: string): boolean => a !== b && [a, b].some((s) => signOfSide(now, s) !== signOfSide(before, s))

  /** Its id in this run: its own while it is in the file, where the trail says when it is not. */
  const known = new Map<string, string>()
  const idNow = (s: string, g: string): string => {
    if (!changed(s)) return g
    const k = `${s}|${g}`, is = known.get(k) ?? (file(s)?.times.has(g) ? g : ctx.trails.get(s)?.now(g) ?? g)
    known.set(k, is)
    return is
  }
  // Without a GlobalId it is its name and its place, and only finds one that has not moved.
  const end = (s: string, e: ClashElement, g: string, c: RoundClash): string => `${s}|${g || `${e.n}@${c.at.map((x) => x.toFixed(2)).join()}`}`
  const keyNow = (c: RoundClash): string => two(end(place(now, c.a.d), c.a, c.a.g, c), end(place(now, c.b.d), c.b, c.b.g, c))
  const keyThen = (c: RoundClash): string => { const [p, q] = [place(before, c.a.d), place(before, c.b.d)]; return two(end(p, c.a, c.a.g && idNow(p, c.a.g), c), end(q, c.b, c.b.g && idNow(q, c.b.g), c)) }

  const found = new Map<string, number[]>()
  now.clashes.forEach((c, i) => pairs(found, keyNow(c), i))
  const was = new Map<number, number>(), missing: Array<{ i: number; key: string }> = []
  before.clashes.forEach((c, i) => { const key = keyThen(c), hit = found.get(key)?.shift(); if (hit === undefined) missing.push({ i, key }); else was.set(hit, i) })

  // ── What is not there any more ──
  const sameKind = (r: ClashRun, c: RoundClash): string => two(`${place(r, c.a.d)}|${c.a.c}`, `${place(r, c.b.d)}|${c.b.c}`), lost = new Set<string>(), untold: string[] = []
  const left = missing.map(({ i, key }): ClashTrend['before'][number] => {
    const c = before.clashes[i], ends = [c.a, c.b].map((e) => { const s = place(before, e.d); return { s, g: e.g, id: e.g && idNow(s, e.g) } })
    const no = (why: ClashUnknownWhy): ClashTrend['before'][number] => { if (why === 'not-recognised') lost.add(sameKind(before, c)); untold.push(key); return { i, state: 'unknown', why } }
    if (ends.some((e) => !e.g)) return no('not-recognised')
    // Deleted is certain even when the other model could not be opened.
    if (ends.some((e) => changed(e.s) && ctx.trails.get(e.s)?.gone(e.g) && !file(e.s)?.times.has(e.id))) return { i, state: 'gone' }
    for (const e of ends) if (!here.has(e.s)) return no(notNow.has(e.s) ? 'side-not-measured' : 'side-missing')
    // What was not kept cannot be said: it may be in the file or not, or cross as something normal.
    if (!ctx.seen) return no('not-recognised')
    if (ends.some((e) => (file(e.s)?.times.get(e.id) ?? 0) !== 1)) return no('not-recognised')
    // Two had that id in the search before: the one that is left may be the other.
    if (ends.some((e) => (old(e.s)?.times.get(e.g) ?? 1) !== 1)) return no('not-recognised')
    if (ends.some((e) => file(e.s)!.out?.has(e.id))) return no('side-not-measured')
    if (ends.some((e) => file(e.s)!.noShape.has(e.id))) return no('no-shape')
    if (normalNow.has(key)) return no('normal')
    if (apart.has(two(ends[0].s, ends[1].s))) return no('apart')
    if (apartNow(ends[0].s, ends[1].s) || placedSince(ends[0].s, ends[1].s)) return no('model-moved')
    if (ends.some((e) => e.id !== e.g && ctx.trails.get(e.s)?.guess(e.g))) return no('not-recognised')
    if (now.tolerance !== before.tolerance) return no('other-tolerance')
    return now.cut || before.cut ? no('list-cut') : { i, state: 'resolved' }
  })

  // ── What is there now ──
  const list = now.clashes.map((c, i): ClashTrend['now'][number] => {
    const k = was.get(i)
    if (k !== undefined) { const d = before.clashes[k].depth; return { state: 'same', was: k, ...(c.depth !== undefined && d !== undefined ? { deeper: mm(c.depth - d) } : {}) } }
    const no = (why: ClashUnknownWhy): ClashTrend['now'][number] => ({ state: 'unknown', why }), ends = [c.a, c.b].map((e) => ({ s: place(now, e.d), g: e.g }))
    for (const e of ends) if (!there.has(e.s)) return no(notThen.has(e.s) ? 'side-not-measured' : 'side-missing')
    if (now.tolerance !== before.tolerance) return no('other-tolerance')
    if (before.cut) return no('list-cut')
    if (ends.some((e) => e.g && old(e.s)?.out?.has(e.g))) return no('side-not-measured')
    if (ends.some((e) => e.g && old(e.s)?.noShape.has(e.g))) return no('no-shape')
    if (normalThen.has(keyNow(c))) return no('normal')
    // One that crossed the same way before could not be followed: this may be it.
    if (ends.some((e) => !e.g) || lost.has(sameKind(now, c))) return no('not-recognised')
    return placedSince(ends[0].s, ends[1].s) ? no('model-moved') : { state: 'new' }
  })
  for (const x of [...list, ...left]) counts[x.state]++
  return { fromId: before.id, counts, now: list, before: left, ...(untold.length ? { untold } : {}) }
}
