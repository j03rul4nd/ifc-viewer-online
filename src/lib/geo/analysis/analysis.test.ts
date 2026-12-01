// Terrain metrics (T-345) against analytic surfaces and GDAL 3.10.2.
//
// __fixtures__/ref-<site>-{slope,aspect,misc}.json come from GDAL 3.10.2 itself via
// __fixtures__/make-reference-gdal.py (Python bindings):
//   gdal.DEMProcessing slope|aspect alg=Horn computeEdges  (= gdaldem -compute_edges), all cells
//   Band.InterpolateAtPoint bilinear                         (= gdallocationinfo -r bilinear)
//   gdal.ContourGenerateEx interval 1/5, base 0/0.5, saddles (= gdal_contour)
//   gdal.RasterizeLayer cell-centre mask for cut/fill
//   python src/lib/geo/analysis/__fixtures__/make-reference-gdal.py
// Fixtures: IGN MDT05 WCS (Elevacion25830_5) 64×64 @ 5 m, Sierra Nevada and
// Artxanda (Bilbao), Picos de Europa (contour parity); the flat Madrid tile from the elevation fixtures as a third site.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseGeoTiff } from '../../../features/flood/raster/dem-import'
import type { Provenance } from '../elevation/types'
import { slopeAspect, slopeStats, toAnalysisGrid, lonLatToLocal, DSM_LIMITATION, type AnalysisGrid, type XY } from './slope-aspect'
import { profileAlong, heightAt } from './profile'
import { contours, traceLevel } from './contours'
import { cutFill } from './cut-fill'

const PROV: Provenance = {
  sourceId: 'ign-mdt', sourceLabel: 'IGN MDT (Spain)', licence: 'CC BY 4.0', attribution: 'MDT © IGN',
  retrievedAt: '2026-11-27T00:00:00Z', sourceDate: 'MDT05', resolutionM: 5, crs: 25830,
  verticalDatum: 'REDNAP', surface: 'DTM', method: 'WCS', limitations: [], label: 'official',
}

function synth(nx: number, ny: number, cell: number, f: (x: number, y: number) => number): AnalysisGrid {
  const heights = new Float32Array(nx * ny)
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) heights[j * nx + i] = f((i + 0.5) * cell, (ny - j - 0.5) * cell)
  return { heights, nx, ny, dxM: cell, dyM: cell, provenance: PROV }
}

function ignGrid(file: string, dir = '__fixtures__'): AnalysisGrid {
  const buf = readFileSync(resolve(__dirname, dir, file))
  const r = parseGeoTiff(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))
  return { heights: r.data, nx: r.width, ny: r.height, dxM: r.px, dyM: r.py, provenance: PROV }
}

interface Ref {
  gdal: string; nx: number; ny: number; dx: number; dy: number
  slope: number[]; aspect: number[]
  points: [number, number][]; bilinear: number[]
  contours: Record<string, [number, number]>
  polygon: [number, number][]; platformZ: number; cutM3: number; fillM3: number
}
const load = (site: string, part: string): unknown => JSON.parse(readFileSync(resolve(__dirname, '__fixtures__', `ref-${site}-${part}.json`), 'utf8'))
const ref = (site: string): Ref => ({ ...(load(site, 'misc') as Ref), slope: load(site, 'slope') as number[], aspect: load(site, 'aspect') as number[] })
const circDiff = (a: number, b: number): number => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d }
const circle = (cx: number, cy: number, r: number, n = 256): XY[] =>
  Array.from({ length: n }, (_, k) => [cx + r * Math.cos((2 * Math.PI * k) / n), cy + r * Math.sin((2 * Math.PI * k) / n)] as XY)

describe('slope / aspect (Horn 3x3)', () => {
  it('a plane gives its exact slope and aspect on interior cells', () => {
    // Rises 0.2 per m to the east, 0.1 per m to the north → faces WSW.
    const g = synth(20, 16, 2, (x, y) => 100 + 0.2 * x + 0.1 * y)
    const sa = slopeAspect(g)
    const s = (Math.atan(Math.hypot(0.2, 0.1)) * 180) / Math.PI
    const a = (Math.atan2(-0.2, -0.1) * 180) / Math.PI + 360
    for (let j = 1; j < g.ny - 1; j++) for (let i = 1; i < g.nx - 1; i++) {
      const k = j * g.nx + i
      expect(sa.slopeDeg[k]).toBeCloseTo(s, 3)
      expect(circDiff(sa.aspectDeg[k], a)).toBeLessThan(1e-3)
    }
  })

  it('a cone gives atan(k) and a radial aspect away from the apex', () => {
    const g = synth(101, 101, 1, (x, y) => 500 - 0.5 * Math.hypot(x - 50.5, y - 50.5))
    const sa = slopeAspect(g)
    for (const [i, j] of [[90, 50], [10, 50], [50, 10], [80, 80]]) {
      const k = j * 101 + i
      expect(Math.abs(sa.slopeDeg[k] - (Math.atan(0.5) * 180) / Math.PI)).toBeLessThan(0.2)
      const x = i + 0.5 - 50.5, y = 101 - j - 0.5 - 50.5
      const compass = ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360 // faces away from the apex
      expect(circDiff(sa.aspectDeg[k], compass)).toBeLessThan(0.5)
    }
  })

  it('flat cells are flagged flat (−1)', () => {
    const sa = slopeAspect(synth(5, 5, 5, () => 10))
    expect(Array.from(sa.aspectDeg).every((v) => v === -1)).toBe(true)
    expect(sa.slopeDeg[12]).toBe(0)
  })

  for (const site of ['sierra-nevada', 'bilbao-artxanda']) {
    it(`matches gdaldem -compute_edges on every cell of the IGN ${site} tile`, () => {
      const g = ignGrid(`ign-${site}-64.tif`)
      const r = ref(site)
      expect(r.gdal).toBe('3.10.2')
      expect([g.nx, g.ny, g.dxM, g.dyM]).toEqual([r.nx, r.ny, r.dx, r.dy])
      const sa = slopeAspect(g)
      let within = 0, max = 0, aspMax = 0
      const n = r.nx * r.ny
      for (let k = 0; k < n; k++) {
        const d = Math.abs(sa.slopeDeg[k] - r.slope[k])
        if (d <= 0.1) within++
        max = Math.max(max, d)
        if (r.aspect[k] === -1) expect(sa.aspectDeg[k]).toBe(-1)
        else if (r.slope[k] >= 2) aspMax = Math.max(aspMax, circDiff(sa.aspectDeg[k], r.aspect[k]))
      }
      expect(within / n).toBeGreaterThanOrEqual(0.99)
      expect(max).toBeLessThanOrEqual(0.5)
      expect(aspMax).toBeLessThanOrEqual(0.5)
    })
  }

  it('stats inside a polygon: mean, p95, area above threshold, aspect histogram', () => {
    const g = synth(40, 40, 1, (x) => 0.5 * x) // 26.57°, faces W
    const sa = slopeAspect(g)
    const st = slopeStats(g, sa, [[[10, 10], [30, 10], [30, 30], [10, 30]]], 20)
    expect(st.cells).toBe(400)
    expect(st.areaM2).toBe(400)
    expect(st.meanDeg).toBeCloseTo(26.565, 2)
    expect(st.p95Deg).toBeCloseTo(26.565, 2)
    expect(st.areaAboveM2).toBe(400)
    expect(st.aspectHistogramM2[6]).toBe(400)
    expect(st.provenance.label).toBe('dem-derived')
  })

  it('768² slope + stats runs in under 400 ms (best of 3)', () => {
    const g = synth(768, 768, 2, (x, y) => 50 * Math.sin(x / 90) + 30 * Math.cos(y / 70))
    slopeAspect(g) // warm-up
    let best = Infinity // best of 3: the suite runs files in parallel, one slow run is load, not code
    for (let r = 0; r < 3; r++) {
      const t0 = performance.now()
      const sa = slopeAspect(g)
      slopeStats(g, sa, [circle(768, 768, 600, 64)])
      best = Math.min(best, performance.now() - t0)
    }
    expect(best).toBeLessThan(400)
  })
})

describe('profile', () => {
  it('is exact on a plane, steps at cellM/2', () => {
    const g = synth(50, 50, 4, (x, y) => 20 + 0.3 * x - 0.1 * y)
    const p = profileAlong(g, [[10, 10], [150, 40], [60, 180]])
    expect(p.stepM).toBe(2)
    for (const s of p.samples) expect(Math.abs(s.z - (20 + 0.3 * s.x - 0.1 * s.y))).toBeLessThanOrEqual(0.01)
    const len = Math.hypot(140, 30) + Math.hypot(90, 140)
    expect(p.lengthM).toBeCloseTo(len, 6)
    expect(p.samples[p.samples.length - 1].d).toBeCloseTo(len, 6)
    for (let k = 1; k < p.samples.length; k++) expect(p.samples[k].d - p.samples[k - 1].d).toBeLessThanOrEqual(2 + 1e-9)
  })

  it('is within 0.01 m of a cone away from the apex', () => {
    const cone = (x: number, y: number): number => 300 - 0.4 * Math.hypot(x - 100, y - 100)
    const g = synth(200, 200, 1, cone)
    const p = profileAlong(g, [[20, 100], [70, 100], [100, 160], [160, 160]])
    for (const s of p.samples) if (Math.hypot(s.x - 100, s.y - 100) > 10) expect(Math.abs(s.z - cone(s.x, s.y))).toBeLessThanOrEqual(0.01)
  })

  for (const site of ['sierra-nevada', 'bilbao-artxanda']) {
    it(`bilinear heights match gdallocationinfo -r bilinear on IGN ${site} within 0.05 m`, () => {
      const g = ignGrid(`ign-${site}-64.tif`)
      const r = ref(site)
      r.points.forEach(([x, y], k) => expect(Math.abs(heightAt(g, x, y) - r.bilinear[k])).toBeLessThanOrEqual(0.05))
    })
  }
})

describe('contours', () => {
  it('a cone gives one closed circle per level, on radius, length within 1 %', () => {
    const cell = 1
    const g = synth(121, 121, cell, (x, y) => 100 - 0.5 * Math.hypot(x - 60.5, y - 60.5))
    const fc = contours(g, { interval: 5 })
    // r = 0 is the apex cell: a zero-length line, as GDAL also emits
    const inner = fc.features.filter((f) => { const r = (100 - f.properties.elev) / 0.5; return r > 0 && r <= 55 }).map((f) => f.properties.elev)
    expect(new Set(inner).size).toBe(inner.length) // one line per level while the circle fits the grid
    expect(inner.length).toBe(5)
    for (const f of fc.features) {
      const r = (100 - f.properties.elev) / 0.5
      if (r < 5 || r > 55) continue
      expect(f.properties.closed).toBe(true)
      let len = 0
      const c = f.geometry.coordinates
      for (let k = 0; k < c.length; k++) {
        expect(Math.abs(Math.hypot(c[k][0] - 60.5, c[k][1] - 60.5) - r)).toBeLessThanOrEqual(0.5 * cell)
        if (k) len += Math.hypot(c[k][0] - c[k - 1][0], c[k][1] - c[k - 1][1])
      }
      expect(Math.abs(len - 2 * Math.PI * r) / (2 * Math.PI * r)).toBeLessThan(0.01)
    }
    expect(fc.provenance.label).toBe('dem-derived')
  })

  it('a plane gives straight open lines spanning the grid', () => {
    const g = synth(30, 20, 2, (x) => x) // contours are x = level
    const fc = contours(g, { interval: 10 })
    expect(fc.features.map((f) => f.properties.elev)).toEqual([10, 20, 30, 40, 50])
    for (const f of fc.features) {
      expect(f.properties.closed).toBe(false)
      for (const [x] of f.geometry.coordinates) expect(x).toBeCloseTo(f.properties.elev, 5) // GDAL fudge: 1e-6
    }
  })

  it('every IGN contour vertex sits on its level (bilinear) and lines are joined', () => {
    for (const site of ['sierra-nevada', 'bilbao-artxanda']) {
      const g = ignGrid(`ign-${site}-64.tif`)
      const fc = contours(g, { interval: 1, base: 0.5, local: true })
      expect(fc.coordinates).toBe('local')
      expect(fc.features.length).toBeGreaterThan(50)
      for (const f of fc.features) for (const [x, y] of f.geometry.coordinates) expect(Math.abs(heightAt(g, x, y) - f.properties.elev)).toBeLessThan(1e-3)
      // Joined: no two open lines of the same level share an end point.
      const ends = new Set<string>()
      for (const f of fc.features) {
        if (f.properties.closed) continue
        const c = f.geometry.coordinates
        for (const p of [c[0], c[c.length - 1]]) {
          const key = `${f.properties.elev}:${p[0].toFixed(6)},${p[1].toFixed(6)}`
          expect(ends.has(key)).toBe(false)
          ends.add(key)
        }
      }
    }
  })

  for (const site of ['sierra-nevada', 'bilbao-artxanda']) {
    it(`matches gdal_contour line count per level and total length on IGN ${site}`, () => {
      const g = ignGrid(`ign-${site}-64.tif`)
      const r = ref(site)
      const fc = contours(g, { interval: 1, base: 0.5, local: true })
      const ours = new Map<number, [number, number]>()
      for (const f of fc.features) {
        const c = f.geometry.coordinates
        let len = 0
        for (let k = 1; k < c.length; k++) len += Math.hypot(c[k][0] - c[k - 1][0], c[k][1] - c[k - 1][1])
        const o = ours.get(f.properties.elev) ?? [0, 0]
        ours.set(f.properties.elev, [o[0] + 1, o[1] + len])
      }
      const levels = Object.keys(r.contours).map(Number).sort((a, b) => a - b)
      expect([...ours.keys()].sort((a, b) => a - b)).toEqual(levels)
      let gl = 0, ol = 0, gc = 0, oc = 0
      for (const e of levels) {
        const [c, l] = r.contours[String(e)], [c2, l2] = ours.get(e)!
        expect(c2).toBe(c)
        gl += l; ol += l2; gc += c; oc += c2
      }
      expect(oc).toBe(gc)
      expect(Math.abs(ol - gl) / gl).toBeLessThan(0.01)
    })
  }

  it('saddles split into two lines and NaN squares are skipped', () => {
    const h = [10, 0, 0, 10] // 2×2 saddle, centre 5
    expect(traceLevel(h, 2, 2, 4).length).toBe(2)
    expect(traceLevel([10, 10, 10, 10, NaN, 10, 10, 10, 10], 3, 3, 4).length).toBe(0) // all above the level
  })

  it('emits lon/lat when the grid has a bbox', () => {
    const g = { ...synth(10, 10, 10, (x) => x), bbox4326: [-3.7, 40.4, -3.69, 40.41] as [number, number, number, number] }
    const fc = contours(g, { interval: 25 })
    expect(fc.coordinates).toBe('lonlat')
    const [lon, lat] = fc.features[0].geometry.coordinates[0]
    expect(lon).toBeGreaterThan(-3.7); expect(lon).toBeLessThan(-3.69); expect(lat).toBeGreaterThanOrEqual(40.4)
  })
})

describe('contours: GDAL 3.10.2 parity (ref-contours.json)', () => {
  const par = JSON.parse(readFileSync(resolve(__dirname, '__fixtures__', 'ref-contours.json'), 'utf8')) as {
    gdal: string
    tiles: Record<string, Record<string, Record<string, [number, number]>>>
    saddles: Record<string, { z: number[][]; levels: Record<string, [number, number]> }>
  }
  const lineLen = (c: [number, number][]): number => { let l = 0; for (let k = 1; k < c.length; k++) l += Math.hypot(c[k][0] - c[k - 1][0], c[k][1] - c[k - 1][1]); return l }

  for (const site of Object.keys(par.tiles)) {
    for (const combo of Object.keys(par.tiles[site])) {
      it(`IGN ${site}, interval/base ${combo}: same line count per level, length within 1 %`, () => {
        expect(par.gdal).toBe('3.10.2')
        const [interval, base] = combo.split('_').map(Number)
        const ref = par.tiles[site][combo]
        const ours: Record<string, [number, number]> = {}
        for (const f of contours(ignGrid(`ign-${site}-64.tif`), { interval, base, local: true }).features) {
          const k = String(+f.properties.elev.toFixed(3))
          const o = (ours[k] ??= [0, 0]); o[0]++; o[1] += lineLen(f.geometry.coordinates)
        }
        expect(Object.keys(ours).sort()).toEqual(Object.keys(ref).sort())
        let rl = 0, ol = 0
        for (const k of Object.keys(ref)) { expect([k, ours[k][0]]).toEqual([k, ref[k][0]]); rl += ref[k][1]; ol += ours[k][1] }
        expect(Math.abs(ol - rl) / rl).toBeLessThan(0.01)
      })
    }
  }

  it('the Picos tile minimum (a level at base 0) still gets its line', () => {
    const fc = contours(ignGrid('ign-picos-64.tif'), { interval: 1, base: 0, local: true })
    const min = Math.min(...fc.features.map((f) => f.properties.elev))
    expect(par.tiles.picos['1_0'][String(min)][0]).toBe(1)
    expect(fc.features.filter((f) => f.properties.elev === min).length).toBe(1)
  })

  for (const name of Object.keys(par.saddles)) {
    it(`saddle "${name}" above and below its corner mean matches GDAL`, () => {
      const { z, levels } = par.saddles[name]
      for (const [lv, [count, len]] of Object.entries(levels)) {
        const lines = traceLevel(z.flat(), z[0].length, z.length, Number(lv))
        expect([lv, lines.length]).toEqual([lv, count])
        const ours = lines.reduce((a, l) => a + lineLen(l.pts), 0)
        expect(Math.abs(ours - len)).toBeLessThan(1e-6 + 0.01 * len)
      }
    })
  }

  // Ten surfaces from a 200-case random sweep (ties, plateaus, checkers, levels at
  // the grid minimum), refs recomputed by make-reference-gdal.py.
  const seed = JSON.parse(readFileSync(resolve(__dirname, '__fixtures__', 'random-surfaces.seed.json'), 'utf8')) as Array<{ name: string; nx: number; ny: number; z: number[] }>
  const rnd = JSON.parse(readFileSync(resolve(__dirname, '__fixtures__', 'ref-random.json'), 'utf8')) as {
    cases: Array<{ name: string; c: Record<string, Record<string, [number, number]>>; fixed: Record<string, [number, number]> }>
  }
  for (const sc of seed) {
    it(`random surface ${sc.name}: exact line count per level (interval 1/5, base 0/0.5, fixed levels)`, () => {
      const ref = rnd.cases.find((c) => c.name === sc.name)!
      const g = { ...synth(sc.nx, sc.ny, 1, () => 0), heights: Float64Array.from(sc.z) }
      for (const combo of Object.keys(ref.c)) {
        const [interval, base] = combo.split('_').map(Number)
        const ours: Record<string, number> = {}
        for (const f of contours(g, { interval, base, local: true }).features) {
          const k = String(+f.properties.elev.toFixed(3)); ours[k] = (ours[k] ?? 0) + 1
          expect(lineLen(f.geometry.coordinates)).toBeGreaterThan(0)
        }
        const want: Record<string, number> = {}
        for (const [k, [n]] of Object.entries(ref.c[combo])) want[String(+Number(k).toFixed(3))] = n
        expect([combo, ours]).toEqual([combo, want])
      }
      for (const [lv, [n, len]] of Object.entries(ref.fixed)) {
        const lines = traceLevel(sc.z, sc.nx, sc.ny, Number(lv))
        expect([lv, lines.length]).toEqual([lv, n])
        expect(Math.abs(lines.reduce((a, l) => a + lineLen(l.pts), 0) - len)).toBeLessThan(1e-3 + 1e-4 * len)
      }
    })
  }
})

describe('cut / fill', () => {
  it('a plane over a square, balanced: cut = fill = analytic within 0.5 %', () => {
    // z = 0.2·x on [20, 80]² ; balanced level = z(50) = 10 ; cut = W·s·(L/2)²/2 = 60·0.2·900/2.
    const g = synth(100, 100, 1, (x) => 0.2 * x)
    const cf = cutFill(g, [[[20, 20], [80, 20], [80, 80], [20, 80]]])
    const exact = (60 * 0.2 * 30 * 30) / 2
    expect(cf.balanced).toBe(true)
    expect(cf.platformZ).toBeCloseTo(10, 6)
    expect(Math.abs(cf.cutM3 - exact) / exact).toBeLessThan(0.005)
    expect(Math.abs(cf.fillM3 - exact) / exact).toBeLessThan(0.005)
    expect(cf.areaM2).toBeCloseTo(3600, 6)
  })

  it('a cone over its base disc at the base level: cut = πR²·h/3 within 0.5 %', () => {
    const R = 40, k = 0.5
    const g = synth(120, 120, 1, (x, y) => 200 - k * Math.hypot(x - 60.3, y - 59.7))
    const cf = cutFill(g, [circle(60.3, 59.7, R)], 200 - k * R)
    const exact = (Math.PI * R * R * k * R) / 3
    expect(Math.abs(cf.cutM3 - exact) / exact).toBeLessThan(0.005)
    expect(cf.fillM3).toBeLessThan(exact * 0.005)
    expect(cf.balanced).toBe(false)
  })

  for (const site of ['sierra-nevada', 'bilbao-artxanda']) {
    it(`matches the gdal_rasterize-clipped reference on IGN ${site} within 1 %`, () => {
      const g = ignGrid(`ign-${site}-64.tif`)
      const r = ref(site)
      const cf = cutFill(g, [r.polygon], r.platformZ)
      expect(Math.abs(cf.cutM3 - r.cutM3) / r.cutM3).toBeLessThan(0.01)
      expect(Math.abs(cf.fillM3 - r.fillM3) / r.fillM3).toBeLessThan(0.01)
    })
  }
})

describe('provenance', () => {
  it('every result is dem-derived and keeps the source', () => {
    const g = ignGrid('ign-25830-5-40x40.tif', '../elevation/__fixtures__')
    const sa = slopeAspect(g)
    const all = [sa.provenance, slopeStats(g, sa, [[[20, 20], [150, 20], [150, 150]]]).provenance,
      profileAlong(g, [[10, 10], [190, 190]]).provenance, contours(g, { interval: 1 }).provenance,
      cutFill(g, [[[20, 20], [150, 20], [150, 150]]]).provenance]
    for (const p of all) {
      expect(p.label).toBe('dem-derived')
      expect(p.sourceId).toBe('ign-mdt')
      expect(p.method.length).toBeGreaterThan(0)
      expect(p.limitations).not.toContain(DSM_LIMITATION)
    }
  })

  it('a DSM source adds the buildings/vegetation limitation', () => {
    const g = synth(10, 10, 5, (x) => x)
    g.provenance = { ...PROV, surface: 'DSM' }
    expect(slopeAspect(g).provenance.limitations).toContain(DSM_LIMITATION)
    expect(cutFill(g, [[[5, 5], [40, 5], [40, 40]]]).provenance.limitations).toContain(DSM_LIMITATION)
  })

  it('a lat/lon HeightGrid converts to metric cells', () => {
    const g = toAnalysisGrid({
      heights: new Float32Array(4), nx: 2, ny: 2, bbox4326: [-3.7, 40.4, -3.69, 40.41], cellM: 400, nodata: NaN, provenance: PROV,
    })
    expect(g.dxM).toBeGreaterThan(420); expect(g.dxM).toBeLessThan(425)
    expect(g.dyM).toBeCloseTo(552.87, 1)
    const [x, y] = lonLatToLocal(g, -3.695, 40.405)
    expect(x).toBeCloseTo(g.dxM, 6); expect(y).toBeCloseTo(g.dyM, 6)
  })
})
