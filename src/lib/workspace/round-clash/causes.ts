// ─── From crossings to decisions ─────────────────────────────────────────────
// "127 clashes, 6 decisions." No guessing: five rules, tried in the order of
// `CauseKind`, and each one says something a person can check on screen. What no
// rule explains stays alone, and is counted alone.
//
// Pure. The order of the input does not matter, the same crossings give the same
// causes with the same ids, and every crossing is in exactly one cause.

import { hash32 } from '../../clash/quality'
import { elementKey, pairKey, plainRank } from './basics'
import type { MovedModel } from './moved'
import type { CauseKind, ClashCause, ClashElement, ClashSide, RoundClash } from './types'

/** One element explains its crossings from this many on… */
const ONE_LEAST = 4
/** …and when it has this many times more of them than any of the elements it crosses. */
const ONE_OVER = 2
/** The same pair of types: at least so many crossings, on so many storeys. */
const REPEAT_LEAST = 3, REPEAT_STOREYS = 2
/** On so many storeys when what repeats is the place in plan: a riser. */
const RISER_STOREYS = 3
/** Metres. The same height over the floor; the same place in plan. */
const SAME_HEIGHT = 0.3, SAME_PLACE = 1
/** Metres. Floors nearer than this are one storey: "Level 2" and "Level 2 TOS", 15 cm below. */
const ONE_STOREY = 1

interface Item { i: number; c: RoundClash; key: string; ka: string; kb: string; /** Pair of sides. */ sides: string; level: number }

const by = <T,>(list: readonly T[], key: (x: T) => string | null): Array<[string, T[]]> => {
  const m = new Map<string, T[]>()
  for (const x of list) { const k = key(x); if (k !== null) { const l = m.get(k); if (l) l.push(x); else m.set(k, [x]) } }
  return [...m].sort((p, q) => (p[0] < q[0] ? -1 : 1))
}
const most = (list: readonly string[]): string => by(list, (x) => x).sort((p, q) => q[1].length - p[1].length)[0]?.[0] ?? ''
const distinct = (list: readonly string[]): number => new Set(list).size

/** Groups of numbers no wider than `width`, from the lowest up. */
function bands<T>(list: readonly T[], value: (x: T) => number, width: number): T[][] {
  const out: T[][] = []
  let start = -Infinity
  for (const x of [...list].sort((p, q) => value(p) - value(q))) { if (value(x) - start > width) { out.push([]); start = value(x) } out[out.length - 1].push(x) }
  return out
}

/** Storeys by height, because each discipline calls them its own way. */
function storeysOf(clashes: readonly RoundClash[]): { level: (e: ClashElement) => number; name: (level: number) => string } {
  const seen: Array<{ s: string; z: number; d: number }> = [], bare: string[] = []
  const known = new Set<string>()
  for (const c of clashes) for (const e of [c.a, c.b]) {
    const k = `${e.d}|${e.s ?? ''}|${e.z ?? ''}`
    if (known.has(k)) continue
    known.add(k)
    if (e.z !== undefined) seen.push({ s: e.s ?? '', z: e.z, d: e.d }); else if (e.s) bare.push(e.s)
  }
  const levels = bands(seen, (x) => x.z, ONE_STOREY), byZ = new Map<number, number>(), byName = new Map<string, number>(), names: string[] = []
  levels.forEach((l, i) => {
    // The name given by the first model that has one.
    names[i] = [...l].sort((p, q) => p.d - q.d || p.z - q.z || (p.s < q.s ? -1 : 1)).find((x) => x.s)?.s ?? ''
    for (const x of l) { byZ.set(x.z, i); if (x.s && !byName.has(x.s)) byName.set(x.s, i) }
  })
  for (const s of [...new Set(bare)].sort()) if (!byName.has(s)) { byName.set(s, names.length); names.push(s) }
  return { level: (e) => (e.z !== undefined ? byZ.get(e.z)! : byName.get(e.s ?? '') ?? -1), name: (l) => names[l] ?? '' }
}

export function causesOf(clashes: readonly RoundClash[], sides: readonly ClashSide[], moved: readonly MovedModel[] = []): ClashCause[] {
  const storeys = storeysOf(clashes), done = new Set<number>(), out: ClashCause[] = []
  // Sorted once by what they are: from here on, where each came in the list is forgotten.
  const all: Item[] = clashes.map((c, i) => {
    const level = storeys.level(c.a)
    return { i, c, key: pairKey(c), ka: elementKey(c.a, c.at), kb: elementKey(c.b, c.at), sides: `${c.a.d}~${c.b.d}`, level: level >= 0 ? level : storeys.level(c.b) }
  }).sort((p, q) => (p.key < q.key ? -1 : p.key > q.key ? 1 : p.i - q.i))
  const left = (kind?: RoundClash['kind']): Item[] => all.filter((x) => !done.has(x.i) && (!kind || x.c.kind === kind))
  /** The chain and not the position of the side: a side more or less in the project must not change the ids. */
  const stable = (x: Item): string => [x.c.a, x.c.b].map((e) => `${sides[e.d]?.stream ?? e.d}|${e.g || `${e.n}|${x.c.at.join()}`}`).join('~')

  const add = (kind: CauseKind, items: readonly Item[], params: ClashCause['params'] = {}, main?: ClashElement): void => {
    for (const x of items) done.add(x.i)
    // `main` goes first in the sentence, so its class goes first too.
    const flip = (x: Item): boolean => !!main && x.c.b.d === main.d && x.c.b.g === main.g && x.c.b.n === main.n
    const levels = [...new Set(items.map((x) => x.level))].sort((p, q) => p - q)
    const first = items.map((x) => (flip(x) ? x.c.b : x.c.a)), second = items.map((x) => (flip(x) ? x.c.a : x.c.b))
    out.push({
      id: `${kind}-${hash32(items.map(stable).sort().join('\n')).toString(36)}`,
      kind, clashes: items.map((x) => x.i), ...(main ? { main } : {}),
      classes: [most(first.map((e) => e.c)), most(second.map((e) => e.c))],
      storeys: levels.map(storeys.name).filter(Boolean),
      params: { n: items.length, a: distinct(items.map((x) => (flip(x) ? x.kb : x.ka))), b: distinct(items.map((x) => (flip(x) ? x.ka : x.kb))), kindsB: distinct(second.map((e) => e.c)), sideA: first[0].d, sideB: second[0].d, ...params },
      show: [...items].sort((p, q) => (q.c.depth ?? 0) - (p.c.depth ?? 0) || (p.key < q.key ? -1 : 1))[0].i,
    })
  }

  // 1. A model out of place: ./moved has already proven it, crossing by crossing.
  for (const m of [...moved].sort((p, q) => q.clashes.length - p.clashes.length || p.a - q.a || p.b - q.b)) {
    const mine = new Set(m.clashes), items = left('hard').filter((x) => mine.has(x.i))
    if (items.length) add('moved-model', items, { by: Math.round(Math.hypot(...m.by) * 1000) / 1000, x: m.by[0], y: m.by[1], z: m.by[2], twins: m.twins })
  }

  // 2. Copies. One per model: whoever made it cleans it once.
  for (const [, items] of by(left('duplicate'), (x) => x.sides)) add('duplicates', items)

  // 3. One element against another model: the one with the most crossings, again and again.
  const one = new Map<string, { e: ClashElement; items: Item[] }>(), keyA = (x: Item): string => `${x.ka}>${x.c.b.d}`, keyB = (x: Item): string => `${x.kb}>${x.c.a.d}`
  for (const x of left('hard')) for (const [k, e] of [[keyA(x), x.c.a], [keyB(x), x.c.b]] as const) { const o = one.get(k); if (o) o.items.push(x); else one.set(k, { e, items: [x] }) }
  for (;;) {
    const rivals = (k: string, x: Item): number => one.get(keyA(x) === k ? keyB(x) : keyA(x))!.items.length
    const best = [...one].filter(([, o]) => o.items.length >= ONE_LEAST).sort((p, q) => q[1].items.length - p[1].items.length || (p[0] < q[0] ? -1 : 1))
      .find(([k, o]) => o.items.every((x) => o.items.length >= ONE_OVER * rivals(k, x)))
    if (!best) break
    const [k, { e, items }] = best
    add('one-element', items, {}, e)
    for (const x of items) { const o = one.get(keyA(x) === k ? keyB(x) : keyA(x))!; o.items = o.items.filter((y) => y !== x) }
    one.delete(k)
  }

  // 4. The same two types, storey after storey. Only with types: "a pipe and a beam" is not a detail that repeats.
  for (const [, items] of by(left('hard'), (x) => (x.c.a.t && x.c.b.t ? `${x.sides}|${x.c.a.c}|${x.c.a.t}|${x.c.b.c}|${x.c.b.t}` : null))) {
    const types = { typeA: items[0].c.a.t!, typeB: items[0].c.b.t! }, levels = (l: readonly Item[]): number => new Set(l.map((x) => x.level)).size
    // The height over the storey of one or of the other: a frame that meets the slab at its foot
    // and at its head is at one height for the slabs and at two for the frames. The one that says it in fewer.
    const over = (own: (x: Item) => number | undefined): { l: Item[]; height: number }[] => {
      const height = (x: Item): number => (x.c.mid ?? x.c.at[2]) - own(x)!
      return bands(items.filter((x) => own(x) !== undefined), height, SAME_HEIGHT).filter((l) => l.length >= REPEAT_LEAST && levels(l) >= REPEAT_STOREYS)
        .map((l) => ({ l, height: Math.round((height(l[0]) + height(l[l.length - 1])) * 50) / 100 }))
    }
    const ways = [over((x) => x.c.a.z), over((x) => x.c.b.z)], covered = (w: typeof ways[number]): number => w.reduce((n, g) => n + g.l.length, 0)
    const way = covered(ways[1]) > covered(ways[0]) || (covered(ways[1]) === covered(ways[0]) && ways[1].length < ways[0].length) ? ways[1] : ways[0]
    for (const { l, height } of way) add('repeated', l, { ...types, where: 'height', height, storeys: levels(l) })
    for (const col of bands(items.filter((x) => !done.has(x.i)), (x) => x.c.at[0], SAME_PLACE)) for (const l of bands(col, (x) => x.c.at[1], SAME_PLACE)) {
      if (l.length >= REPEAT_LEAST && levels(l) >= RISER_STOREYS) add('repeated', l, { ...types, where: 'plan', storeys: levels(l) })
    }
  }

  // 5. The same against the same, on one storey. 6. What is left.
  for (const [, items] of by(left('hard'), (x) => `${x.sides}|${x.c.a.c}|${x.c.b.c}|${x.level}`)) add(items.length > 1 ? 'same-pair' : 'single', items)
  for (const x of left()) add('single', [x])

  // The one that settles the most, first; among equals, the one that anybody sees.
  return out.sort((p, q) => q.clashes.length - p.clashes.length || plainRank(p.classes) - plainRank(q.classes) || (p.id < q.id ? -1 : 1))
}
