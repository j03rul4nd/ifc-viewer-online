// ─── city-decks ───────────────────────────────────────────────────────────────
// Which streets of a far-city tile leave the ground, and how high.
//
// The heights are the district's own solver's (vertical-network) over the same
// tile's ways, so a viaduct leaves the district and goes on at one level. The
// solver sees one tile at a time: near the tile's edge, and near a point where
// a district way hands over, its answer is eased onto a level both sides know.
//
// ESTIMATED: no height is in the tiles. A deck is as high as what it crosses
// needs, and piers are spaced as the district spaces them.
//
// Metres around the cell's centre, like city-streets. Pure.

import * as THREE from 'three'
import { solveVerticalNetwork, sampleProfile } from './vertical-network'
import { DECK_DEPTH_M } from './deck-profile'
import { cutLine, lengthM, wayKind, type OwnedWay, type Piece, type StreetLine } from './city-streets'
import type { Pt } from './city-cells'

/** Height over the ground of a line, metres, `at` metres along it. */
export type HeightAt = (at: number, p: Pt) => number

/** Ways this near a bridge are solved with it: room for its ramps. */
const REACH_M = 260
/** A solved height is eased onto the shared one over this distance. */
const EASE_M = 70
/** Lower than this a street lies on the ground. */
export const RAISED_M = 0.3
/** Level of a deck where only its layer is known: clearance and deck, as the solver's default. */
const LAYER_M = 5.5

/** Steepest slope an eased height adds. */
const EASE_GRADE = 0.07

type Line = { line: StreetLine; pts: Pt[] }
type Box = { x0: number; y0: number; x1: number; y1: number }

/** A level that must be met at a point, by the lines in `on` (null = every raised one of its layer). */
interface Pin { p: Pt; layer: number; on: Set<string> | null; shift: number; reach: number }

const boxOf = (pts: readonly Pt[]): Box => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
  return { x0, y0, x1, y1 }
}

const pin = (p: Pt, layer: number, on: Set<string> | null, shift: number): Pin =>
  ({ p, layer, on, shift, reach: Math.max(EASE_M, (1.5 * Math.abs(shift)) / EASE_GRADE) })

/** The lines joined to one that passes `p`, as far as `reach`: a ramp there lifts all of them. */
function joinedAt(p: Pt, lines: readonly Line[], reach: number): Set<string> {
  const on = new Set<string>(), queue: Pt[] = [p]
  const near = lines.filter((l) => l.pts.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < reach))
  while (queue.length > 0) {
    const at = queue.pop()!
    for (const l of near) {
      if (on.has(l.line.id) || stationOf(l.pts, at) === null) continue
      on.add(l.line.id)
      for (const q of [l.pts[0], l.pts[l.pts.length - 1]]) if (Math.hypot(q.x - p.x, q.y - p.y) < reach) queue.push(q)
    }
  }
  return on
}

/**
 * Heights of the lines that leave the ground, by line id. `lines` is the whole
 * tile (every cell of it gets the same answer), `tile` its square in metres.
 */
export function solveHeights(lines: ReadonlyArray<Line>, groundM: (p: Pt) => number, tile: Box, owned: readonly OwnedWay[]): Map<string, HeightAt> {
  const bridges = lines.filter((l) => l.line.vertical.structure === 'bridge').map((l) => boxOf(l.pts))
  const free = new Map<string, { line: Line; layer: number; at: (s: number) => number }>()
  if (bridges.length > 0) {
    const near = lines.filter((l) => {
      const b = boxOf(l.pts)
      return bridges.some((d) => b.x0 < d.x1 + REACH_M && b.x1 > d.x0 - REACH_M && b.y0 < d.y1 + REACH_M && b.y1 > d.y0 - REACH_M)
    })
    const byId = new Map(near.map((l) => [l.line.id, l]))
    for (const s of solveVerticalNetwork(
      near.map(({ line, pts }) => ({
        id: line.id, points: pts.map((p) => new THREE.Vector2(p.x, p.y)), functional: line.functional, tags: line.vertical,
      })),
      { mToN: 1, groundM: (x, y) => groundM({ x, y }), snapM: 0.3 },
    )) {
      if (!s.elevationM.some((e, i) => e - s.groundM[i] > RAISED_M)) continue
      const line = byId.get(s.wayId)!, sampler = sampleProfile(s)
      free.set(s.wayId, {
        line, layer: line.line.vertical.structure === 'bridge' ? Math.max(1, line.line.vertical.layer) : 0,
        at: (d) => { const v = sampler.atStation(d); return v.elevationM - v.groundM },
      })
    }
  }

  const pins: Pin[] = []
  // Where a raised way crosses the tile's edge, the next tile solves it on its own.
  const inTile = (p: Pt): boolean => p.x > tile.x0 && p.x < tile.x1 && p.y > tile.y0 && p.y < tile.y1
  for (const { line, layer, at } of free.values()) {
    for (const run of cutLine(line.pts, inTile)) {
      for (const [p, s] of [[run.pts[0], run.at], [run.pts[run.pts.length - 1], run.at + lengthM(run.pts)]] as Array<[Pt, number]>) {
        if (Math.min(Math.abs(p.x - tile.x0), Math.abs(p.x - tile.x1), Math.abs(p.y - tile.y0), Math.abs(p.y - tile.y1)) < 0.5) pins.push(pin(p, layer, null, layer * LAYER_M - at(s)))
      }
    }
  }
  // Where a district way stops, its level is what the streets it meets start at.
  for (const w of owned) for (const [p, above] of [[w.pts[0], w.aboveM[0]], [w.pts[w.pts.length - 1], w.aboveM[1]]] as Array<[Pt, number]>) {
    if (!inTile(p)) continue
    // Like with like: the end of a metro viaduct does not lift the street under it.
    const alike = lines.filter((l) => wayKind(l.line.kind, l.line.cls) === w.kind)
    const on = alike.filter((l) => stationOf(l.pts, p) !== null)
    const own = on.map((l) => free.get(l.line.id)).find((f) => f)
    const shift = above - (own ? own.at(stationOf(own.line.pts, p)!) : 0)
    if (on.length === 0 || Math.abs(shift) < RAISED_M) continue
    const q = pin(p, -1, null, shift)
    pins.push({ ...q, on: joinedAt(p, alike, q.reach) })
  }

  // An end that nothing joins comes out of a tunnel, or just stops: it is on the ground.
  for (const { line, layer, at } of free.values()) {
    if (layer === 0) continue
    for (const [p, s] of [[line.pts[0], 0], [line.pts[line.pts.length - 1], lengthM(line.pts)]] as Array<[Pt, number]>) {
      if (!inTile(p) || pins.some((q) => q.on?.has(line.line.id) && Math.hypot(q.p.x - p.x, q.p.y - p.y) < 1)) continue
      if (lines.some((l) => l.line.id !== line.line.id && l.line.kind === line.line.kind && stationOf(l.pts, p) !== null)) continue
      pins.push(pin(p, -1, new Set([line.line.id]), -at(s)))
    }
  }

  const out = new Map<string, HeightAt>()
  const ids = new Set([...free.keys(), ...pins.flatMap((q) => [...(q.on ?? [])])])
  for (const id of ids) {
    const own = free.get(id), at = own?.at ?? ((): number => 0)
    const mine = pins.filter((q) => (q.on ? q.on.has(id) : own !== undefined && q.layer === own.layer))
    out.set(id, mine.length === 0 ? at : (s, p) => {
      let best = 1, shift = 0
      for (const q of mine) {
        const d = Math.hypot(q.p.x - p.x, q.p.y - p.y) / q.reach
        if (d < best) { best = d; const t = 1 - d; shift = q.shift * t * t * (3 - 2 * t) }
      }
      return Math.max(0, at(s) + shift)
    })
  }
  return out
}

/** Metres along `pts` where it passes within a metre and a half of `p`, or null. */
function stationOf(pts: readonly Pt[], p: Pt): number | null {
  let s = 0
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy)
    if (len > 0) {
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (len * len)))
      if (Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy) < 1.5) return s + t * len
    }
    s += len
  }
  return null
}

/** A stretch of street off the ground, with a height at each of its points. */
export interface DeckRun extends Piece { above: number[]; bridge: boolean }

/** Split what a cell draws into what lies on the ground and what stands off it. */
export function splitRaised(pieces: readonly Piece[], heights: ReadonlyMap<string, HeightAt>): { flat: Piece[]; decks: DeckRun[] } {
  const flat: Piece[] = [], decks: DeckRun[] = []
  for (const piece of pieces) {
    const h = heights.get(piece.line.id)
    if (!h) { flat.push(piece); continue }
    const total = lengthM(piece.pts)
    const part = (want: boolean): Piece[] => cutLine(piece.pts, (p, _d, at) => (h(piece.at + at, p) > RAISED_M) === want)
      .filter((r) => lengthM(r.pts) > 0.3)
      .map((r) => ({
        line: piece.line, pts: r.pts, at: piece.at + r.at,
        joinA: r.at < 0.1 ? piece.joinA : undefined, joinB: r.at + lengthM(r.pts) > total - 0.1 ? piece.joinB : undefined,
      }))
    flat.push(...part(false))
    for (const r of part(true)) {
      const pts: Pt[] = [], above: number[] = []
      let s = 0
      r.pts.forEach((b, i) => {
        const a = i > 0 ? r.pts[i - 1] : b, len = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(len / 10))
        for (let k = i === 0 ? n : 1; k <= n; k++) {
          const p = { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n }
          pts.push(p); above.push(Math.max(0, h(r.at + s + (len * k) / n, p)))
        }
        s += len
      })
      decks.push({ ...r, pts, above, bridge: r.line.vertical.structure === 'bridge' })
    }
  }
  return { flat, decks }
}

/** Decks closer than this in height, where they touch, are one slab. */
const SAME_LEVEL_M = 0.6

/** Do two runs overlap on the plan at different heights? Then neither can be cut out of the other. */
function clash(a: DeckRun, b: DeckRun): boolean {
  const reach = a.line.halfM + b.line.halfM
  const A = boxOf(a.pts), B = boxOf(b.pts)
  if (A.x0 > B.x1 + reach || A.x1 < B.x0 - reach || A.y0 > B.y1 + reach || A.y1 < B.y0 - reach) return false
  const [few, many] = a.pts.length < b.pts.length ? [a, b] : [b, a]
  const at = deckSampler([many])
  return few.pts.some((p, i) => {
    const d = at(p)
    return Math.hypot(d.axis.x - p.x, d.axis.y - p.y) < reach && Math.abs(d.above - few.above[i]) > SAME_LEVEL_M
  })
}

/**
 * Runs that make one structure: a layer of the bridges, or the ramps between
 * them, as long as they are level with each other. A ramp that leaves another
 * one going up is a solid of its own, or its slab would jump between the two.
 */
export function deckGroups(decks: readonly DeckRun[]): DeckRun[][] {
  const by = new Map<string, DeckRun[][]>()
  for (const d of [...decks].sort((a, b) => b.line.rank - a.line.rank)) {
    const key = `${d.bridge ? Math.max(1, d.line.vertical.layer) : 0}|${d.line.functional}`
    const list = by.get(key) ?? []
    const home = list.find((g) => !g.some((o) => clash(o, d)))
    if (home) home.push(d); else list.push([d])
    by.set(key, list)
  }
  return [...by.values()].flat()
}

export const deckDepthM = (run: DeckRun): number => (run.line.kind === 'rail' ? 1.1 : DECK_DEPTH_M[run.line.cls])

export interface DeckPoint {
  run: DeckRun
  /** The point of the axis it hangs from. */
  axis: Pt
  above: number
  /** Where on the run that is: from its point `from`, this far to the next. */
  from: number
  t: number
  /** It lies past the end of the run: the round of a cap, not a side. */
  past: boolean
}

/** The pieces of the runs that may be near a point, each as its run and its end point in it. */
function deckPieces(group: readonly DeckRun[], cell: number): (p: Pt) => ReadonlyArray<[number, number]> {
  // Binned on squares of `cell`, which is how far it sees: 30 m is more than half of any carriageway.
  const bins = new Map<number, Array<[number, number]>>()
  const key = (x: number, y: number): number => (Math.floor(x / cell) + 4096) * 8192 + Math.floor(y / cell) + 4096
  group.forEach((run, r) => {
    for (let i = 1; i < run.pts.length; i++) {
      const a = run.pts[i - 1], b = run.pts[i]
      for (let x = Math.min(a.x, b.x) - cell; x < Math.max(a.x, b.x) + 2 * cell; x += cell) {
        for (let y = Math.min(a.y, b.y) - cell; y < Math.max(a.y, b.y) + 2 * cell; y += cell) {
          const k = key(x, y), list = bins.get(k)
          if (list) list.push([r, i]); else bins.set(k, [[r, i]])
        }
      }
    }
  })
  return (p) => bins.get(key(p.x, p.y)) ?? []
}

/** Finds the axis point a structure hangs from: a deck is level across. */
export function deckSampler(group: readonly DeckRun[], cell = 30): (p: Pt) => DeckPoint {
  const pieces = deckPieces(group, cell)
  return (p) => {
    let best = Infinity, r = 0, i = 1, t = 0, raw = 0
    for (const [ri, si] of pieces(p)) {
      const run = group[ri], a = run.pts[si - 1], b = run.pts[si], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
      if (l2 === 0) continue
      const u = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2, v = Math.max(0, Math.min(1, u))
      // Measured in half widths, so a wide deck keeps its own edge beside a narrow one.
      const d = Math.hypot(p.x - a.x - dx * v, p.y - a.y - dy * v) / run.line.halfM
      if (d < best - 1e-9) { best = d; r = ri; i = si; t = v; raw = u }
    }
    const run = group[r], a = run.pts[i - 1], b = run.pts[i], len = Math.hypot(b.x - a.x, b.y - a.y)
    return {
      run, axis: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
      above: run.above[i - 1] + (run.above[i] - run.above[i - 1]) * t, from: i - 1, t,
      past: (i === 1 && raw * len < -0.05) || (i === run.pts.length - 1 && (raw - 1) * len > 0.05),
    }
  }
}

/** Between two decks of one structure the level goes over in this much of a half width. */
const BLEND = 0.6

/**
 * Height of a structure's surface, from the heights of its runs at their points.
 * Decks that touch may differ by `SAME_LEVEL_M`: taken from the nearest one alone,
 * the surface stepped where the nearest changed.
 */
export function deckSurface(group: readonly DeckRun[], heights: ReadonlyArray<readonly number[]>, cell = 30): (p: Pt) => number {
  const pieces = deckPieces(group, cell)
  return (p) => {
    const near = new Map<number, [d: number, h: number]>()
    let best = Infinity
    for (const [r, i] of pieces(p)) {
      const a = group[r].pts[i - 1], b = group[r].pts[i], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
      if (l2 === 0) continue
      const v = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2))
      const d = Math.hypot(p.x - a.x - dx * v, p.y - a.y - dy * v) / group[r].line.halfM
      if (d < (near.get(r)?.[0] ?? Infinity)) near.set(r, [d, heights[r][i - 1] + (heights[r][i] - heights[r][i - 1]) * v])
      if (d < best) best = d
    }
    let sum = 0, all = 0
    for (const [d, h] of near.values()) {
      const w = Math.max(0, 1 - (d - best) / BLEND) ** 2
      sum += h * w; all += w
    }
    return all > 0 ? sum / all : heights[0][0]
  }
}

/** A bridge as wide as it is mapped: its outline, and the runs that give it its height. */
export interface Slab { shape: { outer: Pt[]; holes: Pt[][] }; leads: DeckRun[] }

const inRing = (p: Pt, r: readonly Pt[]): boolean => {
  let c = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    if ((r[i].y > p.y) !== (r[j].y > p.y) && p.x < ((r[j].x - r[i].x) * (p.y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) c = !c
  }
  return c
}

/** No point of a slab is further than this from an axis: past it nobody knows its height. */
export const SLAB_REACH_M = 40

/**
 * Bridges with a mapped outline: one slab under the carriageway, and the
 * footways on it are its pavement. Without it a wide bridge comes out as three
 * narrow ones side by side. What the district draws (`owned`) is left to it.
 */
export function bridgeSlabs(
  outlines: ReadonlyArray<{ outer: Pt[]; holes: Pt[][]; layer: number }>, decks: readonly DeckRun[], owned: readonly OwnedWay[],
): { slabs: Slab[]; decks: DeckRun[] } {
  const slabs: Slab[] = [], under = new Set<DeckRun>()
  for (const o of outlines) {
    const on = decks.filter((d) => d.bridge && Math.max(1, d.line.vertical.layer) === o.layer
      && d.pts.filter((p) => inRing(p, o.outer)).length > d.pts.length * 0.6)
    const leads = on.filter((d) => d.line.kind === 'road' && d.line.cls === 'vehicular')
    if (leads.length === 0 || owned.some((w) => w.pts.some((p) => inRing(p, o.outer)))) continue
    const at = deckSampler(leads, SLAB_REACH_M)
    if (o.outer.some((p) => { const d = at(p); return Math.hypot(d.axis.x - p.x, d.axis.y - p.y) > SLAB_REACH_M })) continue
    slabs.push({ shape: o, leads })
    for (const d of on) if (d.line.kind === 'road' && d.line.cls !== 'vehicular') under.add(d)
  }
  return { slabs, decks: decks.filter((d) => !under.has(d)) }
}
