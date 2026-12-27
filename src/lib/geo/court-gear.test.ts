import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { buildCourt, planCourt, type CourtParts } from './court-gear'
import { CourtSoup, courtGearSteps } from './court-gear-mesh'
import { buildPlay, GEAR_HALF_M, PLAY_GEAR, playGearOf } from './play-gear'
import { runToEnd } from './steps'
import type { OsmFeature } from './osm-features'

const rect = (l: number, w: number, turn = 0): Array<{ x: number; y: number }> => [[-l / 2, -w / 2], [l / 2, -w / 2], [l / 2, w / 2], [-l / 2, w / 2]].map(([x, y]) => ({ x: x * Math.cos(turn) - y * Math.sin(turn), y: x * Math.sin(turn) + y * Math.cos(turn) }))
const LOG = (): { parts: CourtParts; glass: number[]; nets: number; top: number; xs: number[]; ys: number[] } => {
  const o = { glass: [] as number[], nets: 0, top: 0, xs: [] as number[], ys: [] as number[], parts: null as unknown as CourtParts }
  const see = (...v: Array<readonly [number, number, number]>): void => { for (const [x, y, z] of v) { o.xs.push(x); o.ys.push(y); o.top = Math.max(o.top, z) } }
  o.parts = { bar: (a, b) => see(a, b), box: (a, b) => see(a, b), face: (a, b, c, d) => see(a, b, c, d), glass: (a, b, c, d) => { see(a, b, c, d); o.glass.push(c[2]) }, net: (a, b, c, d) => { see(a, b, c, d); o.nets++ } }
  return o
}

describe('which court an outline is', () => {
  it('takes the size over the name: tennis of twenty by ten is a paddle court', () => {
    expect(planCourt('w1', 'tennis', rect(20.2, 10.2, 0.4))?.kind).toBe('padel')
    expect(planCourt('w1', 'paddel', rect(20, 10))?.kind).toBe('padel')
    expect(planCourt('w1', 'tennis', rect(36, 18))?.kind).toBe('tennis')
  })
  it('puts nothing on an outline that is not that court', () => {
    expect(planCourt('w1', 'padel', rect(60, 40))).toBeNull()
    expect(planCourt('w1', 'golf', rect(20, 10))).toBeNull()
    expect(planCourt('w1', 'basketball', [{ x: 0, y: 0 }, { x: 28, y: 0 }, { x: 0, y: 15 }])).toBeNull()
  })
  it('believes a mapper who says there are no lamps', () => {
    expect(planCourt('w1', 'padel', rect(20, 10))!.lit).toBe(true)
    expect(planCourt('w1', 'padel', rect(20, 10), false)!.lit).toBe(false)
    expect(planCourt('w1', 'tennis', rect(24, 11))!.lit).toBe(false)
  })
})

describe('what stands on it', () => {
  it('closes a paddle court with glass of three metres and mesh to four, and stays by its outline', () => {
    const o = LOG(); buildCourt(planCourt('w1', 'padel', rect(20, 10), false)!, o.parts)
    // Five panes at each end, and two at each corner's side.
    expect(o.glass.length).toBe(18)
    expect(Math.max(...o.glass)).toBeCloseTo(2.98); expect(o.top).toBeCloseTo(4, 1)
    expect(Math.max(...o.xs.map(Math.abs))).toBeLessThan(10.2); expect(Math.max(...o.ys.map(Math.abs))).toBeLessThan(5.2)
  })
  it('hangs the hoops at 3.05 m and keeps the goals on their lines', () => {
    const o = LOG(); buildCourt(planCourt('w1', 'basketball', rect(28, 15))!, o.parts)
    expect(o.top).toBeCloseTo(3.95); expect(o.nets).toBeGreaterThan(0)
    const g = LOG(); buildCourt(planCourt('w2', 'futsal', rect(42, 22))!, g.parts)
    expect(g.top).toBeCloseTo(2, 1); expect(g.nets).toBe(8)
  })
  it('builds every kind with finite numbers, less of it from far away', () => {
    for (const [sport, l, w] of [['padel', 20, 10], ['tennis', 36, 18], ['basketball', 28, 15], ['multi', 40, 20], ['futsal', 40, 20], ['soccer', 100, 64], ['volleyball', 18, 9], ['table_tennis', 10.6, 5], ['petanque', 15, 4], ['skateboard', 30, 15]] as const) {
      const p = planCourt('w9', sport, rect(l, w), true)!, near = new CourtSoup(), far = new CourtSoup()
      buildCourt(p, near.parts((v) => v)); buildCourt(p, far.parts((v) => v), false)
      expect(near.solid.pos.every(Number.isFinite) && near.wire.uv.every(Number.isFinite), sport).toBe(true)
      expect(far.triangles, sport).toBeLessThanOrEqual(near.triangles); expect(near.triangles, sport).toBeGreaterThan(20)
      expect(near.triangles, sport).toBeLessThan(4200)
    }
  })
})

describe('on the map', () => {
  const at = (p: { x: number; y: number }): { lat: number; lon: number } => ({ lat: 41 + p.y / 111132, lon: 2 + p.x / (111320 * Math.cos((41 * Math.PI) / 180)) })
  const court = (id: string, dx = 0): OsmFeature => ({ id, kind: 'road', ring: rect(20, 10).map((p) => at({ x: p.x + dx, y: p.y })), height: { heightM: 0, minHeightM: 0, estimated: true }, style: { roofShape: 'flat', roofHeightM: 0, court: true, sport: 'padel' } }) as OsmFeature
  const opts = { anchorLat: 41, anchorLon: 2, anchorElevationM: 0, sampleGroundM: () => 0 } as never
  it('draws all the courts of a district in three draws, and one drawn twice once', () => {
    const g = runToEnd(courtGearSteps([court('w1'), court('w2', 14), court('w3', 0.5)], opts))!
    expect(g.children.length).toBe(3); expect(g.userData.courts).toHaveLength(2); expect(g.userData.estimated).toBeTruthy()
    expect((g.children[0] as THREE.Mesh).castShadow).toBe(true)
  })
  it('gives way to a model that stands there', () => {
    expect(runToEnd(courtGearSteps([court('w1')], { anchorLat: 41, anchorLon: 2, anchorElevationM: 0, sampleGroundM: () => 0, excludeAt: () => true } as never))).toBeNull()
  })
})

describe('a playground', () => {
  it('knows the mapped words, and leaves alone what has no usual form', () => {
    expect(playGearOf('climbingframe')).toBe('climber'); expect(playGearOf('spinner')).toBe('roundabout'); expect(playGearOf('activitypanel')).toBeUndefined()
  })
  it('builds each thing on its own mat, no higher than children climb', () => {
    for (const k of PLAY_GEAR) {
      const o = LOG(); buildPlay(k, 'n1', o.parts)
      expect(o.top, k).toBeGreaterThan(0.2); expect(o.top, k).toBeLessThan(4)
      expect(Math.max(...o.xs.map(Math.abs)), k).toBeLessThanOrEqual(GEAR_HALF_M[k] + 0.05)
      const far = new CourtSoup(), near = new CourtSoup(); buildPlay(k, 'n1', far.parts((v) => v), false); buildPlay(k, 'n1', near.parts((v) => v))
      expect(near.solid.pos.every(Number.isFinite)).toBe(true); expect(near.triangles, k).toBeLessThan(1500); expect(far.triangles).toBeLessThanOrEqual(near.triangles)
    }
  })
})
