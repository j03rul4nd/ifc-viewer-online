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
import { cutLine, lengthM, type OwnedWay, type Piece, type StreetLine } from './city-streets'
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

interface Pin { p: Pt; layer: number; above: number | null }

/**
 * Heights of the lines that leave the ground, by line id. `lines` is the whole
 * tile (every cell of it gets the same answer), `tile` its square in metres.
 */
export function solveHeights(
  lines: ReadonlyArray<{ line: StreetLine; pts: Pt[] }>, groundM: (p: Pt) => number,
  tile: { x0: number; y0: number; x1: number; y1: number }, owned: readonly OwnedWay[],
): Map<string, HeightAt> {
  const out = new Map<string, HeightAt>()
  const boxOf = (pts: readonly Pt[]) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
    return { x0, y0, x1, y1 }
  }
  const bridges = lines.filter((l) => l.line.vertical.structure === 'bridge').map((l) => boxOf(l.pts))
  if (bridges.length === 0) return out
  const near = lines.filter((l) => {
    const b = boxOf(l.pts)
    return bridges.some((d) => b.x0 < d.x1 + REACH_M && b.x1 > d.x0 - REACH_M && b.y0 < d.y1 + REACH_M && b.y1 > d.y0 - REACH_M)
  })
  const byId = new Map(near.map((l) => [l.line.id, l]))
  const solved = solveVerticalNetwork(
    near.map(({ line, pts }) => ({
      id: line.id, points: pts.map((p) => new THREE.Vector2(p.x, p.y)), functional: line.functional, tags: line.vertical,
    })),
    { mToN: 1, groundM: (x, y) => groundM({ x, y }), snapM: 0.3 },
  )
  const raised = solved.filter((s) => s.elevationM.some((e, i) => e - s.groundM[i] > RAISED_M))
  const inTile = (p: Pt): boolean => p.x > tile.x0 && p.x < tile.x1 && p.y > tile.y0 && p.y < tile.y1
  const pins: Pin[] = []
  const samplers = raised.map((s) => {
    const { line, pts } = byId.get(s.wayId)!
    const layer = line.vertical.structure === 'bridge' ? Math.max(1, line.vertical.layer) : 0
    const sampler = sampleProfile(s)
    const free = (at: number): number => { const v = sampler.atStation(at); return v.elevationM - v.groundM }
    // Where it crosses the tile's edge, the next tile solves it on its own.
    for (const run of cutLine(pts, inTile)) {
      for (const [p, at] of [[run.pts[0], run.at], [run.pts[run.pts.length - 1], run.at + lengthM(run.pts)]] as Array<[Pt, number]>) {
        if (Math.min(Math.abs(p.x - tile.x0), Math.abs(p.x - tile.x1), Math.abs(p.y - tile.y0), Math.abs(p.y - tile.y1)) < 0.5) {
          pins.push({ p, layer, above: layer * LAYER_M - free(at) })
        }
      }
    }
    for (const w of owned) for (const [p, above] of [[w.pts[0], w.aboveM[0]], [w.pts[w.pts.length - 1], w.aboveM[1]]] as Array<[Pt, number]>) {
      const at = stationOf(pts, p)
      if (at !== null) pins.push({ p, layer, above: above - free(at) })
    }
    return { id: s.wayId, layer, free }
  })
  for (const s of samplers) {
    const mine = pins.filter((q) => q.layer === s.layer)
    out.set(s.id, mine.length === 0 ? s.free : (at, p) => {
      let best = EASE_M, shift = 0
      for (const q of mine) {
        const d = Math.hypot(q.p.x - p.x, q.p.y - p.y)
        if (d < best) { best = d; const t = 1 - d / EASE_M; shift = (q.above ?? 0) * t * t * (3 - 2 * t) }
      }
      return s.free(at) + shift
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

/** Runs that make one structure: a layer of the bridges, or the ramps between them. */
export function deckGroups(decks: readonly DeckRun[]): DeckRun[][] {
  const by = new Map<string, DeckRun[]>()
  for (const d of decks) {
    const key = `${d.bridge ? Math.max(1, d.line.vertical.layer) : 0}|${d.line.functional}`
    const list = by.get(key)
    if (list) list.push(d); else by.set(key, [d])
  }
  return [...by.values()]
}

export const deckDepthM = (run: DeckRun): number => (run.line.kind === 'rail' ? 1.1 : DECK_DEPTH_M[run.line.cls])

export interface DeckPoint {
  run: DeckRun
  /** The point of the axis it hangs from. */
  axis: Pt
  above: number
  /** It lies past the end of the run: the round of a cap, not a side. */
  past: boolean
}

/** The nearest axis point of a structure: a deck is level across. */
export function deckPoint(group: readonly DeckRun[], p: Pt): DeckPoint {
  let best = Infinity, out: DeckPoint = { run: group[0], axis: group[0].pts[0], above: 0, past: true }
  for (const run of group) {
    for (let i = 1; i < run.pts.length; i++) {
      const a = run.pts[i - 1], b = run.pts[i], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
      if (l2 === 0) continue
      const raw = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2, t = Math.max(0, Math.min(1, raw))
      const axis = { x: a.x + dx * t, y: a.y + dy * t }
      // Measured in half widths, so a wide deck keeps its own edge beside a narrow one.
      const d = Math.hypot(p.x - axis.x, p.y - axis.y) / run.line.halfM
      if (d >= best - 1e-9) continue
      best = d
      const len = Math.sqrt(l2)
      out = {
        run, axis, above: run.above[i - 1] + (run.above[i] - run.above[i - 1]) * t,
        past: (i === 1 && raw * len < -0.05) || (i === run.pts.length - 1 && (raw - 1) * len > 0.05),
      }
    }
  }
  return out
}
