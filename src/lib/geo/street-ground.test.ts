import { describe, expect, it } from 'vitest'
import { parseOsmFeatures } from './osm-features'
import { latLonToNormalized, metresToNormalized } from './geo-math'
import { createStreetGrading, type GradedWay } from './terrain-grading'
import { curveAt, nearSplit, refineGround } from './ground-near'
import { runToEnd } from './steps'
import { drawnGroundM } from './ground-conform'
import type { PatchSamples } from './ground-samples'
import ground from './__fixtures__/city/ground.json'

/** Real streets on real heights, put through the same steps the terrain patch takes. */
function scene(name: 'carmel' | 'zurich') {
  const d = ground[name], verts = d.side, grid = verts - 1, mToN = metresToNormalized(d.lat)
  const o = latLonToNormalized(d.lat, d.lon)
  const measured = Float32Array.from(d.heights, (h) => d.base + h / 10)
  const patch: PatchSamples = {
    centre: { nx: d.minNx + (grid * d.stepN) / 2, ny: d.maxNy - (grid * d.stepN) / 2 }, sizeN: grid * d.stepN, grid, heights: measured, coarse: null,
  }
  const at = (p: PatchSamples) => (x: number, y: number): number => drawnGroundM(p, o.nx + x * mToN, o.ny + y * mToN)
  const features = parseOsmFeatures({ elements: d.elements } as Parameters<typeof parseOsmFeatures>[0])
  const onGround = features.filter((f) => (f.kind === 'road' || f.kind === 'rail') && f.ring && f.widthM && !f.style.crossing
    && (!f.vertical || (f.vertical.structure === 'ground' && f.vertical.layer === 0)))
  const ways: Array<GradedWay & { road: boolean }> = onGround.map((f) => ({
    points: f.ring!.map((q) => { const n = latLonToNormalized(q.lat, q.lon); return { x: (n.nx - o.nx) / mToN, y: (n.ny - o.ny) / mToN } }),
    halfWidthM: f.widthM! / 2,
    pavementM: Math.max(f.style.sidewalk?.left ?? 0, f.style.sidewalk?.right ?? 0),
    road: f.style.roadClass === 'vehicular' && !!f.style.sidewalk,
  }))
  const n = nearSplit(d.spacingM), correct = createStreetGrading(ways, { groundM: at(patch), spacingM: d.spacingM / n })!
  const position = (gx: number, gy: number): [number, number] =>
    [(d.minNx + gx * d.stepN - o.nx) / mToN, (d.maxNy - gy * d.stepN - o.ny) / mToN]
  const heights = measured.map((h, k) => correct(...position(k % verts, Math.floor(k / verts)), h))
  const near = refineGround({
    grid, drawn: heights, measured: (k) => measured[k], correct: (gx, gy, h) => correct(...position(gx, gy), h),
    col: 0, row: 0, cols: grid, rows: grid, n,
    under: (visit) => correct.asphalt((x, y, m) => visit((o.nx + x * mToN - d.minNx) / d.stepN, (d.maxNy - o.ny - y * mToN) / d.stepN, m)),
  })
  const drawn = at({ ...patch, heights, near })
  const bare = (x: number, y: number): number => curveAt((k) => measured[k], grid, (o.nx + x * mToN - d.minNx) / d.stepN, (d.maxNy - o.ny - y * mToN) / d.stepN)
  /** What streets are laid on, as osm-scene does: their level, or the ground where it stands higher. */
  const street = (x: number, y: number): number => Math.max(drawn(x, y), correct(x, y, bare(x, y)))
  return { ways, measured: bare, drawn, street, correct, near }
}

const q = (list: number[], p: number): number => list.sort((a, b) => a - b)[Math.floor((list.length - 1) * p)]

type Way = GradedWay & { road: boolean }
const off = (w: Way, x: number, y: number): number => {
  let d = Infinity
  for (let k = 1; k < w.points.length; k++) {
    const p = w.points[k - 1], r = w.points[k], dx = r.x - p.x, dy = r.y - p.y
    const u = Math.min(1, Math.max(0, ((x - p.x) * dx + (y - p.y) * dy) / (dx * dx + dy * dy || 1)))
    d = Math.min(d, Math.hypot(x - p.x - dx * u, y - p.y - dy * u))
  }
  return d - w.halfWidthM
}

/**
 * Every 2 m along the carriageways, inside the square the heights cover. What
 * is flat across is asked between junctions: on one, across is another street.
 */
function measure(ways: ReadonlyArray<Way>, h: (x: number, y: number) => number) {
  const across: number[] = [], bend: number[] = [], kerb: number[] = [], step: number[] = []
  const roads = ways.filter((w) => w.road)
  for (const w of roads) {
    for (let i = 1; i < w.points.length; i++) {
      const a = w.points[i - 1], b = w.points[i], l = Math.hypot(b.x - a.x, b.y - a.y)
      if (l < 1) continue
      const ux = (b.x - a.x) / l, uy = (b.y - a.y) / l, half = w.halfWidthM
      for (let s = 1; s < l; s += 2) {
        const x = a.x + ux * s, y = a.y + uy * s
        if (Math.max(Math.abs(x), Math.abs(y)) > 125) continue
        const side = (v: number): number => h(x - uy * v, y + ux * v)
        step.push(Math.abs(h(x + ux * 0.5, y + uy * 0.5) - h(x, y)) * 100)
        bend.push(Math.abs(h(x - ux * 4, y - uy * 4) - 2 * h(x, y) + h(x + ux * 4, y + uy * 4)) * 100)
        if (roads.some((o) => o !== w && off(o, x, y) < half + 4)) continue
        across.push(Math.abs(side(half) - side(-half)) / (2 * half) * 100)
        // The pavement 1.5 m behind the kerb against the asphalt in front of it.
        kerb.push(Math.max(Math.abs(side(half + 1.5) - side(half - 0.3)), Math.abs(side(-half - 1.5) - side(-half + 0.3))) * 100)
      }
    }
  }
  const of = (v: number[]): { p50: number; p95: number; max: number } => ({ p50: +q(v, 0.5).toFixed(1), p95: +q(v, 0.95).toFixed(1), max: +q(v, 1).toFixed(1) })
  return { n: bend.length, alone: across.length, acrossPct: of(across), bendCm: of(bend), kerbCm: of(kerb), halfMetreCm: of(step) }
}

describe.each(['carmel', 'zurich'] as const)('streets on the real ground of %s', (name) => {
  const s = scene(name)
  const after = measure(s.ways, s.street)

  it('has a carriageway flat from kerb to kerb', () => {
    expect(after.acrossPct.p50).toBeLessThan(0.2)
    expect(after.acrossPct.p95).toBeLessThan(2)
  })
  it('climbs without copying the bumps of the data, over junctions too', () => {
    // Half a metre on, less than a 35 % ramp: no step, no fold.
    expect(after.bendCm.p50).toBeLessThan(4)
    expect(after.halfMetreCm.p95).toBeLessThan(18)
  })
  it('has the pavement level with its kerb', () => {
    expect(after.kerbCm.p50).toBeLessThan(1.5)
    // Zürich: hillside streets closer together than their pavements are wide,
    // so the one between them is shared and slopes.
    expect(after.kerbCm.p95).toBeLessThan(name === 'carmel' ? 8 : 40)
  })
  it('keeps the ground under the asphalt it carries', () => {
    let points = 0, through = 0
    runToEnd(s.correct.asphalt((x, y) => {
      if (Math.max(Math.abs(x), Math.abs(y)) > 125) return
      points++
      // Asphalt lies 16 cm over the street's level.
      if (s.drawn(x, y) > s.correct(x, y, s.measured(x, y)) + 0.16) through++
    }))
    expect(points).toBeGreaterThan(5000)
    expect(through / points).toBeLessThan(0.003)
  })
})
