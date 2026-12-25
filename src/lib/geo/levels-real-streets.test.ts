// Levels on real streets: cropped OpenStreetMap data (© contributors, ODbL),
// through the parser, the solver, the earthworks and the mesh.

import { describe, expect, it } from 'vitest'
import { parseOsmFeatures, type OsmFeature } from './osm-features'
import { buildLinearLayer, groundFrameFor, solveSceneVertical, type LayerMeshOptions } from './osm-scene'
import { GROUND_LID, isRampTop } from './road-structures'
import { betweenWays } from './earthworks'
import { sceneEarthworks, openingAt } from './street-earthworks'
import { findLevelCrossings, sampleProfile, type SolvedProfile, type VerticalWay } from './vertical-network'
import { latLonToNormalized } from './geo-math'
import * as THREE from 'three'
import interchange from './__fixtures__/city/levels-interchange.json'
import mouth from './__fixtures__/city/levels-tunnel-mouth.json'
import tracks from './__fixtures__/city/levels-tracks.json'
import stack from './__fixtures__/city/levels-stack.json'
import embankment from './__fixtures__/city/levels-embankment.json'

interface Scene {
  features: OsmFeature[]
  opts: LayerMeshOptions
  vertical: Map<string, SolvedProfile>
  ways: VerticalWay[]
}

function scene(json: unknown, lat: number, lon: number, relief?: (nx: number, ny: number) => number): Scene {
  const features = parseOsmFeatures(json)
  const opts: LayerMeshOptions = {
    anchorLat: lat, anchorLon: lon, quality: 'detailed',
    ...(relief ? { sampleGroundM: relief, anchorElevationM: 0 } : {}),
  }
  const vertical = solveSceneVertical(features, opts)
  opts.vertical = vertical
  const ways = features.filter((f) => vertical.has(f.id) && f.vertical && f.ring).map((f) => ({
    id: f.id, tags: f.vertical!, functional: f.functional ?? 'road',
    points: f.ring!.map((p) => { const { nx, ny } = latLonToNormalized(p.lat, p.lon); return new THREE.Vector2(nx, ny) }),
  } as VerticalWay))
  return { features, opts, vertical, ways }
}

const SITES: Array<[string, Scene]> = [
  ['interchange', scene(interchange, 41.449885, 2.1978)],
  ['tunnel mouth', scene(mouth, 41.401583, 2.184583)],
  ['tracks under viaducts', scene(tracks, 41.449885, 2.1978)],
  ['embankment', scene(embankment, 35.65775, 139.7022)],
  ['five levels', scene(stack, 33.92825, -118.2859)],
  // The same roads on a hillside, one in twelve and rolling.
  ['interchange on a hill', scene(interchange, 41.449885, 2.1978, (nx, ny) => { const m = 4e7 * 0.75; return 60 + (nx * m) / 12 % 1000 + 3 * Math.sin((ny * m) / 40) })],
]
const site = (name: string): Scene => SITES.find(([n]) => n === name)![1]
const rise = (p: SolvedProfile): number[] => p.elevationM.map((e, i) => e - p.groundM[i])

describe.each(SITES)('levels: %s', (_name, s) => {
  const mToN = groundFrameFor(s.opts).mToN

  it('keeps every way continuous, and ways that share an end at one height', () => {
    const at = new Map<string, Array<{ z: number; f: string }>>()
    const stairs = new Set(s.features.filter((f) => f.style.accessKind).map((f) => f.id))
    for (const p of s.vertical.values()) {
      // Paths squeezed between two levels are marked `relaxed` by the solver.
      if (stairs.has(p.wayId) || p.functional === 'pedestrian') continue
      for (let i = 1; i < p.points.length; i++) {
        const run = p.stationM[i] - p.stationM[i - 1]
        expect(Math.abs(p.elevationM[i] - p.elevationM[i - 1])).toBeLessThanOrEqual(run * 0.35 + 0.3)
      }
      for (const i of [0, p.points.length - 1]) {
        const k = `${p.points[i].x.toFixed(10)}:${p.points[i].y.toFixed(10)}`
        const list = at.get(k) ?? []
        list.push({ z: p.elevationM[i], f: p.functional }); at.set(k, list)
      }
    }
    for (const list of at.values()) {
      const z = list.filter((v) => v.f === 'road').map((v) => v.z)
      if (z.length > 1) expect(Math.max(...z) - Math.min(...z)).toBeLessThan(0.6)
    }
  })

  it('leaves room between two levels that cross', () => {
    const tight: string[] = []
    for (const c of findLevelCrossings(s.ways, { mToN } as Parameters<typeof findLevelCrossings>[1])) {
      const over = s.vertical.get(c.overId)!, under = s.vertical.get(c.underId)!
      if (over.functional === 'pedestrian' || under.functional === 'pedestrian') continue
      const gap = sampleProfile(over).atStation(c.stationM).elevationM - sampleProfile(under).atStation(c.underStationM).elevationM
      if (gap < 4) tight.push(`${c.overId} over ${c.underId}: ${gap.toFixed(1)}`)
    }
    expect(tight).toEqual([])
  })

  it('builds no broken triangle, and no wall without a normal', () => {
    const layer = buildLinearLayer(s.features, 'road', s.opts)!
    layer.object.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      const p = m.geometry.getAttribute('position'), n = m.geometry.getAttribute('normal')
      for (let i = 0; i < p.count; i++) if (!Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))) throw new Error(`${m.name}: vertex ${i}`)
      if (m.name !== 'osm-road-structures') return
      const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
      for (let i = 0; i < p.count; i += 3) {
        a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a)
        const span = b.length() * c.length(), face = b.cross(c)
        // Three points of one line have no side.
        if (face.length() < 1e-4 * span) continue
        // Soffits are lit from above and bores from nowhere, both on purpose;
        // everything else as it faces.
        if (Math.abs(n.getZ(i)) !== 1) expect(face.normalize().dot(a.fromBufferAttribute(n, i))).toBeGreaterThan(0)
      }
    })
  })
})

describe.each(SITES)('what the earthworks join: %s', (_name, s) => {
  const both = (['road', 'rail'] as const).map((k) => sceneEarthworks(s.features, s.opts, k)!)

  it('a cutting goes on as long as the way in it is sunk, whatever passes over', () => {
    const cut: string[] = []
    for (const works of both) {
      const at = new Map<string, Array<{ w: (typeof works.ways)[number]; s: number; down: number }>>()
      for (const w of works.ways) for (const i of [0, w.points.length - 1]) {
        const p = w.points[i], k = `${w.functional}:${p.x.toFixed(1)}:${p.y.toFixed(1)}`
        const list = at.get(k) ?? []
        list.push({ w, s: w.stationM[i], down: w.groundM[i] - w.elevationM[i] }); at.set(k, list)
      }
      const isOpen = (e: { w: { id: string }; s: number }): boolean =>
        (works.openOn.get(e.w.id) ?? []).some(([a, b]) => e.s >= a - 0.6 && e.s <= b + 0.6)
      for (const list of at.values()) if (list.some(isOpen)) for (const e of list) {
        if (e.w.structure !== 'tunnel' && e.w.drawn && e.down > 0.35 && !isOpen(e)) cut.push(`${e.w.id} ${e.down.toFixed(1)} m down`)
      }
    }
    expect(cut).toEqual([])
  })

  it('the next piece of a road is not a second road beside it', () => {
    for (const works of both) for (const w of works.ways) {
      if (!works.bankOn.has(w.id)) continue
      for (const i of [0, w.points.length - 1]) {
        const p = w.points[i], q = w.points[i === 0 ? 1 : i - 1], l = Math.hypot(q.x - p.x, q.y - p.y) || 1
        const next = works.ways.filter((o) => o !== w && [o.points[0], o.points[o.points.length - 1]].some((e) => Math.hypot(e.x - p.x, e.y - p.y) < 0.1))
        // Alone with its continuation: nothing else within reach of its edge.
        for (const side of [-1, 1]) {
          const x = p.x - (q.y - p.y) / l * w.halfWidthM * side, y = p.y + (q.x - p.x) / l * w.halfWidthM * side
          const others = works.ways.some((o) => o !== w && !next.includes(o) && o.points.some((_, k) => k > 0
            && near(x, y, o.points[k - 1], o.points[k]) < o.halfWidthM + 0.3))
          const straight = next.every((o) => {
            const e = Math.hypot(o.points[0].x - p.x, o.points[0].y - p.y) < 0.1 ? [o.points[0], o.points[1]] : [o.points[o.points.length - 1], o.points[o.points.length - 2]]
            const m = Math.hypot(e[1].x - e[0].x, e[1].y - e[0].y) || 1
            return ((e[1].x - e[0].x) * (q.x - p.x) + (e[1].y - e[0].y) * (q.y - p.y)) / (l * m) < -0.999
          })
          if (!others && straight && next.length === 1) expect(works.besideM(x, y, w.elevationM[i], w.id), w.id).toBe(false)
        }
      }
    }
  })
})

/** Distance from a point to a segment. */
function near(x: number, y: number, a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = b.x - a.x, dy = b.y - a.y
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(x - a.x - dx * t, y - a.y - dy * t)
}

describe('a tunnel mouth', () => {
  const s = site('tunnel mouth')
  const works = sceneEarthworks(s.features, s.opts, 'road')!

  it('stands where the tunnel begins, with room for a vehicle and a roof over it', () => {
    expect(works.portals.length).toBeGreaterThan(0)
    for (const p of works.portals) {
      expect(p.heightM).toBeGreaterThanOrEqual(3)
      expect(p.groundM - p.bedM).toBeGreaterThan(p.heightM)
    }
  })

  it('opens the ground over the approach and closes it over the bore', () => {
    const main = works.portals.find((p) => p.wayId === 'w1000038393')!
    const at = (d: number): ReturnType<typeof openingAt> => openingAt(s.opts,
      works.origin.x + (main.at.x + main.into.x * d) * works.mToN, works.origin.y + (main.at.y + main.into.y * d) * works.mToN)
    expect(at(-8)).not.toBeNull()
    expect(at(-8)!.roadM - at(-8)!.roadGroundM).toBeLessThan(-4)
    expect(at(8)).toBeNull()
  })

  it('keeps the approach short: a street a block away is still at grade', () => {
    for (const p of s.vertical.values()) if (p.structure === 'ground' && p.sunk) {
      const r = rise(p)
      expect(Math.min(...r)).toBeGreaterThan(-6.5)
    }
    const flat = [...s.vertical.values()].filter((p) => p.structure === 'ground' && !p.sunk)
    for (const p of flat) expect(Math.min(...rise(p))).toBeGreaterThan(-0.05)
  })
})

describe('the shadow of a deck', () => {
  it('is cast from below the slab, never on its own asphalt', () => {
    // At a metre a texel the underside striped the road it carries (Shibuya).
    const s = site('interchange'); let seen = 0
    buildLinearLayer(s.features, 'road', s.opts)!.object.traverse((o) => {
      if (!o.userData.standsUp) return
      seen++
      const cast = (o as THREE.Mesh).customDepthMaterial as THREE.Material
      expect(cast.polygonOffset).toBe(true)
      // The filter reads a texel and a half round each point.
      expect(cast.polygonOffsetFactor).toBeGreaterThanOrEqual(1.5)
    })
    expect(seen).toBeGreaterThan(0)
  })
})

describe('inside a bore', () => {
  it('the sun reaches neither floor nor walls', () => {
    const s = site('tunnel mouth'), works = sceneEarthworks(s.features, s.opts, 'road')!
    const m = groundFrameFor(s.opts).mToN, bores = works.portals.filter((p) => !p.through)
    let seen = 0
    buildLinearLayer(s.features, 'road', s.opts)!.object.traverse((o) => {
      if (o.name !== 'osm-road-structures') return
      const g = (o as THREE.Mesh).geometry, p = g.getAttribute('position'), n = g.getAttribute('normal')
      for (const b of bores) for (let i = 0; i < p.count; i += 3) {
        const mean = (f: (k: number) => number): number => (f(i) + f(i + 1) + f(i + 2)) / 3 / m
        const dx = mean((k) => p.getX(k)) - b.at.x, dy = mean((k) => p.getY(k)) - b.at.y, z = mean((k) => p.getZ(k))
        const into = dx * b.into.x + dy * b.into.y, across = Math.abs(dy * b.into.x - dx * b.into.y)
        // Inside, and under the ceiling, which is lit apart.
        if (into < 2 || into > 12 || across > b.halfWidthM + 0.1 || Math.abs(z - (b.bedM - b.groundM) - 1) > 1.5) continue
        seen++
        expect(n.getZ(i)).toBe(-1)
      }
    })
    expect(seen).toBeGreaterThan(0)
  })
})

describe('over an open cutting', () => {
  it('the sheet between two roads never lies under a road, where it could come up through it', () => {
    // One sheet under the whole opening stood up to 1.4 m over the asphalt of a
    // road that dips: a grey patch on a bus lane of Gran Via.
    let roads = 0
    for (const name of ['tunnel mouth', 'interchange']) {
      const s = site(name), works = sceneEarthworks(s.features, s.opts, 'road')!
      const pieces = works.cuts.flatMap((r) => betweenWays(works, r, 1))
      for (const w of works.ways) for (const [from, to] of works.openOn.get(w.id) ?? []) {
        w.points.forEach((p, i) => {
          if (w.stationM[i] <= from || w.stationM[i] >= to) return
          roads++
          expect(pieces.some((r) => within(p.x, p.y, r.outer) && !r.holes.some((h) => within(p.x, p.y, h))), `${name} ${w.id}`).toBe(false)
        })
      }
    }
    expect(roads).toBeGreaterThan(5)
  })

  it('no street or pavement hangs in the air', () => {
    for (const name of ['tunnel mouth', 'interchange']) {
      const s = site(name), works = sceneEarthworks(s.features, s.opts, 'road')!
      const m = groundFrameFor(s.opts).mToN, bad: string[] = []
      expect(works.cuts.length).toBeGreaterThan(0)
      buildLinearLayer(s.features, 'road', s.opts)!.object.traverse((o) => {
        const mesh = o as THREE.Mesh
        if (!mesh.isMesh || mesh.name !== 'osm-road') return
        const p = mesh.geometry.getAttribute('position'), ix = mesh.geometry.getIndex()!
        // Group 0 is what lies on the ground.
        const { start, count } = mesh.geometry.groups[0]
        for (let i = start; i < start + count; i += 3) {
          const v = [0, 1, 2].map((k) => ix.getX(i + k))
          const x = v.reduce((t, k) => t + p.getX(k), 0) / 3 / m, y = v.reduce((t, k) => t + p.getY(k), 0) / 3 / m
          const area = Math.abs((p.getX(v[1]) - p.getX(v[0])) * (p.getY(v[2]) - p.getY(v[0])) - (p.getY(v[1]) - p.getY(v[0])) * (p.getX(v[2]) - p.getX(v[0]))) / 2 / m / m
          // Paint on a bridge that passes over the cutting is where it belongs.
          if (v.every((k) => p.getZ(k) / m > 1)) continue
          if (area > 0.2 && works.cuts.some((r) => within(x, y, r.outer) && !r.holes.some((h) => within(x, y, h)))) bad.push(`${x.toFixed(0)},${y.toFixed(0)} ${area.toFixed(1)} m2`)
        }
      })
      expect(bad, name).toEqual([])
    }
  })
})

function within(x: number, y: number, ring: ReadonlyArray<{ x: number; y: number }>): boolean {
  let hit = false
  ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) hit = !hit })
  return hit
}

describe('the street past the top of a ramp', () => {
  it('meets the lid at street level, and only there', () => {
    // Over the street, the lid's edge let a strip of bare ground be seen under it.
    const s = site('tunnel mouth'), works = sceneEarthworks(s.features, s.opts, 'road')!
    const tops = works.cuts.flatMap((r) => r.outer.filter((a, i) => isRampTop(a, r.outer[(i + 1) % r.outer.length])))
    expect(tops.length).toBeGreaterThan(0)
    const m = groundFrameFor(s.opts).mToN
    buildLinearLayer(s.features, 'road', s.opts)!.object.traverse((o) => {
      if (o.name !== GROUND_LID) return
      const p = (o as THREE.Mesh).geometry.getAttribute('position')
      for (let i = 0; i < p.count; i++) {
        const top = tops.some((t) => Math.hypot(t.x - p.getX(i) / m, t.y - p.getY(i) / m) < 0.05)
        const h = p.getZ(i) / m
        if (top) expect(h).toBeLessThan(0.1)
        else expect(h).toBeLessThanOrEqual(0.451)
      }
    })
  })

  it('lies under the asphalt where the ground slopes across, too', () => {
    // 8 % each way: across the avenue, which runs from south-west to north-east.
    const o = latLonToNormalized(41.401583, 2.184583)
    const flat = groundFrameFor(site('tunnel mouth').opts)
    const relief = (nx: number, ny: number): number => ((nx - o.nx) - (ny - o.ny)) / flat.mToN * 0.08
    const s = scene(mouth, 41.401583, 2.184583, relief)
    const frame = groundFrameFor(s.opts)
    let seen = 0
    buildLinearLayer(s.features, 'road', s.opts)!.object.traverse((q) => {
      if (q.name !== 'osm-road-structures') return
      const g = (q as THREE.Mesh).geometry, p = g.getAttribute('position'), c = g.getAttribute('color')
      for (let i = 0; i < p.count; i++) if (Math.abs(c.getX(i) - 0.24) < 1e-6 && Math.abs(c.getZ(i) - 0.26) < 1e-6) {
        seen++
        expect((p.getZ(i) - frame.groundZ(p.getX(i) + q.position.x, p.getY(i) + q.position.y)) / frame.mToN).toBeLessThan(0.02)
      }
    })
    expect(seen).toBeGreaterThan(0)
  })
})

describe('a street under a line on an embankment', () => {
  const s = site('embankment')
  it('stays at grade, through the bank', () => {
    // Tamagawa-dori under the Yamanote line, mapped tunnel=yes layer=-1.
    const under = [...s.vertical.values()].filter((p) => p.structure === 'covered' && p.functional === 'road')
    expect(under.length).toBeGreaterThan(0)
    for (const p of under) expect(Math.min(...rise(p))).toBeGreaterThan(-0.3)
  })
  it('carries the line over it with headroom', () => {
    const banked = s.features.filter((f) => f.kind === 'rail' && f.vertical?.embanked)
    const top = Math.max(...banked.map((f) => Math.max(...rise(s.vertical.get(f.id)!))))
    expect(top).toBeGreaterThan(5)
  })
})

describe('tracks under the ramps of an interchange', () => {
  const s = site('interchange')
  it('are drawn where a short tunnel is only the shadow of a viaduct', () => {
    // Mapped tunnel=yes without a layer, 16 m long, with nothing but bridges above.
    const covered = s.features.filter((f) => f.kind === 'rail' && f.vertical?.structure === 'tunnel' && s.vertical.get(f.id)?.structure === 'covered')
    expect(covered.length).toBeGreaterThan(0)
    const all = buildLinearLayer(s.features, 'rail', s.opts)!.count
    const without = buildLinearLayer(s.features.filter((f) => !covered.includes(f)), 'rail', s.opts)!.count
    expect(all).toBeGreaterThan(without)
  })
})

describe('a tunnel in the simple view', () => {
  it('paints no trace over the street once its mouths are drawn', () => {
    const s = site('tunnel mouth')
    const simple: LayerMeshOptions = { ...s.opts, quality: 'simple' }
    const under = s.features.filter((f) => f.kind === 'road' && f.vertical?.structure === 'tunnel')
    expect(under.length).toBeGreaterThan(0)
    let painted = 0
    buildLinearLayer(under, 'road', simple)?.object.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh && m.name === 'osm-road') painted += m.geometry.getAttribute('position').count
    })
    expect(painted).toBe(0)
  })
})

describe.each(['interchange', 'five levels'])('fast roads off the ground: %s', (name) => {
  const s = site(name), kinds = new Map(s.features.map((f) => [f.id, f.style.highway]))
  const fast = [...s.vertical.values()].filter((p) => /^(motorway|trunk)/.test(kinds.get(p.wayId) ?? '') && rise(p).some((r) => r > 1.5))
  it('climb at a grade a road has, nearly everywhere', () => {
    let steep = 0, all = 0, worst = 0
    for (const p of fast) for (let i = 1; i < p.points.length; i++) {
      const run = p.stationM[i] - p.stationM[i - 1], g = run > 0.5 ? Math.abs(p.elevationM[i] - p.elevationM[i - 1]) / run : 0
      all += run; if (g > 0.082) steep += run
      if (run > 3) worst = Math.max(worst, g)
    }
    expect(all).toBeGreaterThan(300)
    expect.soft(steep / all).toBeLessThan(0.05)
    expect.soft(worst).toBeLessThan(0.12)
  })
})

describe.each(SITES)('asphalt: %s', (_name, s) => {
  it('has every triangle the same way up', () => {
    let down = 0, all = 0
    buildLinearLayer(s.features, 'road', s.opts)!.object.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh || m.name !== 'osm-road') return
      const p = m.geometry.getAttribute('position'), x = m.geometry.index, at = (i: number): number => (x ? x.getX(i) : i), c0 = m.geometry.getAttribute('color')
      for (let i = 0; i < (x?.count ?? p.count); i += 3) {
        const [a, b, c] = [at(i), at(i + 1), at(i + 2)]
        // Asphalt only: a footbridge has an underside in this mesh too.
        if (c0.getX(a) > 0.12) continue
        // The layer lies in x and y, its height in z.
        const up = (p.getX(b) - p.getX(a)) * (p.getY(c) - p.getY(a)) - (p.getY(b) - p.getY(a)) * (p.getX(c) - p.getX(a))
        all += Math.abs(up); if (up < 0) down -= up
      }
    })
    expect(all).toBeGreaterThan(0)
    expect(Math.min(down, all - down) / all).toBeLessThan(0.001)
  })
})
