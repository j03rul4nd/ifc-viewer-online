import { describe, expect, it } from 'vitest'
import fixture from './__fixtures__/city/japan-precinct.json'
import type { P2, Soup } from './building-soup'
import { buildBuildingsGeometry } from './building-mesh'
import { sacredBuilding, type SacredForm, type SacredStyle } from './japanese-halls'
import { inJapan } from './japanese-precincts'
import { buildFeaturesQuery, parseOsmFeatures } from './osm-features'

const base: SacredStyle = { form: 'hall', faith: 'buddhist', frontDeg: 180, paint: 'timber', cover: 'tile', seed: 3, estimated: true }
const rect = (w: number, d: number): P2[] => [{ x: -w / 2, y: -d / 2 }, { x: w / 2, y: -d / 2 }, { x: w / 2, y: d / 2 }, { x: -w / 2, y: d / 2 }]
const span = (s: Soup, k: 0 | 1 | 2): [number, number] => { let a = Infinity, b = -Infinity; for (let i = k; i < s.pos.length; i += 3) { a = Math.min(a, s.pos[i]); b = Math.max(b, s.pos[i]) } return [a, b] }
/** Triangles whose winding looks away from the light they say they take. */
function turned(s: Soup): number {
  let bad = 0
  for (let i = 0; i < s.pos.length; i += 9) {
    const p = s.pos.slice(i, i + 9), n = s.nor.slice(i, i + 9), u = [p[3] - p[0], p[4] - p[1], p[5] - p[2]], v = [p[6] - p[0], p[7] - p[1], p[8] - p[2]]
    const g = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...g)
    if (l > 1e-5 && (g[0] * (n[0] + n[3] + n[6]) + g[1] * (n[1] + n[4] + n[7]) + g[2] * (n[2] + n[5] + n[8])) / l < 0) bad++
  }
  return bad
}

describe('the buildings of a shrine or a temple', () => {
  const forms: Array<[SacredForm, number, number, Partial<SacredStyle>?]> = [
    ['hall', 20, 14], ['hall', 44, 40], ['hall', 9, 16], ['shrine', 6, 5, { faith: 'shinto' }], ['hokora', 1.5, 1.5], ['gate', 9, 5], ['towergate', 22, 12],
    ['pagoda', 10, 10, { storeys: 3 }], ['pagoda', 18, 18, { storeys: 5 }], ['belfry', 7, 7], ['basin', 5, 3], ['pavilion', 14, 8], ['corridor', 40, 5], ['torii', 6, 1], ['lantern', 1, 1],
  ]
  it.each(forms)('%s of %d x %d m faces outwards and stays near its outline', (form, w, d, more) => {
    const s = sacredBuilding({ ...base, ...more, form }, rect(w, d), null, 1, true)
    expect(s.pos.every(Number.isFinite)).toBe(true)
    expect(turned(s)).toBe(0)
    // Two numbers a vertex, or the next building would wear its tiles.
    expect(s.uv).toHaveLength((s.pos.length / 3) * 2)
    const [x0, x1] = span(s, 0), [y0, y1] = span(s, 1)
    if (form !== 'torii') { expect(Math.max(-x0, x1)).toBeLessThan(w / 2 + 1.2); expect(y1).toBeLessThan(d / 2 + 1.2) }
    // Only the steps and their roof come forward, on the side it looks to.
    expect(-y0).toBeLessThan(d / 2 + 5)
    expect(s.pos.length / 9).toBeLessThan(26_000)
    expect(sacredBuilding({ ...base, ...more, form }, rect(w, d), null, 1, false).pos.length).toBeLessThanOrEqual(s.pos.length)
  })
  it('keeps a measured height', () => {
    expect(span(sacredBuilding({ ...base, form: 'pagoda', storeys: 5 }, rect(18, 18), 53.3, 1, true), 2)[1]).toBeCloseTo(53.3, 0)
    expect(Math.abs(span(sacredBuilding(base, rect(44, 40), 29.4, 1, true), 2)[1] - 29.4)).toBeLessThan(4)
  })
  it('roofs a precinct drawn as one outline without covering its court', () => {
    const court = [{ x: -20, y: -15 }, { x: -20, y: 15 }, { x: 20, y: 15 }, { x: 20, y: -15 }], s = sacredBuilding({ ...base, form: 'wings' }, rect(56, 46), null, 1, true, [court])
    expect(s.pos.every(Number.isFinite)).toBe(true); expect(turned(s)).toBe(0)
    let over = 0
    for (let i = 0; i < s.pos.length; i += 9) { const x = (s.pos[i] + s.pos[i + 3] + s.pos[i + 6]) / 3, y = (s.pos[i + 1] + s.pos[i + 4] + s.pos[i + 7]) / 3; if (Math.abs(x) < 17 && Math.abs(y) < 12) over++ }
    expect(over).toBe(0)
    // The gallery is 8 m wide: its ridge is in the middle of it.
    const [, top] = span(s, 2); expect(top).toBeGreaterThan(5); expect(top).toBeLessThan(8)
  })
  it('has no hole in the numbers of a very great hall', () => {
    for (const w of [58, 67.3, 76]) for (const d of [51, 68.4, 77]) expect(sacredBuilding({ ...base, frontDeg: 90 }, rect(w, d), null, 1, true).pos.every(Number.isFinite)).toBe(true)
  })
  it('turns with the way it looks', () => {
    const north = sacredBuilding({ ...base, frontDeg: 0 }, rect(20, 14), null, 1, true), south = sacredBuilding(base, rect(20, 14), null, 1, true)
    expect(span(north, 1)[1]).toBeCloseTo(-span(south, 1)[0], 3)
  })
})

describe('a real precinct', () => {
  const features = parseOsmFeatures(fixture), sacred = features.filter((f) => f.style.sacred), of = (id: string): SacredStyle | undefined => features.find((f) => f.id === id)?.style.sacred
  it('knows the pagoda, the halls, the gateways', () => {
    expect(of('w173154770')).toMatchObject({ form: 'pagoda', storeys: 5 })
    expect(of('w91008673')).toMatchObject({ form: 'hall', paint: 'vermilion' })
    // The main hall opens to the south, where the approach comes from.
    const deg = of('w91008673')!.frontDeg
    expect(deg).toBeGreaterThan(150); expect(deg).toBeLessThan(215)
    expect(sacred.filter((f) => f.style.sacred!.form === 'torii')).toHaveLength(5)
  })
  it('says what is only typical', () => {
    for (const f of sacred) expect(f.style.sacred!.estimated).toBe(true)
    for (const f of features.filter((q) => q.id.endsWith('#est') || q.id.includes('#est-'))) expect(f.height.estimated).toBe(true)
  })
  it('builds in the one mesh of the district, each with its own range', () => {
    const list = sacred.map((f) => ({ id: f.id, ring: f.ring!, height: f.height, style: f.style }))
    const mesh = buildBuildingsGeometry(list, { anchorLat: 35.7145, anchorLon: 139.797, anchorElevationM: 0, exaggeration: 1, detail: 'detailed', lit: true, genericFacades: true, localOrigin: true } as never)!
    expect(mesh.ranges).toHaveLength(list.length)
  })
  it('is only for Japan', () => {
    const away = JSON.parse(JSON.stringify(fixture)) as { elements: Array<{ lon?: number; geometry?: Array<{ lon: number }> }> }
    for (const e of away.elements) { if (e.lon) e.lon -= 25; e.geometry?.forEach((p) => { p.lon -= 25 }) }
    expect(parseOsmFeatures(away).some((f) => f.style.sacred)).toBe(false)
    expect(inJapan(37.57, 126.98)).toBe(false); expect(inJapan(35.01, 135.77)).toBe(true)
  })
  it('asks for them in the one query', () => {
    const q = buildFeaturesQuery({ south: 35.71, west: 139.79, north: 35.72, east: 139.8 })
    expect(q).toContain('ceremonial_gate'); expect(q).toContain('"religion"'); expect(q).toContain('wayside_shrine')
  })
})
