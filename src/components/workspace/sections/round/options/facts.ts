// What the page to decide says of an option against the version that counts.
// Pure. A number is of what could be measured; what could not goes beside it
// with its reason, and is never a zero.

import type { ClashElement, ClashRun, ClashSide } from '../../../../../lib/workspace/round-clash/types'
import { isOption, type Figures } from '../../../../../lib/workspace/projects/lines'
import { problemsIn, streamOf, type Delivery, type Project } from '../../../../../lib/workspace/projects/model'
import { roundCost } from '../../../../../lib/workspace/round/cost'
import type { CompareFailure, Round, RoundChange, RoundItem, UnknownWhy } from '../../../../../lib/workspace/round/types'
import { looseSides } from '../../../../../lib/workspace/round-clash/place'
import { scopeRun } from '../../../../../lib/workspace/decide/scope'
import { short } from '../../../../../lib/covers/keys'
import type { Marked } from '../../../../../lib/covers/recipes'
import type { Mark } from '../../../../../lib/covers/shoot'
import { isPiece } from '../../../../../lib/workspace/round/parts'
import { changesIn, complete, isBuilt } from '../view'
import { affectedBy, toldOf, whatOf } from '../clash/affected'
import { kindKey } from '../viewer/clash-strings'
import { verdictOf, type Verdict } from '../clash/view'

/** One wall of a curtain wall is called as the next one: it is seldom a fault, and there can be thousands. As in the page of a version, they are counted apart. */
const NAMES = 'RULE_DUPLICATE_NAME'
export interface Problems { /** Repeated names that it has: they are in none of the other numbers. */ names: number; /** It has them, and the current version does not. */ only: number; both: number; /** The current version has them, and it does not. Nobody "fixed" them: they are two solutions. */ without: number; unknown: number; why?: UnknownWhy }
export function problemsOf(r: Round): Problems {
  const whys = r.items.flatMap((i) => (i.state === 'unknown' && i.why && i.rule !== NAMES ? [i.why] : []))
  // Of a list that was cut it is not known how many are names.
  const n = (...of: RoundItem['state'][]): number => (r.cut ? 0 : r.items.filter((i) => i.rule === NAMES && of.includes(i.state)).length)
  return { names: n('new', 'same', 'unknown'), only: r.counts.new - n('new'), both: r.counts.same - n('same'), without: r.counts.fixed + r.counts.gone - n('fixed', 'gone'), unknown: r.counts.unknown - n('unknown'), ...(whys.length ? { why: whys[0] } : {}) }
}
/** The same of one alone. `cut`: of the ones beside it the names could not be counted apart, and all have to count the same. */
export function problemsAlone(d: Delivery, cut = false): { n: number; names: number } { const names = cut ? 0 : Math.min(d.byRule?.[NAMES] ?? 0, d.total); return { n: problemsIn(d) - names, names } }
/** Of the ones nobody can compare, the ones that it has; the rest are of the current version. */
export const unknownOf = (d: Delivery, r: Round): { own: number; other: number } => { const p = problemsOf(r), own = Math.min(p.unknown, Math.max(0, problemsAlone(d, r.cut).n - p.only - p.both)); return { own, other: p.unknown - own } }
/** The same problem in the current version, seen from any option. Null: it is a line that speaks of many, and which ones they are is not known. */
const inCurrent = (i: RoundItem): string | null => (i.count ? null : JSON.stringify([i.rule, i.el?.was ?? i.el?.g ?? '', i.el ? '' : i.m, i.q ?? '']))
/** How many problems are in the current version and in every option: choosing does not change them. Null when it cannot be said. */
export function inAll(rounds: readonly Round[]): number | null {
  if (!rounds.length || rounds.some((r) => r.cut || r.model.failure || r.counts.unknown > 0)) return null
  if (rounds.length === 1) return problemsOf(rounds[0]).both
  const sets = rounds.map((r) => r.items.filter((i) => i.state === 'same' && i.rule !== NAMES).map(inCurrent))
  if (sets.some((s) => s.includes(null))) return null
  const rest = sets.slice(1).map((s) => new Set(s))
  return new Set(sets[0].filter((k) => rest.every((s) => s.has(k)))).size
}

export type Pieces = { known: false; why: Exclude<CompareFailure, null>; /** The file that is missing is its own, and not the one of the current version. */ own: boolean } | { known: true; /** The ones that are seen: another place, another shape, one more or one fewer. */ n: number; /** Only their data changed. */ data: number; /** Openings, storeys and connections: not pieces that somebody builds, so they are in no other number. */ rest: number; /** Not all are listed: there are at least these. */ least: boolean; added: number; removed: number; /** All of it was compared. */ all: boolean; /** Of the two files, the ones that nobody can say which one of the other they are. */ lost?: number; moved?: number; /** Degrees. */ turned?: number }
export function piecesOf(r: Round): Pieces {
  const f = r.model.failure
  if (f) return { known: false, why: f, own: r.model.detail === 'this' }
  const l = r.model.changes.filter((c) => isPiece(c.el.c)), seen = l.filter((c) => markOf(c)), of = (m: Mark): number => l.filter((c) => markOf(c) === m).length
  return { known: true, n: seen.length, data: l.length - seen.length, rest: r.model.changes.length - l.length, least: r.model.changes.length < changesIn(r), added: of('added'), removed: of('removed'), all: complete(r) && !r.model.turn && !r.model.scale, ...((x) => (x ? { lost: x.before + x.after } : {}))(r.model.notCompared.notRecognised), ...(r.model.turn ? { turned: Math.abs(r.model.turn) } : {}), ...(r.model.originShift ? { moved: Math.hypot(...r.model.originShift) } : {}) }
}

/** In the order in which they are said. */
export const MARKS: readonly Mark[] = ['added', 'removed', 'moved', 'reshaped']
/** Of a piece that changed in more than one thing, the one that is seen. Null: only its data changed, and a picture has nothing to show. */
export const markOf = (c: RoundChange): Mark | null => (isBuilt(c) ? MARKS.find((m) => m === c.kind) ?? MARKS.find((m) => c.kinds.includes(m)) ?? null : null)
/** How many of each, the ones that a picture cannot show too: the same number as in the list. Null: not all are listed. */
export const marksIn = (r: Round): Partial<Record<Mark, number>> | null => (r.model.changes.length < changesIn(r) ? null : r.model.changes.reduce<Partial<Record<Mark, number>>>((n, c) => { const m = markOf(c); if (m && isPiece(c.el.c)) n[m] = (n[m] ?? 0) + 1; return n }, {}))
/** What each option has that the current version does not, for their pictures. Undefined: nothing that can be seen. */
export function markedOf(list: ReadonlyArray<readonly [Delivery, Round | null]>): Marked | undefined {
  const of = list.flatMap(([d, r]) => {
    // Turned or in other units, no piece is where its pair is: the picture shows that by itself.
    if (!r || r.model.failure || r.model.turn || r.model.scale) return []
    const by: Record<Mark, string[]> = { added: [], moved: [], reshaped: [], removed: [] }
    for (const c of r.model.changes) { const m = markOf(c), g = m === 'removed' ? c.el.was ?? c.el.g : c.el.g; if (m && g) by[m].push(g) }
    return MARKS.some((m) => by[m].length) ? [{ d: d.id, of: by, ...(r.model.originShift ? { shift: r.model.originShift } : {}) }] : []
  })
  return of.length ? { sign: short(JSON.stringify(of)), of } : undefined
}

export interface Clashes { verdict: Verdict; total: number; /** With what it was crossed: the current version of each. */ withs: ClashSide[]; /** What was not read, and so is in no number. */ out: ClashSide[]; /** It could not be read itself. */ unseen: boolean; /** Not all are kept: there are at least these. */ cut: boolean; /** It, or one it was crossed with: 'out', it is known to be in another place; 'unsure', nobody has said if they are together. */ loose?: 'out' | 'unsure' }
/** The clashes that a version is part of. The ones between two others are not of the option, nor of the current one. */
export function clashesOf(run: ClashRun, deliveryId: string): Clashes {
  const s = scopeRun(run, null, deliveryId), unseen = !!s.unseen, l = looseSides(run, run.sides.findIndex((x) => x.deliveryId === deliveryId))
  return { verdict: unseen ? 'nothing-read' : s.run.total > 0 ? 'found' : verdictOf({ ...run, total: 0 }), total: s.run.total, withs: run.sides.filter((x) => x.deliveryId !== deliveryId), out: run.notChecked.map((x) => x.side).filter((x) => x.deliveryId !== deliveryId), unseen, cut: !!run.cut, ...(l.out.length ? { loose: 'out' as const } : l.unsure.length ? { loose: 'unsure' as const } : {}) }
}

/** Of the other disciplines, by side and class: what it was resting on or against and is not any more, what it goes into now, what both had drawn in the same place, and what the current version goes into and nothing of it does. */
export interface TouchRow { what: 'stops' | 'crosses' | 'unlike' | 'frees'; side: ClashSide; c: string; n: number }
export type Touch = { known: false; why: 'nobody' | 'no-file' | 'failed' | 'other' } | { known: true; rows: TouchRow[]; /** Clashes that are gone, when which pieces they were of was not kept. */ gone?: number; /** Finishes that only lost contact. */ finish: number; /** There are more than the ones kept. */ more: boolean; /** All of it moved: this is besides that. */ whole: boolean; /** Something was not looked at, or nobody knows if the models are together: that nothing was seen is not an answer. */ unsure?: 'part' | 'loose' }
const TOUCH: Partial<Record<ReturnType<typeof whatOf>, TouchRow['what']>> = { apart: 'stops', gone: 'stops', crossed: 'crosses', blocked: 'crosses', unlike: 'unlike' }
/** What it does to the others that the current version does not. Null run: nobody has looked. */
export function touchOf(run: ClashRun | null, deliveryId: string, currentId: string): Touch {
  const a = affectedBy(run, deliveryId)
  if (!run || !a) return { known: false, why: 'nobody' }
  if (a.failed) return { known: false, why: a.failed === 'no-file' ? 'no-file' : 'failed' }
  if (a.from.deliveryId !== currentId) return { known: false, why: 'other' }
  const by = new Map<string, TouchRow & { ids: Set<string> }>()
  const idOf = (x: ClashElement): string => x.g || `${x.n}|${x.z}`, put = (what: TouchRow['what'], x: ClashElement): void => {
    const key = `${what}|${x.d}|${kindKey(x.c)}`, had = by.get(key) ?? { what, side: run.sides[x.d], c: x.c, n: 0, ids: new Set<string>() }
    had.ids.add(idOf(x)); by.set(key, had)
  }
  for (const g of toldOf(run, a).groups) for (const { x } of g.items) { const what = TOUCH[g.what]; if (what) put(what, x) }
  // Free is with nothing of it going into it: out of one wall and into another is not free.
  const into = new Set<string>(); for (const c of run.clashes) for (const [m, x] of [[c.a, c.b], [c.b, c.a]]) if (m.d === a.d) into.add(`${x.d}|${idOf(x)}`)
  for (const i of a.items) if (i.has === 'cross') into.add(`${i.x.d}|${idOf(i.x)}`)
  const solved = a.counts.reduce((n, c) => n + c.solved, 0), all = !!a.went && !run.cut
  if (all) for (const { x } of a.went!) if (!into.has(`${x.d}|${idOf(x)}`)) put('frees', x)
  const order = ['frees', 'stops', 'unlike', 'crosses'], v = clashesOf(run, deliveryId)
  return { known: true, ...(!all && solved ? { gone: solved } : {}), rows: [...by.values()].map(({ ids, ...r }) => ({ ...r, n: ids.size })).sort((p, q) => order.indexOf(p.what) - order.indexOf(q.what) || q.n - p.n), finish: a.counts.reduce((n, c) => n + (c.finish ?? 0), 0), more: a.total > a.items.length, whole: !!a.whole, ...(v.unseen || v.out.length > 0 || v.verdict === 'nothing-read' || v.verdict === 'apart' ? { unsure: 'part' as const } : v.loose || v.verdict === 'loose' ? { unsure: 'loose' as const } : {}) }
}

/** What is on the screen, to be kept with the decision. A key that is not there was not known. */
export function figuresOf(current: Delivery | undefined, all: ReadonlyArray<{ d: Delivery; round: Round | null }>, prices: Project['prices'], clashes: ReadonlyMap<string, { n: number; least?: boolean; loose?: boolean }>): Figures[] {
  const crossed = (d: Delivery): Partial<Figures> => { const c = clashes.get(d.id); return c ? { clashes: c.n, ...(c.least ? { least: true as const } : {}), ...(c.loose ? { loose: true as const } : {}) } : {} }
  return [...(current ? [{ of: current.id, label: current.label, problems: problemsAlone(current, all.some((x) => x.round?.cut)).n, ...crossed(current) }] : []), ...all.map(({ d, round: r }): Figures => {
    const p = r && problemsOf(r), x = r && piecesOf(r), own = r ? unknownOf(d, r).own : 0, money = r && roundCost(r, prices).cost
    return { of: d.id, label: d.label, ...(isOption(streamOf(d)) ? { option: streamOf(d) } : {}), ...(p ? { total: p.only + p.both + own, only: p.only, both: p.both, without: p.without, unknown: p.unknown } : {}), ...crossed(d), ...(x?.known && x.all ? { pieces: x.n, data: x.data, ...(x.rest ? { rest: x.rest } : {}), ...(x.least ? { some: true as const } : {}) } : {}), ...(x?.known && x.moved ? { moved: x.moved } : {}), ...(money && money.total !== null ? { cost: money.total, currency: money.currency } : {}) }
  })]
}
