// What a discipline has gone through, one dated thing after another. Pure.
//
// A new kind of thing (a visit, a scan, a document) is one more line in Stop,
// one more list in `stopsOf` and one more drawing in ./Timeline: the order, the
// paging and the line itself do not know what they carry.

import { byTime, liveOf, partsOf } from '../../../../../lib/workspace/decide/line'
import type { Decision, DecisionWhat } from '../../../../../lib/workspace/decide/types'
import { officialOf } from '../../../../../lib/workspace/projects/lines'
import { inStream, previous, streamOf, type Delivery, type Project } from '../../../../../lib/workspace/projects/model'
import { isStale } from '../../../../../lib/workspace/round/stale'
import type { GapWhy } from '../../../../../lib/workspace/round/story'
import type { Round } from '../../../../../lib/workspace/round/types'
import { lanesOf } from '../options/lanes'
import { builtIn, changesIn, complete } from '../view'
import { marksOf, stepOf, type Marks3, type Step } from '../../../../../lib/workspace/round/marks'
import { newsOf, type NewsLine } from '../../../../../lib/workspace/round-send/news'

interface Dated { key: string; at: string }
export type Stop = Dated & (
  | { kind: 'version'; d: Delivery }
  /** A version of an option: beside the line, because it does not count. `nth`: which one of its own. */
  | { kind: 'option'; d: Delivery; stream: string; nth: number }
  /** The options put away, all in one, by their chains. */
  | { kind: 'aside'; streams: string[] }
  /** What was decided about one version until the next thing happened. `gone`: that version was taken away. */
  | { kind: 'decisions'; label: string; deliveryId: string; gone: boolean; lines: Decision[]; /** They are of an option: its chain. */ of?: string; /** Of them, the ones that another one took the place of: they are not counted, and stay in the list. */ over: ReadonlySet<string>; /** Taken back later. */ back: number }
)
export type StopOf<K extends Stop['kind']> = Extract<Stop, { kind: K }>

/** What a long decision was split in is one decision. */
const once = (l: readonly Decision[]): Decision[] => { const seen = new Set<string>(); return l.filter((x) => { const k = partsOf(x.id)[0]; return !seen.has(k) && !!seen.add(k) }) }
/** The ones of which nothing is left: later on, or in another tab at the same time, something else was said of the same things. */
export function replaced(lines: readonly Decision[]): Set<string> {
  const taken = new Set<string>(), out = new Set<string>(), about = (d: Decision): string[] => d.prints.map((p) => JSON.stringify(p.k === 'problem' ? p.key : [p.a.s, p.a.g, p.b.s, p.b.g]))
  const bits = new Map<string, Decision[]>(); for (const d of lines) { const k = partsOf(d.id)[0]; bits.set(k, [...(bits.get(k) ?? []), d]) }
  for (const l of [...bits.values()].sort((a, b) => byTime(b[0], a[0]))) { const of = l.flatMap(about); if (of.length && of.every((k) => taken.has(k))) l.forEach((d) => out.add(d.id)); of.forEach((k) => taken.add(k)) }
  return out
}

/** What was decided in one chain, joined by the version it was said of and by what had come until then. */
function saidIn(p: Project, stream: string, versions: readonly Delivery[], log: readonly Decision[], option = false): Stop[] {
  const mine = log.filter((x) => x.projectId === p.id && x.stream === stream && x.what !== 'undo'), live = new Set(liveOf(mine.concat(log.filter((x) => x.what === 'undo'))).map((x) => x.id)), groups = new Map<string, Decision[]>()
  for (const x of mine) { const after = versions.filter((d) => d.at <= x.at).length, k = `${x.deliveryId}|${after}`; groups.set(k, [...(groups.get(k) ?? []), x]) }
  return [...groups].map(([k, all]) => {
    const lines = all.filter((x) => live.has(x.id)), [id] = k.split('|')
    return { key: `said|${k}`, at: all.reduce((m, x) => (x.at > m ? x.at : m), ''), kind: 'decisions', deliveryId: id, label: versions.find((d) => d.id === id)?.label ?? all[0].label, gone: !versions.some((d) => d.id === id), lines, over: replaced(lines), back: once(all).length - once(lines).length, ...(option ? { of: stream } : {}) }
  })
}
/** The newest first: the line that counts, and beside it its options. The ones put away are one thing, on the day of the last one. */
export function stopsOf(p: Project, stream: string, log: readonly Decision[]): Stop[] {
  const versions = inStream(p, stream), out: Stop[] = [...versions.map((d): Stop => ({ key: d.id, at: d.at, kind: 'version', d })), ...saidIn(p, stream, versions, log)], lanes = lanesOf(p, stream), away = lanes.filter((l) => l.state === 'kept')
  for (const l of lanes) if (l.state !== 'kept') out.push(...l.versions.map((d, i): Stop => ({ key: d.id, at: d.at, kind: 'option', d, stream: l.stream, nth: i + 1 })), ...saidIn(p, l.stream, l.versions, log, true))
  if (away.length) out.push({ key: 'aside', at: away.reduce((m, l) => (l.line!.end!.at > m ? l.line!.end!.at : m), ''), kind: 'aside', streams: away.map((l) => l.stream) })
  const nth = new Map(p.deliveries.map((d, i) => [d.id, i])), at = (s: Stop): number => nth.get(s.key) ?? -1
  return out.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : at(b) - at(a)))
}

/** What a version brought, or why nobody knows. */
export type Brought =
  | { is: 'first'; /** There was one before, and it was deleted: v2 is not the first one. */ left?: true }
  | { is: 'gap'; why: GapWhy; /** The file that is missing is its own. */ own?: true }
  | { is: 'compared'; /** What came, went or moved, with its name when they are few. */ news?: NewsLine[]; new: number; /** Of the new ones, the repeated names: seldom a fault. */ names?: number; /** Of the new ones, what was already like that and is asked for now: the model is not worse. */ asked?: number; fixed: number; gone: number; unknown: number; changed: number; /** Of them, the ones that came, went, moved or have another shape. Null: not known. */ built: number | null; /** Degrees that all of it turned. */ turn?: number; /** Metres that all of it moved, which is not counted element by element. */ moved?: number; /** Everything was compared: only then "nothing changed" is true. */ all: boolean; /** The same in figures, each one the length of its list. */ marks?: Marks3; step?: Step }

export function broughtBy(p: Project, d: Delivery, r: Round | null, making = false): Brought {
  const before = previous(p, d.id)
  if (!before) return { is: 'first', ...(Number(/^v(\d+)$/.exec(d.label)?.[1] ?? 0) > 1 ? { left: true as const } : {}) }
  if (making) return { is: 'gap', why: 'making' }
  if (!r) return { is: 'gap', why: 'no-round' }
  if (isStale(p, r)) return { is: 'gap', why: 'stale' }
  const f = r.model.failure
  // The lists of problems can be compared without the models, and then the round has them; what changed in the model it does not.
  if (f) return { is: 'gap', why: f === 'first' ? 'no-round' : f, ...(r.model.detail === 'this' ? { own: true as const } : {}) }
  const { new: n, fixed, gone, unknown } = r.counts
  const names = r.cut ? 0 : r.items.filter((i) => i.state === 'new' && i.rule === 'RULE_DUPLICATE_NAME').length
  const marks = marksOf(r), step = stepOf(r)
  return { is: 'compared', ...(marks ? { marks } : {}), ...(step ? { step } : {}), new: n, ...(names ? { names } : {}), ...(r.rules?.asked ? { asked: Math.min(r.rules.asked, n - names) } : {}), fixed, gone, unknown, changed: changesIn(r), built: builtIn(r), ...(builtIn(r) !== null && newsOf(r).length ? { news: newsOf(r) } : {}), ...(r.model.originShift ? { moved: Math.hypot(...r.model.originShift) } : {}), ...(r.model.turn ? { turn: Math.abs(r.model.turn) } : {}), all: complete(r) && !unknown && !r.cut }
}

/** How many of each, in the order they are said. */
export function toldBy(all: readonly Decision[], over: ReadonlySet<string> = new Set()): Array<[Exclude<DecisionWhat, 'undo'>, number]> {
  const lines = once(all).filter((x) => !over.has(x.id))
  return (['accept', 'later', 'assign'] as const).flatMap((w) => { const n = lines.filter((x) => x.what === w).length; return n ? [[w, n] as [typeof w, number]] : [] })
}
/** The chains of a project that have versions, the one that moved last first. An option is inside the one it competes with. */
export const chainsOf = (p: Project): string[] => [...new Set([...p.deliveries].reverse().map((d) => officialOf(streamOf(d))))]

/** Pressing one more when there are two leaves the last two pressed. */
export const pick = (now: readonly string[], id: string): string[] => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id].slice(-4))
