import { describe, expect, it } from 'vitest'
import yotei from './__fixtures__/ski/yotei-trails.json'
import { extractSkiContext, isSkiArea, isSkiResort, isTrailPlace } from './ski-context'
import { planProjection } from './ski-context-field'
import { extractTrails, trailOf } from './trail-data'
import { buildTrailField, trailDistanceM } from './trail-field'
import { footbridge, routeStakes, signposts } from './trail-objects'
import { deepSnow, paleShare, treeLineM, winterSnowLineM } from './woods-by-region'
import type { LonLat } from '../ski/ski-data'

const centre = { lat: 42.8267, lon: 140.8113 }
const project = planProjection(centre)
const line = (l: readonly LonLat[]): Array<{ x: number; z: number }> => l.map(([lon, lat]) => project(lon, lat))
const two: LonLat[] = [[140.81, 42.82], [140.811, 42.82]]

describe('paths of a mountain (Yotei, real data)', () => {
  const set = extractTrails(yotei)

  it('reads the paths, what is under foot and the route each belongs to', () => {
    expect(set.trails.length).toBe(9)
    expect(set.routes.length).toBeGreaterThan(1)
    expect(set.trails.filter((t) => t.route !== null).length).toBeGreaterThan(3)
    // Nobody mapped a width: it is typical, and says so.
    for (const t of set.trails) expect(t.estimated).toContain('width')
    expect(set.trails.find((t) => t.ground === 'rock')).toBeTruthy()
  })

  it('makes a mountain of paths alone, but no ski resort', () => {
    const ski = extractSkiContext(yotei)
    expect(isSkiArea(ski)).toBe(true)
    expect(isSkiResort(ski)).toBe(false)
    expect(isTrailPlace(ski)).toBe(true)
  })

  it('keeps every bend of the line: the painted path is never a metre off the mapped one', () => {
    const f = buildTrailField(set, project, 3100, 2048)
    let worst = 0
    for (const t of set.trails) for (const p of line(t.line).slice(1, -1)) {
      if (Math.max(Math.abs(p.x), Math.abs(p.z)) > 3000) continue
      worst = Math.max(worst, trailDistanceM(f, p.x, p.z).d)
    }
    expect(worst).toBeLessThan(1.5)
    expect(trailDistanceM(f, 2900, -2900).look).toBeNull()
  })

  it('paints a hairpin and nothing across its tip', () => {
    const at = (x: number, z: number): LonLat => {
      const o = project(centre.lon, centre.lat), e = project(centre.lon + 0.001, centre.lat), n = project(centre.lon, centre.lat + 0.001)
      return [centre.lon + ((x - o.x) / (e.x - o.x)) * 0.001, centre.lat + ((z - o.z) / (n.z - o.z)) * 0.001]
    }
    const bend = [at(-60, -9), at(0, 0), at(-60, 9)], pts = line(bend)
    const f = buildTrailField({ ...set, trails: [{ ...set.trails[0], line: bend, bridge: false }] }, project, 3100, 2048)
    const really = (x: number, z: number): number => Math.min(...[1, 2].map((k) => {
      const a = pts[k - 1], b = pts[k], dx = b.x - a.x, dz = b.z - a.z, u = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)))
      return Math.hypot(a.x + dx * u - x, a.z + dz * u - z)
    }))
    let worst = 0
    for (let x = -30; x < 12; x += 0.5) for (let z = -12; z < 12; z += 0.5) if (trailDistanceM(f, x, z).d < 0.6) worst = Math.max(worst, really(x, z))
    expect(worst).toBeGreaterThan(0)
    expect(worst).toBeLessThan(3)
  })

  it('puts posts where paths part, stakes along a route, neither on the path', () => {
    const f = buildTrailField(set, project, 3100, 2048)
    const posts = signposts(set, line, 40), stakes = routeStakes(set, line, 200)
    expect(posts.length).toBeGreaterThan(0)
    expect(posts.some((p) => p.arms.some((a) => a.name))).toBe(true)
    expect(stakes.length).toBeGreaterThan(10)
    for (const p of posts) expect(trailDistanceM(f, p.x, p.z).d).toBeGreaterThan(0.6)
  })
})

describe('what a way is', () => {
  it('leaves streets, tunnels and the plain footways of a town alone', () => {
    expect(trailOf('w1', { highway: 'residential' }, two)).toBeNull()
    expect(trailOf('w1', { highway: 'footway' }, two)).toBeNull()
    expect(trailOf('w1', { highway: 'path', tunnel: 'yes' }, two)).toBeNull()
  })
  it('takes what is mapped before what is typical', () => {
    const t = trailOf('w1', { highway: 'track', width: '3.5', surface: 'gravel', trail_visibility: 'bad' }, two)!
    expect([t.way, t.widthM, t.ground, t.seen, t.estimated.length]).toEqual(['track', 3.5, 'gravel', 0.5, 0])
    expect(trailOf('w1', { 'piste:type': 'hike' }, two)!.winterUse).toBe('feet')
    expect(trailOf('w1', { 'piste:type': 'skitour' }, two)!.winterUse).toBe('skis')
  })
  it('lays a footbridge from bank to bank', () => {
    const d = footbridge([{ x: 0, z: 0 }, { x: 8, z: 0 }], 1.2, (x) => (x > 1 && x < 7 ? 90 : 100))!
    const ys = [...d].filter((_, i) => i % 3 === 1)
    expect(Math.min(...ys)).toBeGreaterThan(99.5)
    expect(footbridge([{ x: 0, z: 0 }, { x: 0.5, z: 0 }], 1.2, () => 0)).toBeNull()
  })
})

describe('woods by region', () => {
  it('sets the tree line by where on Earth, not by one height', () => {
    expect(treeLineM(42.8, 140.8)).toBeGreaterThan(1300); expect(treeLineM(42.8, 140.8)).toBeLessThan(1800)
    expect(treeLineM(42.58, 1.65)).toBe(2300)
    expect(treeLineM(69, 20)).toBeLessThan(700)
  })
  it('grows birches in Hokkaido, more of them higher up, and none in the Pyrenees or the Alps', () => {
    expect(paleShare(42.86, 140.69, 1300)).toBeGreaterThan(paleShare(42.86, 140.69, 300))
    expect(paleShare(42.58, 1.65, 1900)).toBe(0); expect(paleShare(46, 7.7, 1900)).toBe(0)
  })
  it('buries the Sea of Japan side in snow and leaves the rest as it was', () => {
    expect(deepSnow(42.86, 140.69)).toBe(1); expect(deepSnow(42.58, 1.65)).toBe(0)
    expect(winterSnowLineM(42.86, 140.69)).toBe(0)
    // The dry side keeps its ordinary houses: a hill west of Tokyo is no snow country.
    expect(deepSnow(35.63, 139.24)).toBeLessThan(0.3)
  })
})
