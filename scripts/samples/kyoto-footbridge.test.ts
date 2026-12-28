// The footbridge over the Kamo River and its scene: what build-kyoto-footbridge.py says of it,
// read back from the file with the engine of the viewer.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import proj4 from 'proj4'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import * as W from 'web-ifc'
import { UNDRAWN_CLASSES } from '../../src/lib/ifc-importer-classes'
import { modelKind } from '../../src/lib/geo/model-kind'
import { parseSceneDoc } from '../../src/lib/scene-doc/scene-doc'

const at = (p: string): string => path.join(process.cwd(), 'public', p)
const bytes = readFileSync(at('models/kyoto-footbridge/kyoto-footbridge.ifc')), text = bytes.toString('utf8'), clearance = readFileSync(at('models/kyoto-footbridge/kyoto-footbridge-clearance.ifc'), 'utf8')
const api = new W.IfcAPI()
let model = 0
interface Box { name: string; cls: string; lo: number[]; hi: number[]; tris: number; alpha: number }
const ids = (t: number): number[] => { const v = api.GetLineIDsWithType(model, t); return Array.from({ length: v.size() }, (_, i) => v.get(i)) }
let boxes = new Map<number, Box>(), room = new Map<number, Box>()
const of = (cls: string, name?: RegExp, from = boxes): Box[] => [...from.values()].filter((b) => b.cls === cls && (!name || name.test(b.name)))
const value = (prop: string, from = text): number => Number(from.match(new RegExp(`'${prop}',\\$,IFC\\w+\\((-?[\\d.]+)\\)`))![1])

function boxesOf(model: number): Map<number, Box> {
  const boxes = new Map<number, Box>()
  api.StreamAllMeshes(model, (m) => {
    const line = api.GetLine(model, m.expressID), b: Box = { name: line.Name?.value ?? '', cls: api.GetNameFromTypeCode(api.GetLineType(model, m.expressID)).toUpperCase(), lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], tris: 0, alpha: 1 }
    for (let i = 0; i < m.geometries.size(); i++) {
      const part = m.geometries.get(i), g = api.GetGeometry(model, part.geometryExpressID), v = api.GetVertexArray(g.GetVertexData(), g.GetVertexDataSize()), t = part.flatTransformation
      b.tris += g.GetIndexDataSize() / 3; b.alpha = Math.min(b.alpha, part.color.w)
      // web-ifc is y up: given back as along, north, up.
      for (let k = 0; k < v.length; k += 6) [t[0] * v[k] + t[4] * v[k + 1] + t[8] * v[k + 2] + t[12], -(t[2] * v[k] + t[6] * v[k + 1] + t[10] * v[k + 2] + t[14]), t[1] * v[k] + t[5] * v[k + 1] + t[9] * v[k + 2] + t[13]].forEach((c, a) => { b.lo[a] = Math.min(b.lo[a], c); b.hi[a] = Math.max(b.hi[a], c) })
    }
    boxes.set(m.expressID, b)
  })
  return boxes
}
beforeAll(async () => {
  api.SetWasmPath(`${process.cwd()}/node_modules/web-ifc/`, true); await api.Init(); model = api.OpenModel(new Uint8Array(bytes)); boxes = boxesOf(model)
  const other = api.OpenModel(new Uint8Array(Buffer.from(clearance))); room = boxesOf(other); api.CloseModel(other)
}, 60_000)
afterAll(() => { api.CloseModel(model) })

describe('kyoto-footbridge.ifc', () => {
  it('is IFC4X3, light, and says that it is invented and what nobody has checked', () => {
    expect(text).toMatch(/FILE_SCHEMA\(\('IFC4X3_ADD2'/)
    expect(bytes.length).toBeLessThan(6e6)
    for (const s of ["'DataStatus',$,IFCLABEL('DEMO')", 'OpenStreetMap contributors', 'not the bridge announced and withdrawn in the 1990s', "'Loads',$,IFCLABEL('Not calculated')", "'Vibration',$,IFCLABEL('Not calculated')", "'FloodClearance'"]) expect(text).toContain(s)
    const rooted = [...text.matchAll(/=IFC\w+\('([0-9A-Za-z_$]{22})',#/g)].map((m) => m[1])
    expect(rooted.length).toBeGreaterThan(800); expect(new Set(rooted).size).toBe(rooted.length)
  })

  it('stands in zone VI of Japan, over the river between the two mapped bridges', () => {
    const c = api.GetLine(model, ids(W.IFCMAPCONVERSION)[0]), crs = api.GetLine(model, ids(W.IFCPROJECTEDCRS)[0])
    expect(crs.Name.value).toBe('EPSG:6674')
    const zone6 = '+proj=tmerc +lat_0=36 +lon_0=136 +k=0.9999 +x_0=0 +y_0=0 +ellps=GRS80 +units=m +no_defs', E = c.Eastings.value as number, N = c.Northings.value as number, X = c.XAxisAbscissa.value as number, Y = c.XAxisOrdinate.value as number
    const place = (s: number): number[] => proj4(zone6).inverse([E + s * X, N + s * Y])
    expect(place(0)[0]).toBeCloseTo(135.771722, 5); expect(place(0)[1]).toBeCloseTo(35.006295, 5)
    // Mapped edges beside the axis: the park's (w247998819) and the river's far bank (w27793848).
    expect(place(-34)[0]).toBeLessThan(135.77135); expect(place(34)[0]).toBeGreaterThan(135.77202)
    // The railway under the street (w734990385, w30430485) is east of everything that goes into the ground.
    const deep = [...boxes.values()].filter((b) => b.lo[2] < -5).map((b) => b.hi[0])
    expect(place(Math.max(...deep))[0]).toBeLessThan(135.77217)
    expect(c.OrthogonalHeight.value).toBe(38.5)
  })

  it('is a girder bridge in seven parts, each of its own kind, and the map takes it for a bridge', () => {
    const bridge = api.GetLine(model, ids(W.IFCBRIDGE)[0]); expect(bridge.PredefinedType.value).toBe('GIRDER')
    const parts = ids(W.IFCBRIDGEPART).map((i) => api.GetLine(model, i))
    expect(parts.map((p) => p.PredefinedType.value).sort()).toEqual(['ABUTMENT', 'ABUTMENT', 'DECK', 'FOUNDATION', 'PIER', 'PIER', 'SUPERSTRUCTURE'])
    const tree = [{ ifcClass: 'IFCBRIDGE', name: bridge.Name.value, children: parts.map((p) => ({ ifcClass: 'IFCBRIDGEPART', name: p.Name.value, children: [], containedElements: [] })) }] as unknown as Parameters<typeof modelKind>[0]
    expect(modelKind(tree, null, 'kyoto-footbridge.ifc').kind).toBe('bridge')
  })

  it('draws every element it has, but for the steps and ramps that only hold others', () => {
    const classes = new Set([...boxes.values()].map((b) => b.cls))
    for (const c of classes) expect(UNDRAWN_CLASSES, c).not.toHaveProperty(c)
    for (const b of boxes.values()) expect(b.tris, b.name).toBeGreaterThan(3)
    const count = (c: string): number => of(c).length
    expect([count('IFCPILE'), count('IFCFOOTING'), count('IFCCOLUMN'), count('IFCBEARING')]).toEqual([20, 4, 2, 8])
    expect([count('IFCSTAIRFLIGHT'), count('IFCRAMPFLIGHT'), of('IFCBEAM', /^Girder/).length, of('IFCSLAB', /^Deck panel/).length]).toEqual([2, 4, 10, 34])
    expect(count('IFCDISCRETEACCESSORY')).toBe(2)
  })

  it('goes from bank to bank on 18, 32 and 18 metres, never steeper than 1 in 20', () => {
    const piers = of('IFCCOLUMN').map((b) => (b.lo[0] + b.hi[0]) / 2).sort((a, b) => a - b)
    expect(piers[0]).toBeCloseTo(-16, 2); expect(piers[1]).toBeCloseTo(16, 2)
    const deck = of('IFCSLAB', /^Deck panel/).sort((a, b) => a.lo[0] - b.lo[0])
    expect(deck[0].lo[0]).toBeCloseTo(-33.7, 1); expect(deck.at(-1)!.hi[0]).toBeCloseTo(33.7, 1)
    deck.slice(1).forEach((p, i) => { expect(p.lo[0] - deck[i].hi[0]).toBeLessThan(0.02); expect(Math.abs(p.hi[2] - deck[i].hi[2]) / (p.hi[0] - deck[i].hi[0])).toBeLessThanOrEqual(0.0501) })
    // 3.5 m between the handrails, everywhere.
    for (const p of deck) expect(p.hi[1] - p.lo[1]).toBeGreaterThan(3.6)
  })

  it('has nothing in the air: pile, cap, stem, cap, bearing and girder touch, one on the next', () => {
    const [cap, stem, head] = [of('IFCFOOTING', /east pier/)[0], of('IFCCOLUMN', /east/)[0], of('IFCBEAM', /^Cap, east/)[0]]
    for (const p of of('IFCPILE', /east pier/)) expect(p.hi[2]).toBeCloseTo(cap.lo[2], 3)
    expect(stem.lo[2]).toBeCloseTo(cap.hi[2], 3); expect(head.lo[2]).toBeCloseTo(stem.hi[2], 3)
    for (const b of of('IFCBEARING', /east pier/)) expect(b.lo[2]).toBeCloseTo(head.hi[2], 3)
    const girder = of('IFCBEAM', /^Girder north, segment 4/)[0], over = of('IFCBEARING', /east pier, north/)[0]
    expect(Math.abs(girder.lo[2] - over.hi[2])).toBeLessThan(0.02)
    for (const o of of('IFCBEARING', /abutment/)) { const wall = of('IFCWALL', new RegExp(`^${/west/.test(o.name) ? 'West' : 'East'} abutment wall`))[0]; expect(o.lo[2]).toBeGreaterThan(wall.lo[2]); expect(o.lo[2]).toBeLessThan(wall.hi[2]) }
    // Every element touches the box of another.
    const all = [...boxes.values()], near = (a: Box, b: Box): boolean => [0, 1, 2].every((i) => a.lo[i] <= b.hi[i] + 0.02 && b.lo[i] <= a.hi[i] + 0.02)
    for (const a of all) expect(all.some((b) => b !== a && near(a, b)), a.name).toBe(true)
  })

  it('keeps the room it promises: nothing of the bridge is in the clearances', () => {
    const [water] = of('IFCVIRTUALELEMENT', /water/, room), paths = of('IFCVIRTUALELEMENT', /path/, room)
    expect(paths).toHaveLength(2)
    const conv = (s: string): string => s.match(/=IFCMAPCONVERSION\([^,]*,[^,]*,(.*)\)/)![1]
    expect(conv(clearance)).toBe(conv(text))
    expect(water.alpha).toBeLessThan(0.5)
    expect(water.lo[2]).toBeCloseTo(34 - 38.5, 3); expect(value('HeightAtMidspan', clearance)).toBeCloseTo(6.02, 1)
    for (const c of paths) {
      expect(c.hi[2] - c.lo[2]).toBeCloseTo(3, 3)
      for (const b of boxes.values()) expect([0, 1, 2].every((i) => b.lo[i] < c.hi[i] - 0.01 && b.hi[i] > c.lo[i] + 0.01), `${b.name} in ${c.name}`).toBe(false)
    }
  })

  it('carries quantities that agree with each other', () => {
    expect(value('DeckArea')).toBeGreaterThan(250); expect(value('DeckArea')).toBeLessThan(280)
    // Steel per square metre of deck of an ordinary footbridge.
    const perM2 = value('StructuralSteel') / value('DeckArea'); expect(perM2).toBeGreaterThan(150); expect(perM2).toBeLessThan(300)
    expect(value('PileLength')).toBe(12 * 13 + 8 * 12)
    for (const q of ['Qto_BeamBaseQuantities', 'Qto_SlabBaseQuantities', 'Qto_PileBaseQuantities', 'Pset_BridgeCommon', 'Pset_BearingCommon', 'Pset_RailingCommon', 'Pset_PileCommon']) expect(text).toContain(`'${q}'`)
  })
})

describe('its scene', () => {
  const raw = readFileSync(at('scenes/kyoto-footbridge.scene.json'), 'utf8'), scene = parseSceneDoc(raw), doc = JSON.parse(raw)
  it('opens the file in its own colours and says that the bridge is invented', () => {
    expect(scene).toMatchObject({ ok: true, warnings: [] })
    expect(doc.models.map((m: { url: string }) => m.url)).toEqual(['/models/kyoto-footbridge/kyoto-footbridge.ifc'])
    expect(doc.view.finish).toBe('file')
    expect(JSON.stringify(doc.meta)).toMatch(/invented/); expect(doc.meta.license).toContain('OpenStreetMap')
  })
  it('tells its steps in the ten languages of the site', () => {
    expect(doc.story.steps.length).toBeGreaterThanOrEqual(4)
    for (const s of doc.story.steps) for (const t of [s.title, s.text]) expect(Object.keys(t).sort()).toEqual(['ca', 'de', 'en', 'es', 'fr', 'it', 'ja', 'pt', 'th', 'zh'])
  })
})
