import { describe, expect, it } from 'vitest'
import type { EarthWay, Portal } from './earthworks'
import { planEarthworks } from './earthworks'
import { parseOsmFeatures } from './osm-features'
import { StructureSink, vaultsBeside } from './road-structures'
import { solveSunkWays, type SunkWay } from './sunk-ways'
import { overTunnels, tunnelMounds } from './tunnel-ground'
import { around, frontKind, mouthLid, vaultLine, vaultPortal, type FrontKind } from './tunnel-portal'

/** A ridge along y: flat to x = 0, up to 300 m at x = 1000 and down again to x = 2000. */
const ridge = (x: number): number => 100 + Math.max(0, x <= 1000 ? x * 0.3 : (2000 - x) * 0.3)
const row = (x0: number, x1: number, step = 10): Array<{ x: number; y: number }> => Array.from({ length: Math.round((x1 - x0) / step) + 1 }, (_, i) => ({ x: x0 + i * step, y: 0 }))
const way = (structure: 'tunnel' | 'ground', pts: Array<{ x: number; y: number }>, node0: number, g = ridge): SunkWay => ({
  functional: 'road', structure, points: pts, stationM: pts.map((p) => p.x - pts[0].x), groundM: pts.map((p) => g(p.x)), node: pts.map((_, i) => node0 + i), underGroundWayAt: [], layer: structure === 'tunnel' ? -1 : 0,
})

describe('a road through a mountain', () => {
  const g = (x: number): number => ridge(x)
  const solve = (ways: SunkWay[]): Float64Array[] => solveSunkWays(ways, (x) => g(x)).elevationM
  it('runs from mouth to mouth, whatever stands over it', () => {
    const a = way('ground', row(-200, 0), 0), b = way('tunnel', row(0, 2000), 20), c = way('ground', row(2000, 2200), 220)
    const z = solve([a, b, c])[1]
    expect(Math.max(...z)).toBeLessThan(101); expect(Math.min(...z)).toBeGreaterThan(90)
  })
  it('goes on level when the map ends inside the hill', () => {
    const z = solve([way('ground', row(-200, 0), 0), way('tunnel', row(0, 900), 20)])[1]
    expect(Math.max(...z)).toBeLessThan(101)
  })
  it('is one line though it is mapped in pieces', () => {
    const z = solve([way('ground', row(-200, 0), 0), way('tunnel', row(0, 800), 20), way('tunnel', row(800, 2000), 100), way('ground', row(2000, 2200), 220)])
    expect(Math.max(...z[1], ...z[2])).toBeLessThan(101); expect(z[1][z[1].length - 1]).toBeCloseTo(z[2][0], 1)
  })
  it('comes out of a passage under a railway with the hill behind it, not in a trench up the slope', () => {
    const up = (x: number): number => 100 + 0.1 * Math.max(0, x)
    const flat = (): number => 100
    const buried = (h: (x: number) => number): number => {
      const c = way('ground', row(10, 410), 21, h), z = solveSunkWays([way('ground', row(-300, 0), -10, h), way('tunnel', row(0, 10), 20, h), c], () => 100).elevationM[2]
      return c.stationM.filter((_, i) => h(c.points[i].x) - z[i] > 0.05).length * 10
    }
    expect(buried(flat)).toBeGreaterThan(30); expect(buried(flat)).toBeLessThan(110)
    // Three times as long at most, where it used to run to the end of the road.
    expect(buried(up)).toBeLessThan(180)
  })
  it('still dives under a square', () => {
    const flat = (x: number): number => 100 + 0 * x, z = solveSunkWays([way('ground', row(-200, 0), 0, flat), way('tunnel', row(0, 400), 20, flat), way('ground', row(400, 600), 60, flat)], () => 100).elevationM[1]
    expect(z[20]).toBeLessThan(94.5)
  })
})

const bore = (n = 12): Portal['bore'] => Array.from({ length: n }, (_, i) => ({ x: i * 4, y: 0, bedM: 100, groundM: 100 + i * 3 }))
const mouth = (o: Partial<Portal> = {}): Portal => ({ wayId: 'w1', at: { x: 0, y: 0 }, into: { x: 1, y: 0 }, skew: 0, halfWidthM: 4.5, heightM: 5, bedM: 100, groundM: 100, bore: bore(), through: false, vault: { halfM: 5, crownM: 6.6 }, ...o })
const earth = (o: Partial<EarthWay> = {}): EarthWay => ({ id: 'w1', points: [], stationM: [], elevationM: [], groundM: [], halfWidthM: 4, functional: 'road', structure: 'tunnel', drawn: true, ...o })
const frame = { mToN: 1, detailed: true, z: (e: number) => e, roadZ: (e: number) => e, groundZ: (x: number) => 100 + Math.max(0, x) * 0.8 }

describe('the mouth of a vault', () => {
  it('is an arch from foot to foot, and a wider one round it', () => {
    const l = vaultLine(5, 6.6); expect(l[0]).toEqual([5, 0]); expect(l[l.length - 1]).toEqual([-5, 0]); expect(Math.max(...l.map((p) => p[1]))).toBeCloseTo(6.6)
    const o = around(l, 0.5); expect(o[0][0]).toBeCloseTo(5.5); expect(Math.max(...o.map((p) => p[1]))).toBeCloseTo(7.1, 1)
  })
  it('is built of finite numbers whatever its front, and nothing closes the way in', () => {
    const seen = new Set<FrontKind>()
    for (let i = 0; i < 60; i++) for (const twin of [false, true]) {
      const w = earth({ name: `T${i}`, halfWidthM: i % 2 ? 4 : 3 }), p = mouth(), kind = frontKind(w, p.vault!.halfM, twin)
      if (seen.has(kind)) continue
      seen.add(kind)
      const sink = new StructureSink(frame); vaultPortal(sink, p, w, twin ? { left: 9, right: null } : { left: null, right: null })
      const v = sink.positions.toFloat32(); expect(v.every(Number.isFinite)).toBe(true); expect(sink.triangles).toBeLessThan(9000)
      // No face stands across the road at the mouth.
      for (let q = 0; q < v.length; q += 9) {
        const xs = [v[q], v[q + 3], v[q + 6]], ys = [v[q + 1], v[q + 4], v[q + 7]], zs = [v[q + 2], v[q + 5], v[q + 8]]
        if (Math.max(...xs) < 1 && Math.min(...xs) > -6 && Math.max(...zs) - Math.min(...zs) > 0.5) expect(Math.min(...ys.map(Math.abs)) > 3.4 || Math.min(...zs) > 104, `${kind} ${xs} ${ys} ${zs}`).toBe(true)
      }
    }
    expect([...seen].sort()).toEqual(['collar', 'flute', 'stone', 'wall'])
  })
  it('gives both bores of a motorway the same front, and each its half of what is between', () => {
    const a = mouth(), b = mouth({ wayId: 'w2', at: { x: 5, y: 16 } })
    expect(vaultsBeside(a, [a, b])).toEqual({ left: 8, right: null }); expect(vaultsBeside(b, [a, b])).toEqual({ left: null, right: 8 })
    expect(frontKind(earth({ name: 'Túnel' }), 5, true)).toBe(frontKind(earth({ id: 'w2', name: 'Túnel' }), 5, true))
  })
  it('has wings only as long as there is a slope to hold: none runs out over the street beside the cutting', () => {
    const name = Array.from({ length: 60 }, (_, i) => `T${i}`).find((n) => frontKind(earth({ name: n }), 5, false) === 'wall')!
    /** How far to the side its walls go, with the land beside the cutting level from `edge` on, 7 m up. */
    const reach = (edge: number): number => {
      const sink = new StructureSink({ ...frame, groundZ: (_x: number, y: number) => 100 + 7 * Math.min(1, Math.max(0, Math.abs(y) - 6) / (edge - 6)) })
      vaultPortal(sink, mouth(), earth({ name }), { left: null, right: null })
      const v = sink.positions.toFloat32()
      let far = 0
      for (let i = 1; i < v.length; i += 3) far = Math.max(far, Math.abs(v[i]))
      return far
    }
    expect(reach(12)).toBeLessThan(13.5)
    expect(reach(40)).toBeGreaterThan(15)
  })
  it('has a lid that faces whoever drives in', () => {
    const l = mouthLid(mouth(), earth(), false, 100, 1), n = (l[4] - l[1]) * (l[8] - l[2]) - (l[5] - l[2]) * (l[7] - l[1])
    expect(l.length).toBeGreaterThan(9); expect(n).toBeLessThan(0)
  })
  it('is a vault into a hill and a box under a street', () => {
    const pts = row(0, 400, 8), plan = (cover: (x: number) => number) => planEarthworks([
      { id: 'a', points: [{ x: -50, y: 0 }, { x: 0, y: 0 }], stationM: [0, 50], elevationM: [100, 100], groundM: [100, 100], halfWidthM: 4, functional: 'road', structure: 'ground', drawn: true },
      { id: 'b', points: pts, stationM: pts.map((p) => p.x), elevationM: pts.map(() => 100), groundM: pts.map((p) => 100 + cover(p.x)), halfWidthM: 4, functional: 'road', structure: 'tunnel', sunk: true, drawn: true },
    ], () => 100)
    expect(plan((x) => x * 0.4).portals[0].vault).toBeDefined(); expect(plan(() => 6).portals[0].vault).toBeUndefined()
  })
})

describe('the earth over a tunnel', () => {
  const ll = (x: number, y = 0): { lat: number; lon: number } => ({ lat: 42 + y / 111_320, lon: 1 + x / (111_320 * Math.cos((42 * Math.PI) / 180)) })
  const line = (id: number, tags: Record<string, string>, x0: number, x1: number): unknown => ({ type: 'way', id, tags: { highway: 'trunk', ...tags }, geometry: [ll(x0), ll(x1)] })
  const fs = parseOsmFeatures({ elements: [line(1, {}, -100, 0), line(2, { tunnel: 'yes', layer: '-1' }, 0, 600)] })
  const local = (p: { lat: number; lon: number }): { x: number; y: number } => ({ x: (p.lon - 1) * 111_320 * Math.cos((42 * Math.PI) / 180), y: (p.lat - 42) * 111_320 })
  const hill = (x: number): number => 100 + Math.max(0, x) * 0.25
  it('covers the vault, leaves the road in front alone, and only ever adds', () => {
    const over = overTunnels(tunnelMounds(fs, local, hill, 5))!
    expect(over(12, 0, hill(12))).toBeGreaterThan(107); expect(over(-5, 0, 100)).toBe(100); expect(over(2, 0, hill(2))).toBe(hill(2)); expect(over(12, 60, hill(12))).toBe(hill(12)); expect(over(300, 0, hill(300))).toBe(hill(300))
  })
  it('tips nothing on the other carriageway, still in the open', () => {
    const other = parseOsmFeatures({ elements: [line(1, {}, -100, 0), line(2, { tunnel: 'yes', layer: '-1' }, 0, 600), { type: 'way', id: 3, tags: { highway: 'trunk' }, geometry: [ll(-100, 14), ll(40, 14)] }, { type: 'way', id: 4, tags: { highway: 'trunk', tunnel: 'yes', layer: '-1' }, geometry: [ll(40, 14), ll(600, 14)] }] })
    const over = overTunnels(tunnelMounds(other, local, hill, 5))!
    expect(over(15, 14, hill(15))).toBe(hill(15)); expect(over(15, 0, hill(15))).toBeGreaterThan(hill(15) + 2)
  })
  it('lays none under a street', () => { expect(tunnelMounds(fs, local, () => 100, 5)).toHaveLength(0) })
})
