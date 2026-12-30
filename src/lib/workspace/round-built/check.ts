// ─── What is built against one version, read from what is kept ───────────────

import { placesOf, valueOf, type Row } from '../../evidence/rows'
import { previous, streamOf, type Delivery, type Project } from '../projects/model'
import { matchElements } from '../round/elements'
import type { ModelSnapshot } from '../../compare/types'
import { knownBetween, wayBetween } from '../round/free'
import { modelOf } from '../round/prepare'
import { builtCheck, MOVED_M, type Against, type Away, type BuiltChange, type BuiltCheck } from './changed'
import { asItWas, goneIn, type GoneSaid } from './gone'
import { floorsOf, type Floor, type Piece } from './pieces'
import { builtLines, builtOf, isBuilt, type BuiltLine, type BuiltOne } from './said'

/** This version and the ones it comes from. */
function wayTo(p: Project, d: Delivery): Delivery[] {
  const out: Delivery[] = []
  for (let x: Delivery | undefined = d; x && !out.includes(x); x = previous(p, x.id)) out.push(x)
  return out
}
/** What was said on a version that this one does not come from is not of this one; what was said on one that is not here any more goes with the version next to it (`gone.ts`) or, if nobody knows which one it was, with all of its line. */
export function linesFor(p: Project, d: Delivery, lines: readonly BuiltLine[], left: ReadonlyMap<string, GoneSaid> = new Map()): BuiltLine[] {
  const way = new Set(wayTo(p, d).map((x) => x.id)), here = new Set(p.deliveries.map((x) => x.id))
  return lines.filter((l) => { const to = left.get(l.d)?.to; return way.has(l.d) || (!here.has(l.d) && (to && here.has(to) ? way.has(to) : l.s === streamOf(d))) })
}

const kept = new Map<string, Promise<BuiltCheck>>()

/** `null`: nobody has said anything of this model. 'blocked': what was said could not be read, which is not the same. */
export async function builtIn(p: Project, d: Delivery): Promise<BuiltCheck | null | 'blocked'> {
  const { rows, ok } = await placesOf(p.id)
  if (!ok) return 'blocked'
  const left = goneIn(rows), lines = linesFor(p, d, builtLines(rows), left)
  if (!lines.length) return null
  // Of what was said and of the way: another version in between may change what an identifier is called.
  const key = JSON.stringify([p.id, d.id, wayTo(p, d).map((x) => x.id), lines.map((l) => [l.row, l.at, l.state, l.ids.length]), rows.flatMap((r) => ((r.kind === 'built' && valueOf(r as Row<'built'>)?.off) || r.kind === 'gone' ? [`${r.id}${r.said.length}`] : []))]), had = kept.get(key)
  if (had) return had
  const made = work(p, d, lines, left); kept.set(key, made); made.then((r) => { if (r.blind.length) kept.delete(key) }, () => kept.delete(key))
  for (const k of kept.keys()) { if (kept.size <= 12) break; kept.delete(k) }
  return made
}

/** What had been said of one model until a day. */
export interface BuiltThen {
  stream: string
  /** The version its pieces are counted on. Null: none of the ones it was said on is in the project. */
  d: Delivery | null
  /** Null: that version was not kept as it was read, so nobody knows how many pieces it has. */
  floors: Floor[] | null
  of: ReadonlyMap<string, BuiltOne>
  /** Built, and that version does not have them: they are in `of` and in no floor. */
  away?: readonly Away[]
  /** Metres that the whole model had moved in that version since something was built. */
  whole?: number
  /** Built, and in that version out, in another place or with another shape. */
  changed?: readonly BuiltChange[]
  /** Said, and nobody can say of which piece of that version. */
  lost: number
  /** By its row, the pieces that each thing was said of, as its own version calls them: another one may have drawn them again. */
  said?: ReadonlyMap<string, readonly Piece[]>
}
/**
 * `lines`: the ones said of days until that one. They are counted on the version in force that day, also what was
 * said later, on another one: the count of a day does not change because a version came after it. Where there was
 * none, or it was not kept as it was read, on the last one that somebody spoke of. Only with what is kept: no file is opened.
 */
export async function builtThen(p: Project, lines: readonly BuiltLine[], inForce: ReadonlyMap<string, string>): Promise<BuiltThen[]> {
  const left = lines.some((l) => !p.deliveries.some((d) => d.id === l.d)) ? goneIn((await placesOf(p.id)).rows) : new Map<string, GoneSaid>()
  const rank = (id: string): number => { const i = p.deliveries.findIndex((x) => x.id === id), v = i < 0 ? left.get(id) : undefined, k = v ? p.deliveries.findIndex((x) => x.id === v.to) : -1; return i >= 0 ? i : k < 0 ? -1 : k + (v!.back ? 0.5 : -0.5) }
  return Promise.all([...new Set(lines.map((l) => l.s))].map(async (stream): Promise<BuiltThen> => {
    const own = lines.filter((l) => l.s === stream), ids = new Set(own.map((l) => left.get(l.d)?.to ?? l.d))
    // The ones it was said on were deleted: the first one that is left still has the names of most of it.
    const kept = async (x: Delivery | undefined): Promise<boolean> => !!x && !!(await modelOf(x, undefined, undefined, true)).snapshot, force = p.deliveries.find((x) => x.id === inForce.get(stream))
    const last = await kept(force) ? force : p.deliveries.filter((x) => ids.has(x.id) || x === force).pop(), next = last ? undefined : p.deliveries.find((x) => streamOf(x) === stream), d = last ?? (await kept(next) ? next! : null)
    if (!d) return { stream, d: null, floors: null, of: builtOf(own).of, lost: 0 }
    const check = await work(p, d, own, left, true), snap = (await modelOf(d, undefined, undefined, true)).snapshot, at = rank(d.id)
    const whole = [...check.of.values()].reduce((m, o) => { const s = isBuilt(o) && rank(o.d) <= at ? check.shift.get(o.d) : undefined; return s ? Math.max(m, Math.hypot(...s)) : m }, 0)
    // What a later version changed is of that one: this one was built as it is.
    // The one of that day is not here any more, and this one came in its place: what stood that day is of that day's count too.
    const other = snap && last !== force && check.away?.length ? check.away : null
    return { stream, d, floors: snap && (other ? withAway(floorsOf(snap), other) : floorsOf(snap)), of: check.of, away: other ? [] : check.away, changed: check.changed.filter((c) => rank(c.built.d) <= at), said: check.said, ...(whole >= MOVED_M ? { whole } : {}), lost: check.lost.length + check.blind.reduce((n, b) => n + (b.found ? 0 : b.n), 0) }
  }))
}

/** Each one on its floor, as its own version had it. */
function withAway(floors: readonly Floor[], away: readonly Away[]): Floor[] {
  const out = floors.map((f) => ({ ...f }))
  for (const { floor, ...q } of away) {
    const at = out.findIndex((f) => f.name === floor)
    if (at < 0) { out.push({ name: floor, pieces: [q], kinds: [{ c: q.c, pieces: [q] }] } as Floor); continue }
    const f = out[at], k = f.kinds.findIndex((x) => x.c === q.c)
    out[at] = { ...f, pieces: [...f.pieces, q], kinds: k < 0 ? [...f.kinds, { c: q.c, pieces: [q] }] : f.kinds.map((x, i) => (i === k ? { ...x, pieces: [...x.pieces, q] } : x)) }
  }
  return out
}

/** What is said of a piece is said of the whole it is part of: a flight, of its stair. With nothing kept of that version, only of itself. */
export async function wholeOf(d: Delivery, g: string): Promise<string[]> {
  const snap = (await modelOf(d, undefined, undefined, true)).snapshot
  return (snap && floorsOf(snap).flatMap((f) => f.pieces).find((p) => p.ids.includes(g))?.ids) ?? [g]
}

/** The floors with something half built: there is work there, and a photo is missed. */
export const halfFloors = (then: readonly BuiltThen[], floorOf: (text: string) => { key: string } | null): ReadonlySet<string> =>
  new Set(then.flatMap((x) => (x.floors ?? []).flatMap((f) => (f.name && f.pieces.some((p) => x.of.get(p.g)?.state === 'part') ? floorOf(f.name)?.key ?? [] : []))))

/** What the version `v` is called in `d`, piece by piece, when versions in between say it. */
async function joined(p: Project, v: Delivery, d: Delivery, was: ModelSnapshot, now: ModelSnapshot): Promise<Map<string, string>> {
  if (v.id === d.id) return new Map()
  // It is asked with the older one of the two in hand.
  const first = wayBetween(p, v.id, d.id)?.[0].id === d.id ? now : was, way = await knownBetween(p.id, v.id, d.id, first)
  return !way ? new Map() : way.from === v.id ? way.known : new Map([...way.known].map(([a, b]) => [b, a]))
}

type Worked = BuiltCheck & { /** What each thing said was said of, as it was called in its version. */ said: Map<string, Piece[]> }
/** `keptOnly`: a version that was not kept as it was read is not opened again, and cannot be compared. */
async function work(p: Project, d: Delivery, lines: readonly BuiltLine[], left: ReadonlyMap<string, GoneSaid>, keptOnly = false): Promise<Worked> {
  const read = (x: Delivery): ReturnType<typeof modelOf> => modelOf(x, undefined, undefined, keptOnly)
  const against = new Map<string, Against>(), as = new Map<string, ModelSnapshot>(), then = new Set(lines.map((l) => l.d)), now = [...then].some((x) => x !== d.id) ? await read(d) : null
  for (const id of then) {
    if (id === d.id) { against.set(id, { els: null }); const s = now?.snapshot ?? (await modelOf(d, undefined, undefined, true)).snapshot; if (s) as.set(id, s); continue }
    // Deleted: what was kept of it stands on the version next to it.
    const own = p.deliveries.find((x) => x.id === id), gone = own ? undefined : left.get(id), v = own ?? p.deliveries.find((x) => x.id === gone?.to)
    if (!v) { if (now?.snapshot) against.set(id, { els: null, only: new Set(floorsOf(now.snapshot).flatMap((f) => f.pieces.flatMap((q) => q.ids))) }); continue }
    const was = await read(v), why = now!.failure ?? was.failure
    if (why || !was.snapshot || !now!.snapshot) { against.set(id, { els: null, why: why || 'no-file' }); continue }
    const way = await joined(p, v, d, was.snapshot, now!.snapshot), old = gone && asItWas(was.snapshot, gone), before = old?.s ?? was.snapshot; as.set(id, before)
    const known = old ? new Map([...way, ...[...old.known].map(([g, x]): [string, string] => [g, way.get(x) ?? x])]) : way
    const els = matchElements({ before, after: now!.snapshot, failedBefore: new Set(), failsNow: new Set(), failure: null, known })
    against.set(id, { els: old?.twins.size ? { ...els, now: (g) => els.now(old.twins.get(g) ?? g) } : els, ...(gone?.turned ? { unsure: true as const } : {}), ...(gone?.shift ? { moved: gone.shift } : {}) })
  }
  const check = builtCheck(lines, against), out = check.changed.filter((x) => x.kind === 'gone'), away: Away[] = [], called = new Map<string, Array<Piece & { floor: string }>>()
  for (const [id, s] of as) called.set(id, floorsOf(s).flatMap((f) => f.pieces.map((q) => ({ ...q, floor: f.name }))))
  for (const id of new Set(out.map((x) => x.built.d))) {
    const its = new Set(out.flatMap((x) => (x.built.d === id ? [x.built.g] : []))); for (const q of called.get(id) ?? []) if (its.has(q.g)) away.push(q)
  }
  const said = new Map(lines.flatMap((l) => { const its = new Set(l.ids), q = (called.get(l.d) ?? []).filter((x) => its.has(x.g)); return q.length ? [[l.row, q] as const] : [] }))
  const nameOf = (o: Pick<BuiltOne, 'd' | 'g'>): string[] => { const n = called.get(o.d)?.find((q) => q.g === o.g)?.n || left.get(o.d)?.lost.find((x) => x.g === o.g)?.n; return n ? [n] : [] }
  return { ...check, away, names: check.lost.flatMap(nameOf), said }
}
