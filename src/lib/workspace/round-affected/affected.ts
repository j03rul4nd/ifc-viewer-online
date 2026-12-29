// ─── What the others had with what changed, before and now ───────────────────
// Pure of the worker around it. Only what is not as it was is measured, against
// everything of the other disciplines: with the same engine, the same tolerance
// and the same rules of what crosses on purpose as the clashes (../round-clash).

import { elementBoxes, runClashTests, type EngineTest } from '../../clash/engine'
import { bvhDistance, buildBvh } from '../../clash/geometry'
import { TOLERANCE } from '../round-clash/basics'
import { spotOf, together } from '../round-clash/cross'
import { depthOf, solidOf, type Solid } from '../round-clash/depth'
import { byDesign, type Tested } from '../round-clash/design'
import type { ReadFile } from '../round-clash/read'
import type { ClashElement } from '../round-clash/types'
import { placedFile } from '../round-clash/place'
import { turnOf, turnSaid, type Point, type Turn } from '../round/turn'
import { goesThrough } from './hole'
import { pairUp } from './pairs'
import { endsOf } from '../round-clash/pairs'
import { CONTACT, MAX_WENT, type Affected, type AffectedItem, type Had, type Has, type Lost, type Way } from './types'

export interface OtherSide { /** Index in `Affected.sides`. */ d: number; stream: string; file: ReadFile }
export type Measured = Pick<Affected, 'items' | 'went' | 'counts' | 'changed' | 'whole' | 'again'>
/** The new version: its index, its file, and the file it had before. All of them already where they go. */
export interface Arrived { d: number; stream: string; now: ReadFile; old: ReadFile }

type Rel = { is: 'cross' | 'same' | 'design'; depth: number; at: number[]; /** They cross, and it is a joint because of their twins. */ joint?: boolean } | { is: 'touch'; at: number[] }

/** `by`: scene axes, y up and the north at -z. Null when it is as much one way as another. */
export function wayOf(by: readonly number[]): Way | null {
  const flat = Math.hypot(by[0], by[2]), far = Math.hypot(flat, by[1])
  if (Math.abs(by[1]) >= 0.95 * far) return by[1] > 0 ? 'up' : 'down'
  return flat < 0.95 * far ? null : (((Math.round(Math.atan2(by[0], -by[2]) / (Math.PI / 4)) % 8) + 8) % 8) as Way
}
const mm = (v: number): number => Math.round(v * 1000) / 1000 + 0
/** Farther than this nobody needs the figure to the centimetre. */
const FAR = 20
/** More names than these say nothing more. */
const MAX_STILL = 5

/** Said by the middle of the corners of each piece, that turns with it as its box does not. */
function turnBetween(old: ReadFile, now: ReadFile): Turn | null {
  const middle = (f: ReadFile, i: number): Point => { const n = (f.offsets[i + 1] - f.offsets[i]) / 3, s = [0, 0, 0]; for (let q = f.offsets[i]; q < f.offsets[i + 1]; q += 3) for (let k = 0; k < 3; k++) s[k] += f.positions[q + k] / n; return [s[0] + f.origins[i * 3], -(s[2] + f.origins[i * 3 + 2]), s[1] + f.origins[i * 3 + 1]] }
  const size = (f: ReadFile, i: number): number => f.offsets[i + 1] - f.offsets[i], at = new Map<string, number>(); now.elements.forEach((e, j) => { if (e.g) at.set(e.g, at.has(e.g) ? -1 : j) })
  return turnOf(old.elements.flatMap((e, i) => { const j = (e.g && at.get(e.g)) as number | undefined; return j !== undefined && j >= 0 && size(old, i) > 0 && size(old, i) === size(now, j) ? [[middle(old, i), middle(now, j)] as const] : [] }))
}

export function measure({ d: own, stream, now, old: was0 }: Arrived, others: readonly OtherSide[], onProgress: (f: number) => void = () => {}, /** What open issues say that was lost: looked at one by one, whatever changed. */ waiting: readonly Lost[] = []): Measured {
  // Exported with another north, it is taken there first: then its pieces are the same ones, with the same sides.
  const turn = turnBetween(was0, now), old = turn ? placedFile({ ...was0, positions: was0.positions.slice() }, turn.p) : was0
  const { pairs, whole: slid, slip: back, nowBox, oldBox } = pairUp(old, now)
  const whole = turn ? { by: slid?.by ?? [0, 0, 0] as [number, number, number], n: turn.n } : slid
  // The version before, taken to where this one is: what is left is what changed besides.
  const before: ReadFile = back.some(Boolean) ? { ...old, origins: old.origins.map((v, i) => v + back[i % 3]) } : old
  const files = [{ d: own, stream, file: now }, { d: own, stream, file: before }, ...others]
  const { origin, positions, offsets, from } = together(files), n = offsets.length - 1, boxes = elementBoxes(positions, offsets)
  const all: Tested[] = files.flatMap((s, k) => s.file.elements.map((x, i) => ({ ...x, d: s.d, stream: s.stream, box: boxes.subarray((from[k] + i) * 6, (from[k] + i) * 6 + 6) })))
  const side = new Uint16Array(n); files.forEach((_, k) => side.fill(k, from[k], from[k + 1]))
  const NOW = from[0], OLD = from[1], REST = from[2] ?? n
  const rest = Uint32Array.from({ length: n - REST }, (_, i) => REST + i), changed = pairs.filter((p) => !p.same)
  const tris = (e: number): Float32Array => positions.subarray(offsets[e], offsets[e + 1])
  const solids = new Map<number, Solid | null>(), solid = (e: number): Solid | null => { let s = solids.get(e); if (s === undefined) { s = solidOf(tris(e)); solids.set(e, s) } return s }

  /** What each of these elements has with each of the others. */
  const relations = (mine: number[], among: ArrayLike<number>, tell: (f: number) => void): Map<number, Map<number, Rel>> => {
    const out = new Map<number, Map<number, Rel>>(), set = (e: number, x: number, r: Rel): void => { const m = out.get(e); if (m) m.set(x, r); else out.set(e, new Map([[x, r]])) }
    if (!mine.length || !among.length) return out
    const tests: EngineTest[] = [{ id: 'near', kind: 'clearance', tolerance: CONTACT, a: mine, b: among }, { id: 'in', kind: 'hard', tolerance: TOLERANCE, a: mine, b: among }]
    const found = runClashTests({ positions, offsets, modelIndex: side, tests }, (p) => tell(((p.test === 'in' ? 1 : 0) + (p.total ? p.done / p.total : 1)) / 2))
    for (const c of found) if (c.kind === 'clearance') set(c.a, c.b, { is: 'touch', at: c.point })
    const twins = new Map<number, number[]>()
    const deep = found.filter((c) => c.kind === 'hard').flatMap((c) => {
      const one = solid(c.a), other = solid(c.b), depth = one && other ? Math.min(c.depth, depthOf(one, other)) : c.depth
      if (depth < TOLERANCE) return []
      const why = byDesign(all[c.a], all[c.b])
      if (why === 'twice') twins.set(c.a, [...(twins.get(c.a) ?? []), c.b])
      return [{ ...c, depth, why }]
    })
    // As in the clashes, and for both: what the twin of an element is joined to in its own model is
    // that joint again. The twin of the other one is looked for in all of this version, changed or not.
    const near = (a: ArrayLike<number>, b: ArrayLike<number>): boolean => [0, 1, 2].every((k) => a[k] <= b[k + 3] + 0.05 && b[k] <= a[k + 3] + 0.05)
    const [first, last] = mine[0] < OLD ? [NOW, OLD] : [OLD, REST], twinHere = (a: number, b: number): boolean => {
      const l: number[] = []
      for (let t = first; t < last; t++) if (t !== a && near(all[t].box, all[a].box) && byDesign(all[t], all[b]) === 'twice') l.push(t)
      return !!l.length && runClashTests({ positions, offsets, modelIndex: side, tests: [{ id: 'in', kind: 'hard', tolerance: TOLERANCE, a: l, b: [b] }] }).length > 0
    }
    for (const c of deep) {
      const joint = !c.why && ((twins.get(c.a) ?? []).some((t) => t !== c.b && side[t] === side[c.b] && near(all[t].box, all[c.b].box)) || twinHere(c.a, c.b))
      set(c.a, c.b, { is: c.why === 'twice' ? 'same' : c.why || joint ? 'design' : 'cross', depth: c.depth, at: c.point, ...(joint ? { joint } : {}) })
    }
    return out
  }

  const was = relations(changed.flatMap((p) => (p.old < 0 ? [] : [OLD + p.old])), rest, (f) => onProgress(f * 0.45))
  const is = relations(changed.flatMap((p) => (p.now < 0 ? [] : [NOW + p.now])), rest, (f) => onProgress(0.45 + f * 0.45))

  const shown = (e: number): ClashElement => { const t = all[e]; return { d: t.d, g: t.g, n: t.n, c: t.c, ...(t.s ? { s: t.s } : {}), ...(t.t ? { t: t.t } : {}), ...(t.z === null ? {} : { z: mm(t.z) }) } }
  const place = (p: ArrayLike<number>): [number, number, number] => [mm(p[0] + origin[0]), mm(-(p[2] + origin[2])), mm(p[1] + origin[1])]
  /** What two boxes share, a contact wide. */
  const zone = (a: number, b: number): number[] => [0, 1, 2, 3, 4, 5].map((k) => (k < 3 ? Math.max(all[a].box[k], all[b].box[k]) - CONTACT : Math.min(all[a].box[k], all[b].box[k]) + CONTACT))
  const middle = (z: readonly number[]): number[] => [0, 1, 2].map((k) => (z[k] + z[k + 3]) / 2)
  const gapOf = (a: number, b: number): number => bvhDistance(buildBvh(tris(a)), buildBvh(tris(b)), FAR)?.distance ?? FAR

  const items: AffectedItem[] = [], counts = new Map(others.map((o) => [o.d, { stream: o.stream, solved: 0, same: 0, finish: 0 }]))
  const went: NonNullable<Affected['went']> = []
  const lost: Array<{ x: number; e: number; item: AffectedItem; mid: number[] }> = []
  for (const p of changed) {
    const eOld = p.old < 0 ? -1 : OLD + p.old, eNow = p.now < 0 ? -1 : NOW + p.now, a = was.get(eOld), b = is.get(eNow)
    const size = (q: readonly number[]): number[] => [0, 1, 2].map((k) => q[k + 3] - q[k])
    let moved: number | undefined, way: Way | null = null, side: AffectedItem['side']
    if (p.old >= 0 && p.now >= 0) {
      const o = oldBox[p.old], w = nowBox[p.now], s = size(w), was = size(o), grew = [0, 1, 2].filter((k) => Math.abs(was[k] - s[k]) > 0.005)
      if (grew.length === 1) side = { was: mm(was[grew[0]]), is: mm(s[grew[0]]), ...(grew[0] === 1 ? { up: true as const } : {}) }
      if (size(o).every((v, k) => Math.abs(v - s[k]) <= 0.005)) { const by = [0, 1, 2].map((k) => (w[k] + w[k + 3] - o[k] - o[k + 3]) / 2 - back[k]), far = Math.hypot(...by); if (far >= 0.005) { moved = mm(far); way = wayOf(by) } }
    }
    for (const x of new Set([...(a?.keys() ?? []), ...(b?.keys() ?? []), ...(eNow < 0 ? inside(eOld) : [])])) {
      const f = a?.get(x), t = b?.get(x), n = counts.get(all[x].d)!
      const tell = (had: Had, has: Has, at: ArrayLike<number>, o: Partial<AffectedItem> = {}): AffectedItem => ({ x: shown(x), e: shown(eNow < 0 ? eOld : eNow), had, has, ...(moved === undefined ? {} : { moved, ...(way === null ? {} : { way }) }), ...(side ? { side } : {}), ...(eOld < 0 ? { fresh: true as const } : {}), ...o, at: place(at) })
      if (t?.is === 'cross') {
        // A joint because of a twin that has gone from there: these two are as they were.
        if (f?.is === 'cross' || (f && 'joint' in f)) { n.same++; continue }
        const had: Had = f?.is === 'same' ? 'same' : eOld >= 0 && goesThrough(tris(x), tris(eOld)) ? 'hole' : f ? 'touch' : 'none'
        items.push(tell(had, had === 'same' ? 'unlike' : 'cross', spotOf(all[x].box, all[eNow].box, t.at).at, had === 'same' ? { gap: apart(eOld, eNow) } : had === 'hole' ? {} : { depth: mm(t.depth) }))
      } else if (f?.is === 'cross') { if (t && 'joint' in t) n.same++; else { n.solved++; went.push({ x: shown(x), e: shown(eOld), ...(eNow < 0 ? { gone: true as const } : {}) }) } }
      else if (f?.is === 'same') { if (t?.is === 'same') n.same++; else items.push(tell('same', eNow < 0 ? 'gone' : 'unlike', middle(zone(x, eOld)), eNow < 0 ? {} : { gap: apart(eOld, eNow) })) }
      else if (t) { if (f) n.same++ }
      else {
        const through = goesThrough(tris(x), tris(eOld))
        // A pipe that had its hole and now has air around it has lost nothing.
        if (through && eNow >= 0) { n.same++; continue }
        const mid = middle(zone(x, eOld))
        lost.push({ x, e: eOld, mid, item: tell(through ? 'hole' : 'touch', eNow < 0 ? 'gone' : 'apart', mid, eNow < 0 ? {} : { gap: mm(gapOf(x, eNow)) }) })
      }
    }
  }

  // Asked to all of the new version, changed or not: a wall drawn again leaves nobody without
  // support. Where they touched first, and the rest only until there is something to say.
  const trees = new Map<number, ReturnType<typeof buildBvh>>(), tree = (e: number): ReturnType<typeof buildBvh> => { let t = trees.get(e); if (!t) { t = buildBvh(tris(e)); trees.set(e, t) } return t }
  const close = (a: ArrayLike<number>, b: ArrayLike<number>): boolean => [0, 1, 2].every((k) => a[k] <= b[k + 3] + CONTACT && b[k] <= a[k + 3] + CONTACT)
  const known = new Map<string, boolean>(), touch = (x: number, e: number): boolean => { const key = `${x}|${e}`; let t = known.get(key); if (t === undefined) { t = close(all[x].box, all[e].box) && !!bvhDistance(tree(x), tree(e), CONTACT); known.set(key, t) } return t }
  for (const { x, item, mid } of lost) {
    const n = counts.get(all[x].d)!, there = [...mid, ...mid]
    let held = false
    if (item.had === 'touch') for (let e = NOW; e < OLD && !held; e++) held = close(all[e].box, there) && touch(x, e)
    if (held) { n.same++; continue }
    if (item.had === 'touch' && [item.x.c, item.e.c].some((k) => /^IFCCOVERING/.test(k))) { n.finish++; continue }
    const still: string[] = []
    for (let e = NOW; e < OLD && still.length < MAX_STILL; e++) if (touch(x, e)) still.push(all[e].n || all[e].g)
    items.push({ ...item, still })
  }

  items.sort((p, q) => weight(q) - weight(p) || (q.depth ?? q.gap ?? 0) - (p.depth ?? p.gap ?? 0) || (p.x.g + p.e.g < q.x.g + q.e.g ? -1 : 1))
  // What was lost and is there again: measured, and not guessed from the wall being back.
  const at = new Map<string, number[]>(); if (waiting.length) for (let e = 0; e < n; e++) if ((e < OLD || e >= REST) && all[e].g) { const k = `${all[e].stream}|${all[e].g}`; at.set(k, [...(at.get(k) ?? []), e]) }
  const has = (l: Lost): boolean => {
    const two = endsOf(l.pair)?.map((e) => at.get(`${e.stream}|${e.g}`) ?? []); if (!two || two.some((x) => x.length !== 1)) return false
    const [[a], [b]] = two
    if (l.had === 'touch') return touch(a, b)
    if (l.had === 'same') return byDesign(all[a], all[b]) === 'twice'
    if (!goesThrough(tris(a), tris(b)) && !goesThrough(tris(b), tris(a))) return false
    return !runClashTests({ positions, offsets, modelIndex: side, tests: [{ id: 'in', kind: 'hard', tolerance: TOLERANCE, a: [a], b: [b] }] }).some((c) => c.kind === 'hard' && c.depth >= TOLERANCE)
  }
  const again = waiting.filter(has).map((l) => l.pair)
  onProgress(1)
  return { ...(again.length ? { again } : {}), items, counts: [...counts.values()], ...(went.length <= MAX_WENT ? { went } : {}), changed: changed.length, ...(whole ? { whole: { by: [mm(back[0]), mm(-back[2]), mm(back[1])] as [number, number, number], n: whole.n, ...(turn ? { turn: turnSaid(turn) } : {}) } } : {}) }

  /** Metres the element that both had has moved. */
  function apart(o: number, w: number): number { return mm(Math.hypot(...[0, 1, 2].map((k) => (all[w].box[k] + all[w].box[k + 3] - all[o].box[k] - all[o].box[k + 3]) / 2))) }
  /** Those in a hole of an element that is gone: they do not touch it, so the search does not see them. */
  function inside(e: number): number[] {
    if (e < 0) return []
    const b = all[e].box, l: number[] = []
    for (let x = REST; x < n; x++) if ([0, 1, 2].every((k) => all[x].box[k] <= b[k + 3] && b[k] <= all[x].box[k + 3]) && goesThrough(tris(x), tris(e))) l.push(x)
    return l
  }
}

/** What has to be looked at first: something in the way, then something that lost what held it. */
const weight = (i: AffectedItem): number => (i.has === 'cross' ? (i.had === 'hole' ? 6 : 5) : i.has === 'unlike' ? 4 : i.had === 'hole' ? 0 : i.still?.length ? 2 : 3)
