import { axisLength } from '../../src/lib/geo/tunnel-axis'
// The two files of the mountain pass (build-envalira-toll.py, build-envalira-tunnel.py), read the
// way the app reads them and laid on the relief of the map: what they open, what they replace.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import * as THREE from 'three'
import { beforeAll, describe, expect, it } from 'vitest'
import * as WebIFC from 'web-ifc'
import { explainSuppression, type FacilityKind } from '../../src/lib/geo/context-suppression'
import { modelFootprintsFor } from '../../src/lib/geo/model-context'
import { insideRing, ModelParts, modelGroundSteps, type ModelGround } from '../../src/lib/geo/model-ground'
import { outOfSight, tunnelSets } from '../../src/lib/geo/tunnel-set'
import type { OsmFeature } from '../../src/lib/geo/osm-features'

const read = (p: string): string => readFileSync(path.join(process.cwd(), 'public', p), 'utf8')
const FILES = { toll: 'models/envalira/envalira-toll-demo.ifc', tunnel: 'models/envalira/envalira-tunnel-demo.ifc' }
const relief = JSON.parse(readFileSync(path.join(process.cwd(), 'scripts/samples/envalira-ground.json'), 'utf8')) as { grids: Array<{ x0: number; y0: number; d: number; dm: number[][] }> }
/** Metres over the ground at 42.549 N, 1.697 E; x east and y north of it. */
function height(x: number, y: number): number | null {
  for (const g of relief.grids) {
    const i = (x - g.x0) / g.d, j = (y - g.y0) / g.d, a = Math.floor(i), b = Math.floor(j), f = i - a, k = j - b
    if (a < 0 || b < 0 || b + 1 >= g.dm.length || a + 1 >= g.dm[0].length) continue
    return ((g.dm[b][a] * (1 - f) + g.dm[b][a + 1] * f) * (1 - k) + (g.dm[b + 1][a] * (1 - f) + g.dm[b + 1][a + 1] * f) * k) / 10
  }
  return null
}

interface Laid { ground: ModelGround; at: (e: number, n: number) => { x: number; y: number } }
let api: WebIFC.IfcAPI
function partsOf(file: string): ModelParts {
  const ifc = read(file), parts = new ModelParts(), id = api.OpenModel(new Uint8Array(Buffer.from(ifc)))
  api.StreamAllMeshes(id, (m) => {
    const cls = api.GetNameFromTypeCode(api.GetLineType(id, m.expressID)).toUpperCase()
    for (let i = 0; i < m.geometries.size(); i++) {
      const part = m.geometries.get(i), g = api.GetGeometry(id, part.geometryExpressID)
      const v = api.GetVertexArray(g.GetVertexData(), g.GetVertexDataSize()), p: number[] = []
      for (let k = 0; k < v.length; k += 6) p.push(v[k], v[k + 1], v[k + 2])
      parts.add(cls, p, api.GetIndexArray(g.GetIndexData(), g.GetIndexDataSize()), part.flatTransformation)
    }
  })
  api.CloseModel(id)
  return parts
}
function lay(file: string, parts = partsOf(file)): Laid {
  const o = file.includes('toll') ? { e: 0, n: 0, yaw: -1.0368 } : ORIGIN
  const c = Math.cos(o.yaw), s = Math.sin(o.yaw), z0 = height(o.e, o.n)!
  // The model's x along the road and z to its right, metres.
  const on = (x: number, z: number): number => { const h = height(o.e + x * c + z * s, o.n + x * s - z * c); return h === null ? 60 : h - z0 }
  for (const it = modelGroundSteps(parts, on, 0); ;) { const r = it.next(); if (r.done) return { ground: r.value!, at: (e, n) => ({ x: (e - o.e) * c + (n - o.n) * s, y: (e - o.e) * s - (n - o.n) * c }) } }
}
/** Where the tunnel's file starts, metres from the same point, and its heading. */
const ORIGIN = { e: 146, n: -193.7, yaw: -0.8116 }
let toll: Laid, tunnel: Laid
beforeAll(async () => {
  api = new WebIFC.IfcAPI(); api.SetWasmPath(`${process.cwd()}/node_modules/web-ifc/`, true); await api.Init()
  toll = lay(FILES.toll); tunnel = lay(FILES.tunnel)
}, 120_000)

/** The mapped roof of the toll, metres east and north of its place: w315493638. */
const HALL: Array<[number, number]> = [[-9.8, -0.7], [-4.5, 2.3], [-0.1, 4.9], [4.5, 7.5], [6.7, 9.0], [9.5, 10.9], [13.7, 13.4], [18.1, 15.5], [23.1, 19.1], [25.9, 20.7], [34.5, 6.4], [31.3, 4.5], [26.3, 1.5], [22.4, -0.9], [18.0, -3.5], [15.0, -5.3], [12.8, -6.6], [8.1, -9.5], [4.1, -12.1], [-1.2, -15.0], [-9.8, -0.7]]

const open = (l: Laid, e: number, n: number): boolean => { const p = l.at(e, n); return l.ground.rings.some((r) => insideRing(p, r.outer) && !r.holes.some((h) => insideRing(p, h))) }
const why = (l: Laid, kind: FacilityKind): ReturnType<typeof explainSuppression> => explainSuppression(modelFootprintsFor(l.ground, kind, 'm', (p) => new THREE.Vector2(p.x, p.y), 1), (p) => ({ x: p.lon, y: p.lat }))
const house = (id: string, l: Laid, ring: Array<[number, number]>): OsmFeature => ({ id, kind: 'building', ring: ring.map(([e, n]) => { const p = l.at(e, n); return { lon: p.x, lat: p.y } }), height: { heightM: 6, minHeightM: 0, estimated: true }, style: {} }) as unknown as OsmFeature

describe('the toll on its plaza', () => {
  it('lies on the ground of the map, neither over it nor under', () => {
    // From the first merge to the last, on the middle line of each way.
    for (const [e, n] of [[-55, 105], [-20, 60], [0, 10], [30, -20], [45, -58], [62, -86]]) { const p = toll.at(e, n), y = toll.ground.surfaceAt(p.x, p.y)!; expect(Math.abs(y - (height(e, n)! - height(0, 0)!))).toBeLessThan(0.75) }
    expect(toll.ground.bottomM).toBeGreaterThan(-3); expect(toll.ground.topM).toBeLessThan(14)
  })
  it('takes the place of the mapped roof and leaves the office beside it', () => {
    expect(why(toll, 'road')(house('w315493638', toll, HALL))).toEqual({ why: 'same', modelId: 'm' })
    expect(why(toll, 'road')(house('w315493639', toll, [[-25.4, 8.2], [-4.5, -26.3], [-13.4, -31.6], [-31.4, -14.5], [-39.8, -0.5]]))).toBeNull()
  })
})

describe('the tunnel in its mountain', () => {
  it('opens the hill over its cutting and leaves it whole over the tube', () => {
    for (const [e, n] of [[159.3, -207.7], [182.8, -228.4]] as const) expect(open(tunnel, e, n)).toBe(true)
    for (const [e, n] of [[230.1, -263.4], [280.3, -294.5]] as const) expect(open(tunnel, e, n)).toBe(false)
  })
  it('has the hill over its crown from the front on, and says so to a relief that has not', () => {
    const p = tunnel.at(251.1, -278.2), crown = tunnel.ground.hillAt!(p.x, p.y)!
    // An eye in the tube has the road under it, not the mountain; outside it there is no such road.
    expect(tunnel.ground.boreRoadAt!(p.x, p.y)).toBeLessThan(crown - 7)
    // And the line one drives: the open cut and the tube, on the road.
    expect(tunnel.ground.boreLines).toHaveLength(1)
    const line = tunnel.ground.boreLines![0]
    expect(axisLength(line)).toBeGreaterThan(270); expect(axisLength(line)).toBeLessThan(300)
    const out = tunnel.at(251.1 - 40, -278.2 + 40)
    expect(tunnel.ground.boreRoadAt!(out.x, out.y)).toBeNull()
    expect(height(251.1, -278.2)! - height(ORIGIN.e, ORIGIN.n)!).toBeGreaterThan(crown - 1)
  })
})

describe('the two files', () => {
  const ifc = { toll: read(FILES.toll), tunnel: read(FILES.tunnel) }
  const count = (f: string, cls: string): number => (f.match(new RegExp(`=${cls}\\(`, 'g')) ?? []).length
  it('are IFC4X3 of a road and of a tunnel, small, and say that they are invented', () => {
    for (const f of Object.values(ifc)) { expect(f).toMatch(/FILE_SCHEMA\(\('IFC4X3/); expect(f.length).toBeLessThan(6e6); expect(f).toMatch(/Invented model on/); expect(f).toContain('IFCVO_Provenance') }
    expect(count(ifc.toll, 'IFCROAD')).toBe(1); expect(ifc.toll).toContain('.TOLLPLAZA.')
    expect(ifc.tunnel).toMatch(/=IFCFACILITY\(.*'TUNNEL'/)
  })
  it('have what a driver looks for', () => {
    expect(count(ifc.toll, 'IFCELEMENTASSEMBLY')).toBe(6); expect((ifc.toll.match(/BOOM_BARRIER/g) ?? []).length).toBeGreaterThanOrEqual(1)
    expect(count(ifc.tunnel, 'IFCFAN')).toBe(6); expect(count(ifc.tunnel, 'IFCCOMMUNICATIONSAPPLIANCE')).toBe(4); expect(count(ifc.tunnel, 'IFCLIGHTFIXTURE')).toBeGreaterThan(80)
  })
  it('give every rooted thing an id of its own', () => {
    for (const f of Object.values(ifc)) { const ids = [...f.matchAll(/=IFC\w+\('([0-9A-Za-z_$]{22})',#/g)].map((m) => m[1]); expect(ids.length).toBeGreaterThan(300); expect(new Set(ids).size).toBe(ids.length) }
  })
})

describe('the scene', () => {
  const scene = JSON.parse(read('scenes/envalira-tunnel-toll.scene.json'))
  it('opens both files and says what is invented', () => {
    expect(scene.models.map((m: { url: string }) => m.url)).toEqual(['/models/envalira/envalira-toll-demo.ifc', '/models/envalira/envalira-tunnel-demo.ifc'])
    expect(scene.meta.notes[0]).toMatch(/invented/); expect(scene.meta.license).toMatch(/OpenStreetMap/)
  })
  it('tells its tour in the ten languages, each step from a place of its own', () => {
    for (const s of scene.story.steps) for (const t of [s.title, s.text]) expect(Object.keys(t).sort()).toEqual(['ca', 'de', 'en', 'es', 'fr', 'it', 'ja', 'pt', 'th', 'zh'])
    expect(new Set(scene.story.steps.map((s: { camera: unknown }) => JSON.stringify(s.camera))).size).toBe(scene.story.steps.length)
  })
})

describe('the same tunnel in six files', () => {
  const TRADES = ['drainage', 'electrical', 'road', 'safety', 'structure', 'ventilation'], file = (t: string): string => `models/envalira/tunnel-${t}.ifc`
  it('is one tunnel for the ground: one cutting, one tube, one line', () => {
    const sets = tunnelSets(TRADES.map((t) => ({ id: t, kind: 'tunnel' as const, parts: partsOf(file(t)) })))
    expect(sets.map((s) => s.ids)).toEqual([TRADES])
    const all = lay('set', sets[0].parts)
    expect(all.ground.rings.filter((r) => r.areaM2 > 50)).toHaveLength(1)
    // The same ground is opened as for the one file.
    for (const [e, n] of [[170, -217.5], [202.9, -246.4], [251.1, -278.2], [309.9, -314.4]]) expect(open(all, e, n)).toBe(open(tunnel, e, n))
    expect(all.ground.boreLines).toHaveLength(1)
    expect(axisLength(all.ground.boreLines![0])).toBeGreaterThan(405); expect(axisLength(all.ground.boreLines![0])).toBeLessThan(440)
  })
  it.each(['electrical', 'ventilation'])('digs nothing for the file of %s alone, and says nobody can see it', (t) => {
    const g = lay(file(t)).ground
    expect(g.rings.filter((r) => r.areaM2 > 20)).toHaveLength(0)
    expect(outOfSight([g])).toBe(true)
  })
  it('has the line and its stationing in the file of the road', () => {
    const road = read(file('road'))
    expect(road).toContain('IFCALIGNMENT('); expect(road.match(/IFCREFERENT\(/g)!.length).toBe(22)
  })
})
