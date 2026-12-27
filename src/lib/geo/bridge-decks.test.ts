// Which form each real bridge gets, where its piers stand and what its concrete
// is like: cropped OpenStreetMap data (© contributors, ODbL) through the parser,
// the solver and the builders.

import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { classifyFeature, parseOsmFeatures, type OsmFeature } from './osm-features'
import { buildBridgeLayer, buildLinearLayer, groundFrameFor, solveSceneVertical, type LayerMeshOptions } from './osm-scene'
import { sceneEarthworks, sceneStreetBridges } from './street-earthworks'
import { appendSceneDecks, sceneDeckSteps } from './bridge-scene'
import { deckAt, type BridgeDecks } from './bridge-decks'
import { bridgeEvidence, deckKind } from './bridge-form'
import { StructureSink } from './road-structures'
import { latLonToNormalized } from './geo-math'
import { runToEnd } from './steps'
import kinds from './__fixtures__/city/bridges-kinds.json'
import interchange from './__fixtures__/city/levels-interchange.json'

interface Site { features: OsmFeature[]; opts: LayerMeshOptions; mToN: number; plan: BridgeDecks; works: NonNullable<ReturnType<typeof sceneEarthworks>> }

/** A valley across `bearing`: flat in the middle for `halfM` each way, then up to `highM` over `slopeM`. */
function site(json: unknown, lat: number, lon: number, valley?: { bearing: number; halfM: number; slopeM: number; highM: number }): Site {
  const features = parseOsmFeatures(json), o = latLonToNormalized(lat, lon)
  const opts: LayerMeshOptions = { anchorLat: lat, anchorLon: lon, quality: 'detailed', anchorElevationM: 5 }
  const mToN = groundFrameFor(opts).mToN
  if (valley) {
    const b = (valley.bearing * Math.PI) / 180
    opts.sampleGroundM = (nx, ny) => {
      const s = Math.abs(((nx - o.nx) * Math.sin(b) + (ny - o.ny) * Math.cos(b)) / mToN)
      return 5 + valley.highM * Math.max(0, Math.min(1, (s - valley.halfM) / valley.slopeM))
    }
  }
  opts.vertical = solveSceneVertical(features, opts)
  const works = sceneEarthworks(features, opts, 'road')!
  return { features, opts, mToN, works, plan: runToEnd(sceneDeckSteps(features, opts, works, sceneStreetBridges(features, opts))) }
}

// The river itself is a relation of many kilometres: here it is a box from bank to bank.
const DOURO = { type: 'way', id: 1, tags: { natural: 'water', water: 'river' }, geometry: [[41.1391, -8.613], [41.1391, -8.605], [41.14066, -8.606], [41.14066, -8.614], [41.1391, -8.613]].map(([lat, lon]) => ({ lat, lon })) }

const SITES: Record<string, Site> = {
  porto: site({ elements: [...kinds.porto.elements, DOURO] }, 41.14, -8.6094, { bearing: -13, halfM: 92, slopeM: 70, highM: 58 }),
  rotterdam: site(kinds.rotterdam, 51.9093, 4.4868),
  paris: site(kinds.paris, 48.8629, 2.2965),
  pregerson: site(kinds.pregerson, 33.9286, -118.281),
  trinitat: site(interchange, 41.449885, 2.1978),
}

describe('the form of a real bridge', () => {
  it('two decks on one mapped arch: it stands under the upper one, and the lower hangs from it', () => {
    const { spans, byWay } = SITES.porto.plan
    const arch = spans.filter((g) => g.ids.includes('w165660757'))
    expect(arch).toHaveLength(1)
    expect(arch[0]).toMatchObject({ kind: 'deck-arch', metal: true })
    expect(arch[0].lowerM && Math.min(...arch[0].lowerM.slice(4, -4))).toBeGreaterThan(20)
    expect(spans.some((g) => g.ids.includes('w165660759'))).toBe(false)
    const deck = byWay.get('w165660757')!
    for (const r of deck.runs) for (const p of r.supports) expect(deck.hung.some(([a, b]) => p.s > a && p.s < b)).toBe(false)
  })
  it('its outline is the upper deck\'s: no sheet leaning down over the lower road', () => {
    const { features, opts, mToN } = SITES.porto, o = buildBridgeLayer(features, opts)!.object
    const f = groundFrameFor(opts), heights: number[] = []
    o.updateMatrixWorld(true)
    o.traverse((q) => {
      const p = (q as THREE.Mesh).isMesh ? (q as THREE.Mesh).geometry.getAttribute('position') : null
      // Over the river, where the lower deck is near the water.
      for (let i = 0; p && i < p.count; i++) if (Math.abs(p.getY(i) + q.matrixWorld.elements[13] - latLonToNormalized(41.1399, -8.6094).ny) < 40 * mToN) heights.push((p.getZ(i) + q.matrixWorld.elements[14] - f.zAtElevationM(5)) / mToN)
    })
    expect(heights.length).toBeGreaterThan(0)
    expect(Math.min(...heights)).toBeGreaterThan(15)
  })
  it('the outline of a short bridge over a moat lies on its own path, not metres over it', () => {
    const la = 35.0129, lo = 135.7511, at = (x: number, y: number) => ({ lat: la + y / 111_132, lon: lo + x / 91_180 })
    const s = site({ elements: [
      { type: 'way', id: 1, tags: { highway: 'path', bridge: 'yes' }, geometry: [at(20, 0), at(8, 0)] },
      { type: 'way', id: 2, tags: { highway: 'path' }, geometry: [at(60, 0), at(20, 0)] },
      { type: 'way', id: 3, tags: { highway: 'path' }, geometry: [at(8, 0), at(-40, 0)] },
      { type: 'way', id: 4, tags: { man_made: 'bridge', layer: '1', 'bridge:structure': 'beam' }, geometry: [at(20.3, 7), at(20.3, -8), at(7.7, -8), at(7.7, 7), at(20.3, 7)] },
    ] } as never, la, lo), o = buildBridgeLayer(s.features, s.opts)!.object, f = groundFrameFor(s.opts), up: number[] = []
    o.updateMatrixWorld(true)
    o.traverse((q) => { const p = (q as THREE.Mesh).isMesh ? (q as THREE.Mesh).geometry.getAttribute('position') : null; for (let i = 0; p && i < p.count; i++) up.push((p.getZ(i) + q.matrixWorld.elements[14]) / s.mToN - f.groundZ(p.getX(i) + q.matrixWorld.elements[12], p.getY(i) + q.matrixWorld.elements[13]) / s.mToN) })
    expect(up.length).toBeGreaterThan(0)
    expect(Math.max(...up)).toBeLessThan(2.5)
  })
  it('one mapped as hung has cables over the whole width of its decks', () => {
    const [g] = SITES.rotterdam.plan.spans
    expect(g.kind).toBe('suspension')
    const c = g.slices[g.slices.length >> 1]
    expect(Math.hypot(c.a.x - c.b.x, c.a.y - c.b.y)).toBeGreaterThan(20)
  })
  it('a footbridge mapped as an arch, with little height under it, has the arch over it', () => {
    expect(SITES.paris.plan.spans.map((g) => g.kind)).toContain('bowstring')
  })
  it('nothing written: long motorway decks are boxes, short crossings beams or slabs, and it says so', () => {
    const decks = SITES.pregerson.plan.decks.filter((d) => d.functional === 'road')
    const long = decks.filter((d) => d.highway === 'motorway' && d.lengthM > 160)
    expect(long.length).toBeGreaterThan(4)
    for (const d of long) expect(d.kind).toBe('box')
    for (const d of decks) expect(d.estimated).toBe(true)
  })
  it('a pier with a plan of its own on the map is a pier, not a building, and none of ours stands beside it', () => {
    const s = SITES.rotterdam
    expect(s.features.filter((f) => f.kind === 'building')).toHaveLength(0)
    expect(s.plan.piers.length).toBeGreaterThanOrEqual(3)
    for (const p of s.plan.piers) expect(p.e - p.underM).toBeGreaterThan(p.g)
    expect(classifyFeature({ 'bridge:support': 'pier', building: 'yes' })).toBe('bridge')
    expect(classifyFeature({ 'bridge:support': 'pier', building: 'yes', 'building:levels': '4' })).toBe('building')
  })
  it('masonry arches come in a row; one of iron does not', () => {
    const task = { functional: 'railway', widthM: 9, lengthM: 160, heightM: 11 } as const
    expect(deckKind([bridgeEvidence({ bridge: 'viaduct', 'bridge:structure': 'arch' })], task)).toMatchObject({ kind: 'arches', estimated: false })
    expect(deckKind([bridgeEvidence({ bridge: 'yes', 'bridge:structure': 'arch', material: 'steel' })], task).kind).toBe('plate')
  })
  it('a listed footbridge on one iron arch is not a row of stone ones', () => {
    for (const s of [SITES.paris, SITES.porto]) expect(s.plan.decks.filter((d) => d.kind === 'arches')).toHaveLength(0)
  })
  it('what people walk on is light, and a railway over a street is steel', () => {
    expect(deckKind([], { functional: 'pedestrian', widthM: 3, lengthM: 40, heightM: 6 }).kind).toBe('light')
    expect(deckKind([], { functional: 'railway', widthM: 5, lengthM: 24, heightM: 6 })).toMatchObject({ kind: 'plate', metal: true })
    expect(deckKind([bridgeEvidence({ bridge: 'movable' })], { functional: 'road', widthM: 8, lengthM: 30, heightM: 5 }).kind).toBe('plate')
  })
})

describe.each(Object.entries(SITES))('piers at %s', (name, s) => {
  it('keep clear of every road, track and deck below', () => {
    let n = 0, least = Infinity
    for (const d of s.plan.decks) for (const r of d.runs) for (const p of r.supports) {
      const c = deckAt(d.points, p.s)
      for (const v of p.legs) for (const o of s.works.ways) {
        if (d.ids.includes(o.id) || o.structure === 'tunnel' || o.functional === 'pedestrian') continue
        const x = c.x + c.nx * v, y = c.y + c.ny * v
        for (let i = 1; i < o.points.length; i++) {
          const a = o.points[i - 1], b = o.points[i], l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1
          const t = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / l2))
          if (c.e - (o.elevationM[i - 1] + (o.elevationM[i] - o.elevationM[i - 1]) * t) < 2.1) continue
          least = Math.min(least, Math.hypot(x - a.x - (b.x - a.x) * t, y - a.y - (b.y - a.y) * t) - o.halfWidthM - Math.min(p.acrossM, p.alongM) / 2)
        }
      }
      n++
    }
    // The footbridge of Paris crosses in one leap.
    expect(n).toBeGreaterThan(name === 'paris' ? -1 : 3)
    expect(least).toBeGreaterThan(0)
  })
  it('a deck in the air ends on an abutment or on another deck, and no span is out of reach of its beam', () => {
    for (const d of s.plan.decks) for (const r of d.runs) if (!r.solid) {
      const stops = [r.from, ...r.supports.map((p) => p.s), r.to]
      for (let i = 1; i < stops.length; i++) {
        const a = stops[i - 1], b = stops[i]
        if (d.hung.some(([p, q]) => p < b && q > a)) continue
        // Room for a pier may be a hundred metres away in an interchange, not further.
        expect(b - a).toBeLessThan(130)
      }
      expect(r.depthM).toBeGreaterThan(0.3)
      expect(r.depthM).toBeLessThan(4.6)
    }
  })
})

/** What was drawn, as triangles with the normal each was given. */
function concrete(s: Site): StructureSink {
  const f = groundFrameFor(s.opts), m = s.mToN
  const sink = new StructureSink({ mToN: m, detailed: true, z: (e, g) => f.zAtElevationM(g) + (e - g) * m, roadZ: (e, g) => f.zAtElevationM(g) + (e - g) * m,
    groundZ: (x, y) => f.groundZ(s.works.origin.x + x * m, s.works.origin.y + y * m) })
  runToEnd(appendSceneDecks(sink, s.plan, () => 0.3, false))
  return sink
}

it('over a river everything is measured from the water, not from its bed', () => {
  const bed = SITES.porto
  const plan = runToEnd(sceneDeckSteps(bed.features, { ...bed.opts, waterLevelM: (x, y) => (Number.isFinite(x + y) ? 7 : null) }, bed.works, sceneStreetBridges(bed.features, bed.opts)))
  const wet = plan.spans.flatMap((g) => g.slices).filter((c) => c.w !== undefined)
  expect(wet.length).toBeGreaterThan(4)
  for (const c of wet) expect(c.w).toBeCloseTo(7, 0)
})

describe('the concrete', () => {
  it.each(Object.entries(SITES))('%s: every face is wound the way its normal looks, and is a number', (_n, s) => {
    const sink = concrete(s), p = sink.positions.toFloat32(), n = sink.normals.toFloat32(), u = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3()
    expect(sink.triangles).toBeGreaterThan(500)
    let turned = 0
    for (let i = 0; i < p.length; i += 9) {
      u.set((p[i + 3] - p[i]) / s.mToN, (p[i + 4] - p[i + 1]) / s.mToN, (p[i + 5] - p[i + 2]) / s.mToN)
      v.set((p[i + 6] - p[i]) / s.mToN, (p[i + 7] - p[i + 1]) / s.mToN, (p[i + 8] - p[i + 2]) / s.mToN)
      w.crossVectors(u, v)
      if (!Number.isFinite(w.x + w.y + w.z)) throw new Error('not a number')
      if (w.length() > 1e-3 && w.normalize().dot(v.set(n[i], n[i + 1], n[i + 2])) < 0.2) turned++
    }
    expect(turned).toBeLessThan((p.length / 9) * 0.002)
  })

  it('stays within its budget: a quarter of what the roads of the interchange take', () => {
    const road = buildLinearLayer(SITES.pregerson.features, 'road', SITES.pregerson.opts)!.object
    let all = 0, made = 0
    road.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (!g) return; const n = (g.index?.count ?? g.attributes.position.count) / 3; all += n; if (o.name === 'osm-road-structures') made += n })
    expect(concrete(SITES.pregerson).triangles).toBeLessThan(60_000)
    expect(made).toBeLessThan(220_000)
    expect(all).toBeLessThan(400_000)
  })
})
