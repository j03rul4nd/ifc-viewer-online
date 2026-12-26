// ─── bridge-decks ─────────────────────────────────────────────────────────────
// THE VIADUCTS OF A SCENE, each as one structure from end to end.
//
// The map cuts a viaduct into a piece per change of tag, and each piece used to
// get its own piers, spaced from its own start: two of them side by side at a
// joint, none for sixty metres, a deck that stopped in the air. Here the pieces
// that run on into each other are joined first, and span, depth and piers are
// decided for the whole run (deck-supports). Where a deck comes down to the
// ground it ends in an abutment; where another deck takes it over, in that one.
//
// A bridge the map calls an arch, a truss or a cable bridge also gets a span of
// that kind over the water it crosses, and no piers under it.
//
// Every depth, pier and form is an ESTIMATE unless a tag said so.
//
// PURE: metres in a local frame.

import type { EarthWay, P2 } from './earthworks'
import { deckKind, joinEvidence, type BridgeEvidence, type BridgeKind, type DeckKind, THROUGH_ROOM_M } from './bridge-form'
import { beamDepthM, deckStretches, placeSupports, SOLID_BELOW_M, type DeckSite, type Support } from './deck-supports'
import type { Steps } from './steps'

/** What a way says of itself that its geometry does not. */
export interface DeckTags { highway?: string; link?: boolean; evidence?: BridgeEvidence; layer: number; oneway?: boolean }

export interface DeckOutline { ring: ReadonlyArray<P2>; holes?: ReadonlyArray<ReadonlyArray<P2>>; evidence?: BridgeEvidence; layer?: number }

export interface DeckPoint extends P2 {
  s: number
  /** Level of the road and of the ground under it, metres. */
  e: number
  g: number
  half: number
  /** Unit vector to the left. */
  nx: number
  ny: number
  /** The highest road, track or deck below, metres, or -Infinity. */
  below: number
  water: boolean
  /** What is under it: the ground, or the water where there is some (`g` is its bed there). */
  low: number
}

export interface DeckRun {
  from: number
  to: number
  /** It stands on the ground all along: walls, no piers. */
  solid: boolean
  depthM: number
  supports: Support[]
}

export interface Deck {
  ids: string[]
  points: DeckPoint[]
  lengthM: number
  functional: EarthWay['functional']
  highway?: string
  link?: boolean
  layer: number
  kind: DeckKind
  metal: boolean
  estimated: boolean
  /** What each end runs into: the ground, another deck, or the edge of the map. */
  ends: ['bank' | 'deck' | 'open', 'bank' | 'deck' | 'open']
  runs: DeckRun[]
  /** Stations carried by an arch, a truss or cables. */
  hung: Array<[number, number]>
  drawn: boolean
  /** Its usual half width, metres. */
  half0: number
}

/** A span that is more than a beam, for every deck of one bridge together. */
export interface GreatSpan {
  kind: Exclude<BridgeKind, 'girder' | 'arch'>
  metal: boolean
  estimated: boolean
  /** Cut across the whole bridge every few metres: right and left edge, level, ground or water. */
  slices: Array<{ s: number; a: P2; b: P2; e: number; g: number; /** The water's level, where it is over water. */ w?: number }>
  lengthM: number
  /** A lower deck of the same bridge that hangs from this one, metres down, by slice. */
  lowerM?: number[]
  ids: string[]
  drawn: boolean
  /** See BridgeForm. */
  through?: boolean
}

/** A bridge drawn with the street, as something that may hang from a higher one. */
export interface StreetDeck { id: string; line: ReadonlyArray<P2 & { e: number }> }

/** `hangs` are the street decks that need no arch of their own: a higher deck's carries them. */
export interface BridgeDecks { decks: Deck[]; spans: GreatSpan[]; byWay: ReadonlyMap<string, Deck>; hangs: ReadonlySet<string>
  /** Mapped outlines with the decks on each: what is between those has a slab too. */
  slabs: Array<{ ring: ReadonlyArray<P2>; holes: ReadonlyArray<ReadonlyArray<P2>>; of: Deck[] }>
  /** Piers with their own plan on the map, and the road over each: its level and how far under it they end. */
  piers: Array<{ ring: ReadonlyArray<P2>; e: number; g: number; underM: number }>
}

const NO_DECKS: BridgeDecks = { decks: [], spans: [], byWay: new Map(), hangs: new Set(), slabs: [], piers: [] }

const STEP_M = 6
const CELL_M = 24
/** Two decks this near in level are one bridge, metres. */
const LEVEL_M = 1.6
/** From the edge of a road below to a pier, metres. */
const VERGE_M = 0.8
/** An arch of iron or a run of cables shorter than this is a beam, metres. */
const LEAST_GREAT_M = 34

const hyp = Math.hypot
const endKey = (p: P2): string => `${Math.round(p.x * 2)}:${Math.round(p.y * 2)}`
const inRing = (x: number, y: number, r: ReadonlyArray<P2>): boolean => {
  let c = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    if ((r[i].y > y) !== (r[j].y > y) && x < ((r[j].x - r[i].x) * (y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) c = !c
  }
  return c
}

interface Near { way: EarthWay; d: number; e: number; dx: number; dy: number }

/** What is near a point, among the ways that carry or are carried. */
export class WayGrid {
  private readonly cells = new Map<string, Array<{ way: EarthWay; i: number }>>()
  constructor(ways: ReadonlyArray<EarthWay>) {
    for (const way of ways) for (let i = 0; i + 1 < way.points.length; i++) {
      const a = way.points[i], b = way.points[i + 1], r = way.halfWidthM + 12
      for (let x = Math.floor((Math.min(a.x, b.x) - r) / CELL_M); x <= Math.floor((Math.max(a.x, b.x) + r) / CELL_M); x++) {
        for (let y = Math.floor((Math.min(a.y, b.y) - r) / CELL_M); y <= Math.floor((Math.max(a.y, b.y) + r) / CELL_M); y++) {
          const k = `${x}:${y}`, l = this.cells.get(k)
          if (l) l.push({ way, i }); else this.cells.set(k, [{ way, i }])
        }
      }
    }
  }
  *near(x: number, y: number): Generator<Near> {
    for (const { way, i } of this.cells.get(`${Math.floor(x / CELL_M)}:${Math.floor(y / CELL_M)}`) ?? []) {
      const a = way.points[i], b = way.points[i + 1], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l2)) : 0, l = Math.sqrt(l2) || 1
      yield { way, d: hyp(x - a.x - dx * t, y - a.y - dy * t), e: way.elevationM[i] + (way.elevationM[i + 1] - way.elevationM[i]) * t, dx: dx / l, dy: dy / l }
    }
  }
}

/** Ways joined into runs: each goes on into the straightest one that takes it over at its level. */
function chains(ways: ReadonlyArray<EarthWay>, tags: (id: string) => DeckTags): Array<Array<{ way: EarthWay; back: boolean }>> {
  const at = new Map<string, Array<{ way: EarthWay; end: 0 | 1 }>>()
  const lead = (w: EarthWay, end: 0 | 1): P2 => {
    const n = w.points.length, p = end === 0 ? w.points[0] : w.points[n - 1], q = end === 0 ? w.points[1] : w.points[n - 2], l = hyp(p.x - q.x, p.y - q.y) || 1
    return { x: (p.x - q.x) / l, y: (p.y - q.y) / l }
  }
  for (const way of ways) for (const end of [0, 1] as const) {
    const k = endKey(way.points[end === 0 ? 0 : way.points.length - 1]), l = at.get(k)
    if (l) l.push({ way, end }); else at.set(k, [{ way, end }])
  }
  const mate = new Map<string, { way: EarthWay; end: 0 | 1 }>()
  for (const here of at.values()) {
    const pairs: Array<{ i: number; j: number; k: number }> = []
    here.forEach((a, i) => here.forEach((b, j) => {
      if (j <= i || a.way === b.way || a.way.functional !== b.way.functional || a.way.drawn !== b.way.drawn) return
      const u = lead(a.way, a.end), v = lead(b.way, b.end), straight = -(u.x * v.x + u.y * v.y)
      if (straight < 0.82) return
      const same = tags(a.way.id), other = tags(b.way.id)
      pairs.push({ i, j, k: straight + (same.link === other.link ? 0.2 : 0) - Math.abs(a.way.halfWidthM - b.way.halfWidthM) * 0.02 })
    }))
    const taken = new Set<number>()
    for (const { i, j } of pairs.sort((p, q) => q.k - p.k)) {
      if (taken.has(i) || taken.has(j)) continue
      taken.add(i); taken.add(j)
      mate.set(`${here[i].way.id}:${here[i].end}`, here[j]); mate.set(`${here[j].way.id}:${here[j].end}`, here[i])
    }
  }
  const left = new Set(ways.map((w) => w.id)), out: Array<Array<{ way: EarthWay; back: boolean }>> = []
  for (const seed of ways) {
    if (!left.has(seed.id)) continue
    left.delete(seed.id)
    const run = [{ way: seed, back: false }]
    for (const dir of [1, 0] as const) for (;;) {
      const last = dir ? run[run.length - 1] : run[0]
      const next = mate.get(`${last.way.id}:${dir === 1 ? (last.back ? 0 : 1) : last.back ? 1 : 0}`)
      if (!next || !left.has(next.way.id)) break
      left.delete(next.way.id)
      const piece = { way: next.way, back: dir === 1 ? next.end === 1 : next.end === 0 }
      if (dir) run.push(piece); else run.unshift(piece)
    }
    out.push(run)
  }
  return out
}

/** One line for a run of ways, a point every few metres. */
function lineOf(run: ReadonlyArray<{ way: EarthWay; back: boolean }>, world: { grid: WayGrid; water: (x: number, y: number) => boolean; level: (x: number, y: number) => number | null }): DeckPoint[] {
  const raw: Array<P2 & { e: number; g: number; half: number }> = []
  for (const { way, back } of run) {
    const idx = way.points.map((_, i) => (back ? way.points.length - 1 - i : i))
    for (const i of idx) {
      const p = way.points[i], q = { x: p.x, y: p.y, e: way.elevationM[i], g: way.groundM[i], half: way.halfWidthM }, last = raw[raw.length - 1]
      if (last && hyp(last.x - q.x, last.y - q.y) < 0.05) { last.half = Math.max(last.half, q.half); continue }
      if (last) {
        const l = hyp(last.x - q.x, last.y - q.y), n = Math.ceil(l / STEP_M)
        for (let k = 1; k < n; k++) {
          const t = k / n, mix = (a: number, b: number): number => a + (b - a) * t
          raw.push({ x: mix(last.x, q.x), y: mix(last.y, q.y), e: mix(last.e, q.e), g: mix(last.g, q.g), half: mix(last.half, q.half) })
        }
      }
      raw.push(q)
    }
  }
  const ids = new Set(run.map((r) => r.way.id))
  let s = 0
  return raw.map((p, i): DeckPoint => {
    if (i) s += hyp(p.x - raw[i - 1].x, p.y - raw[i - 1].y)
    const a = raw[Math.max(0, i - 1)], b = raw[Math.min(raw.length - 1, i + 1)], l = hyp(b.x - a.x, b.y - a.y) || 1
    const n = { nx: -(b.y - a.y) / l, ny: (b.x - a.x) / l }
    let below = -Infinity
    for (const v of [-0.85, 0, 0.85]) for (const q of world.grid.near(p.x + n.nx * p.half * v, p.y + n.ny * p.half * v)) {
      if (!ids.has(q.way.id) && q.way.structure !== 'tunnel' && q.way.functional !== 'pedestrian' && q.d < q.way.halfWidthM + 0.5 && p.e - q.e > 2) below = Math.max(below, q.e)
    }
    const level = world.level(p.x, p.y)
    return { ...p, ...n, s, below, water: level !== null || world.water(p.x, p.y), low: level ?? p.g }
  })
}

/** Everything about a deck at a station. */
export function deckAt(points: ReadonlyArray<DeckPoint>, s: number): DeckPoint {
  let lo = 0, hi = points.length - 1
  while (hi - lo > 1) { const k = (lo + hi) >> 1; if (points[k].s <= s) lo = k; else hi = k }
  const a = points[lo], b = points[hi], t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1))), mix = (p: number, q: number): number => p + (q - p) * t
  const nx = mix(a.nx, b.nx), ny = mix(a.ny, b.ny), l = hyp(nx, ny) || 1
  return { x: mix(a.x, b.x), y: mix(a.y, b.y), s, e: mix(a.e, b.e), g: mix(a.g, b.g), half: mix(a.half, b.half), nx: nx / l, ny: ny / l,
    below: Math.max(a.below, b.below), water: t < 0.5 ? a.water : b.water, low: mix(a.low, b.low) }
}

function* greatSpans(decks: Deck[], outlines: ReadonlyArray<DeckOutline>, tags: (id: string) => DeckTags, street: ReadonlyArray<StreetDeck>, hangs: Set<string>): Steps<GreatSpan[]> {
  const out: GreatSpan[] = [], below: Deck[] = []
  const wants = (e: BridgeEvidence | undefined): boolean => /arch|truss|cable|suspension|cantilever/.test(e?.structure ?? '') || /bowstring|tied/.test(e?.structure ?? '')
  const groups: Array<{ evidence: Array<BridgeEvidence | undefined>; of: Deck[]; inside: (p: P2) => boolean }> = []
  const taken = new Set<Deck>()
  for (const o of outlines) {
    yield
    const on = decks.filter((d) => {
      const n = d.points.filter((p) => inRing(p.x, p.y, o.ring)).length
      return n > 2 && (n > d.points.length * 0.5 || (n * STEP_M) > LEAST_GREAT_M)
    })
    // Two decks over each other share a plan: the layer says which outline is whose.
    const own = o.layer ? on.filter((d) => d.layer === o.layer) : on
    const evidence = [o.evidence, ...own.flatMap((d) => d.ids.map((id) => tags(id).evidence))]
    if (!own.length || !evidence.some(wants) || own.every((d) => taken.has(d))) continue
    own.forEach((d) => taken.add(d))
    groups.push({ evidence, of: own, inside: (p) => inRing(p.x, p.y, o.ring) })
  }
  for (const d of [...decks].sort((a, b) => b.lengthM - a.lengthM)) {
    if (taken.has(d) || !d.ids.some((id) => wants(tags(id).evidence))) continue
    const seed = d.points[d.points.length >> 1]
    const on = decks.filter((o) => !taken.has(o) && o.points.some((p) => hyp(p.x - seed.x, p.y - seed.y) < o.half0 + d.half0 + 5 && Math.abs(p.e - seed.e) < LEVEL_M))
    on.forEach((o) => taken.add(o))
    groups.push({ evidence: on.flatMap((o) => o.ids.map((id) => tags(id).evidence)), of: on, inside: () => true })
  }
  for (const g of groups) {
    yield
    const axis = g.of.reduce((a, b) => (b.lengthM * (b.functional === 'pedestrian' ? 0.8 : 1) > a.lengthM * (a.functional === 'pedestrian' ? 0.8 : 1) ? b : a))
    const on = axis.points.filter((p) => g.inside(p) && p.e - p.low > 1.5)
    if (on.length < 4) continue
    // Over the water if there is any, bank to bank; otherwise all of it.
    let from = on[0].s, to = on[on.length - 1].s
    const wet = on.filter((p) => p.water)
    if (wet.length > 2) { from = Math.max(from, wet[0].s - 6); to = Math.min(to, wet[wet.length - 1].s + 6) }
    const lengthM = to - from
    if (lengthM < LEAST_GREAT_M) continue
    const parts = Math.max(8, Math.ceil(lengthM / 6)), slices: GreatSpan['slices'] = []
    for (let i = 0; i <= parts; i++) {
      const c = deckAt(axis.points, from + (lengthM * i) / parts)
      let l = c.half, r = -c.half
      for (const d of g.of) for (const p of d === axis ? [] : [nearest(d, c)]) {
        if (!p || Math.abs(p.e - c.e) > LEVEL_M) continue
        const v = (p.x - c.x) * c.nx + (p.y - c.y) * c.ny
        l = Math.max(l, v + p.half); r = Math.min(r, v - p.half)
      }
      slices.push({ s: i / parts, a: { x: c.x + c.nx * r, y: c.y + c.ny * r }, b: { x: c.x + c.nx * l, y: c.y + c.ny * l }, e: c.e, g: c.g, ...(c.water ? { w: c.low } : {}) })
    }
    calmEdges(slices)
    const said = joinEvidence(g.evidence), structure = said.structure ?? '', room = Math.min(...slices.slice(parts >> 2, -(parts >> 2)).map((c) => c.e - (c.w ?? c.g)))
    const kind: GreatSpan['kind'] = /cable/.test(structure) ? 'cable-stayed' : /suspension/.test(structure) ? 'suspension'
      : /truss|cantilever/.test(structure) ? 'truss' : /bowstring|tied/.test(structure) || room < lengthM / 9 ? 'bowstring' : 'deck-arch'
    // Arches of masonry come many together and fill up to the road (DeckKind
    // 'arches'). A long one for people alone is of iron, however old it is.
    if (/arch|humpback/.test(structure) && !said.metal && !/bowstring|tied/.test(structure) && (said.material ? said.stone : axis.functional === 'pedestrian' ? lengthM < 50 : said.stone || lengthM < 70)) continue
    out.push({ kind, ...(kind === 'truss' && said.old && room < THROUGH_ROOM_M ? { through: true } : {}), metal: said.metal || kind === 'truss' || (kind === 'bowstring' && axis.functional === 'pedestrian'), estimated: !said.material, slices, lengthM, ids: g.of.flatMap((d) => d.ids), drawn: g.of.some((d) => d.drawn && d.functional !== 'railway') || axis.drawn })
    for (const d of g.of) {
      const s0 = nearest(d, deckAt(axis.points, from)), s1 = nearest(d, deckAt(axis.points, to))
      if (s0 && s1 && Math.abs(s1.s - s0.s) > lengthM * 0.4) d.hung.push([Math.min(s0.s, s1.s), Math.max(s0.s, s1.s)])
    }
    // A deck of the same bridge underneath: it hangs from this arch, and has none of its own.
    if (kind === 'deck-arch') {
      const under = (p: P2 & { e: number }): boolean => slices.some((c) => hyp((c.a.x + c.b.x) / 2 - p.x, (c.a.y + c.b.y) / 2 - p.y) < 8 && c.e - p.e > 6)
      const lower = decks.filter((d) => !g.of.includes(d) && d.points.filter(under).length * STEP_M > lengthM * 0.5)
      const street1 = street.filter((d) => d.line.filter(under).length > d.line.length * 0.5)
      const lines = [...lower.map((d) => d.points), ...street1.map((d) => d.line)]
      if (lines.length) {
        out[out.length - 1].lowerM = slices.map((c) => {
          const m = { x: (c.a.x + c.b.x) / 2, y: (c.a.y + c.b.y) / 2 }
          let best = 14, e = c.e
          for (const l of lines) for (const p of l) { const d = hyp(p.x - m.x, p.y - m.y); if (d < best) { best = d; e = p.e } }
          return c.e - e
        })
        for (const d of street1) hangs.add(d.id)
        for (const d of lower) {
          taken.add(d); below.push(d)
          const a = nearest(d, slices[1].a), b = nearest(d, slices[parts - 1].a)
          if (a && b) d.hung.push([Math.min(a.s, b.s), Math.max(a.s, b.s)])
        }
      }
    }
  }
  // The arch of a lower deck that already hangs from the one above.
  return out.filter((g) => !below.some((d) => g.ids.includes(d.ids[0])))
}

/** A lane that joins or leaves is not the edge of the bridge. */
function calmEdges(slices: GreatSpan['slices']): void {
  const wide = slices.map((c) => hyp(c.b.x - c.a.x, c.b.y - c.a.y)).sort((a, b) => a - b)[slices.length >> 1]
  for (const c of slices) {
    const w = hyp(c.b.x - c.a.x, c.b.y - c.a.y) || 1, k = wide / w, m = { x: (c.a.x + c.b.x) / 2, y: (c.a.y + c.b.y) / 2 }
    c.a = { x: m.x + (c.a.x - m.x) * k, y: m.y + (c.a.y - m.y) * k }
    c.b = { x: m.x + (c.b.x - m.x) * k, y: m.y + (c.b.y - m.y) * k }
  }
}

function nearest(d: Deck, p: P2): DeckPoint | null {
  let best: DeckPoint | null = null, at = 40
  for (const q of d.points) { const l = hyp(q.x - p.x, q.y - p.y); if (l < at) { at = l; best = q } }
  return best
}

const middle = (ring: ReadonlyArray<P2>): P2 => ({ x: (Math.min(...ring.map((p) => p.x)) + Math.max(...ring.map((p) => p.x))) / 2, y: (Math.min(...ring.map((p) => p.y)) + Math.max(...ring.map((p) => p.y))) / 2 })

/** The point of a deck over a mapped pier, if it passes over it. */
function standsUnder(d: Deck, ring: ReadonlyArray<P2>): DeckPoint | null {
  let best: DeckPoint | null = null, at = Infinity
  const c = middle(ring)
  for (const p of d.points) if (p.e - p.g > 1.5 && (inRing(p.x, p.y, ring) || ring.some((q) => hyp(q.x - p.x, q.y - p.y) < p.half))) { const l = hyp(p.x - c.x, p.y - c.y); if (l < at) { at = l; best = p } }
  return best
}

/**
 * `skip` are the ways of bridges drawn with the street (street-bridges): they
 * have a body of their own, and only count as something to run into.
 */
export function* planDecksSteps(
  ways: ReadonlyArray<EarthWay>, tags: (id: string) => DeckTags, skip: (id: string) => boolean,
  outlines: ReadonlyArray<DeckOutline>, water: (x: number, y: number) => boolean,
  street: ReadonlyArray<StreetDeck> = [], mapped: ReadonlyArray<ReadonlyArray<P2>> = [], level: (x: number, y: number) => number | null = () => null,
): Steps<BridgeDecks> {
  const up = ways.filter((w) => w.structure === 'bridge' && !skip(w.id) && w.points.length > 1)
  if (!up.length) return NO_DECKS
  const grid = new WayGrid(ways)
  yield
  const ends = new Map<string, EarthWay[]>()
  for (const w of ways) for (const p of [w.points[0], w.points[w.points.length - 1]]) { const k = endKey(p), l = ends.get(k); if (l) l.push(w); else ends.set(k, [w]) }
  const decks: Deck[] = []
  for (const run of chains([...up].sort((a, b) => a.id.localeCompare(b.id)), tags)) {
    yield
    const points = lineOf(run, { grid, water, level })
    if (points.length < 2) continue
    const ids = run.map((r) => r.way.id), mine = new Set(ids), main = tags(run.reduce((a, b) => (b.way.stationM[b.way.stationM.length - 1] > a.way.stationM[a.way.stationM.length - 1] ? b : a)).way.id)
    const endOf = (p: DeckPoint): 'bank' | 'deck' | 'open' => {
      const on = (ends.get(endKey(p)) ?? []).filter((w) => !mine.has(w.id))
      if (on.some((w) => w.structure === 'bridge' && w.functional === run[0].way.functional)) return 'deck'
      if (on.length) return 'bank'
      // No node of its own, but it lies on another deck, or in a street.
      for (const q of grid.near(p.x, p.y)) if (!mine.has(q.way.id) && q.d < q.way.halfWidthM && Math.abs(q.e - p.e) < 0.8) return q.way.structure === 'bridge' ? 'deck' : 'bank'
      return 'open'
    }
    const half = points.map((p) => p.half).sort((a, b) => a - b)[points.length >> 1]
    decks.push({ ids, points, lengthM: points[points.length - 1].s, functional: run[0].way.functional, highway: main.highway, link: main.link, layer: main.layer,
      kind: 'beams', metal: false, estimated: true, ends: [endOf(points[0]), endOf(points[points.length - 1])], runs: [], hung: [], drawn: run[0].way.drawn, half0: half })
  }
  const hangs = new Set<string>(), spans = yield* greatSpans(decks, outlines, tags, street, hangs)
  // ── Beams and piers, the longest deck first and the others in line with it ──
  const rows: Array<P2 & { e: number; half: number }> = []
  for (const d of [...decks].sort((a, b) => b.lengthM - a.lengthM)) {
    yield
    const said = d.ids.map((id) => tags(id).evidence), mine = new Set(d.ids), at = (s: number): DeckPoint => deckAt(d.points, s)
    for (const o of outlines) if (o.evidence && (o.layer === undefined || o.layer === d.layer) && d.points.filter((p) => inRing(p.x, p.y, o.ring)).length > d.points.length * 0.6) said.push(o.evidence)
    const site: DeckSite = {
      clearM: (s) => { const p = at(s); return p.e - p.low },
      overM: (s) => { const p = at(s); return p.below === -Infinity ? Infinity : p.e - p.below },
      water: (s) => at(s).water,
      free: (s, v, r) => {
        const p = at(s), x = p.x + p.nx * v, y = p.y + p.ny * v
        for (const q of grid.near(x, y)) {
          if (mine.has(q.way.id) || q.way.structure === 'tunnel' || q.way.functional === 'pedestrian') continue
          if (q.d < q.way.halfWidthM + VERGE_M + r && p.e - q.e > 2) return false
        }
        return true
      },
    }
    const stretches = deckStretches(d.points.map((p) => p.s), site), air = stretches.filter((r) => !r.solid)
    const lengthM = Math.max(0, ...air.map((r) => r.to - r.from)), heightM = Math.max(...d.points.map((p) => p.e - p.low))
    // A deck that an arch or cables carry is not itself a row of arches.
    Object.assign(d, deckKind(d.hung.length ? said.map((e) => e && { ...e, structure: undefined }) : said, { functional: d.functional, highway: d.highway, link: d.link, widthM: d.half0 * 2, lengthM, heightM }))
    const near = rows.flatMap((r) => { const p = nearest(d, r); return p && Math.abs(p.e - r.e) < LEVEL_M * 1.5 && hyp(p.x - r.x, p.y - r.y) < p.half + r.half + 5 ? [p.s + (r.x - p.x) * p.ny - (r.y - p.y) * p.nx] : [] })
    const given = mapped.flatMap((ring) => standsUnder(d, ring)?.s ?? [])
    d.runs = stretches.map((r, i): DeckRun => {
      if (r.solid) return { ...r, depthM: 0, supports: [] }
      const held = [i > 0 || d.ends[0] !== 'deck', i < stretches.length - 1 || d.ends[1] !== 'deck'] as const
      // Where the map has the pier, none of ours stands beside it.
      const ours = placeSupports(site, d.kind, d.half0, r.from, r.to, held, near, d.hung), supports = ours.filter((p) => !given.some((s) => Math.abs(s - p.s) < 16))
      const stops = [...supports, ...given.filter((s) => s > r.from && s < r.to).map((s) => ({ s })), ...d.hung.flatMap(([a, b]) => Array.from({ length: Math.ceil((b - a) / 10) + 1 }, (_, k) => ({ s: a + k * 10 })))].sort((a, b) => a.s - b.s)
      return { ...r, supports, depthM: beamDepthM(site, d.kind, r.from, r.to, stops) }
    })
    for (const r of d.runs) for (const p of r.supports) { const c = at(p.s); rows.push({ x: c.x, y: c.y, e: c.e, half: c.half }) }
  }
  const byWay = new Map<string, Deck>()
  for (const d of decks) for (const id of d.ids) byWay.set(id, d)
  const slabs = outlines.flatMap((o) => {
    const on = decks.filter((d) => d.points.some((p) => p.e - p.g > SOLID_BELOW_M && inRing(p.x, p.y, o.ring))), level = o.layer ? on.filter((d) => d.layer === o.layer) : on
    // One over the other: the outline is the upper one's, as its top is (outlineFollows).
    const of = level.filter((d) => !d.points.some((p) => inRing(p.x, p.y, o.ring) && level.some((u) => u !== d && u.points.some((q) => q.e - p.e > 3 && hyp(q.x - p.x, q.y - p.y) < 8 && inRing(q.x, q.y, o.ring)))))
    return of.length ? [{ ring: o.ring, holes: o.holes ?? [], of }] : []
  })
  const piers = mapped.flatMap((ring) => {
    const over = decks.flatMap((d) => { const p = standsUnder(d, ring); return p ? [{ e: p.e, g: p.g, underM: (d.runs.find((r) => p.s >= r.from && p.s <= r.to)?.depthM || 1) + 0.1 }] : [] })
    const c = middle(ring)
    for (const d of over.length ? [] : street) for (const p of d.line) if (hyp(p.x - c.x, p.y - c.y) < 15) over.push({ e: p.e, g: p.e - 5, underM: 1.4 })
    const least = over.sort((a, b) => a.e - a.underM - b.e + b.underM)[0]
    return least ? [{ ring, ...least }] : []
  })
  return { decks, spans, byWay, hangs, slabs, piers }
}
