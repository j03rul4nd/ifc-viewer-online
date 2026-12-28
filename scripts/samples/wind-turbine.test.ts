// The invented wind turbine of the Sierra del Perdon and its scene: what build-wind-turbine.py says of it,
// read back from the file with the engine of the viewer.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import proj4 from 'proj4'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import * as W from 'web-ifc'
import { UNDRAWN_CLASSES } from '../../src/lib/ifc-importer-classes'
import { ModelParts, modelGroundSteps, type ModelGround } from '../../src/lib/geo/model-ground'
import { parseSceneDoc } from '../../src/lib/scene-doc/scene-doc'

const at = (p: string): string => path.join(process.cwd(), 'public', p), FILES = ['navarre', 'old-size', 'person'].map((n) => `models/wind-turbine/wind-turbine-${n}.ifc`)
const bytes = readFileSync(at(FILES[0])), text = bytes.toString('utf8')
const relief = JSON.parse(readFileSync(path.join(process.cwd(), 'scripts/samples/turbine-ground.json'), 'utf8')) as { x0: number; y0: number; z0: number; cm: number[][] }
/** The slope as the map draws it, metres over the foot of the tower. */
function ground(x: number, y: number): number | null {
  const a = x - relief.x0, b = y - relief.y0, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, g = relief.cm
  if (i < 0 || j < 0 || j + 1 >= g.length || i + 1 >= g[0].length) return null
  return ((g[j][i] * (1 - u) + g[j][i + 1] * u) * (1 - v) + (g[j + 1][i] * (1 - u) + g[j + 1][i + 1] * u) * v) / 100
}

/** Corners of the triangles as east, north, up. */
interface Part { name: string; cls: string; lo: number[]; hi: number[]; p: number[]; alpha: number }
const api = new W.IfcAPI()
let model = 0, parts: Part[] = [], old: Part[] = [], person: Part[] = [], map: ModelGround
const of = (cls: string, name?: RegExp, from = parts): Part[] => from.filter((b) => b.cls === `IFC${cls}` && (!name || name.test(b.name)))
const value = (prop: string, from = text): number => Number(from.match(new RegExp(`'${prop}',\\$,IFC\\w+\\((-?[\\d.]+(?:E[+-]?\\d+)?)\\)`))![1])
const lines = (t: number): number[] => { const v = api.GetLineIDsWithType(model, t); return Array.from({ length: v.size() }, (_, i) => v.get(i)) }

function read(id: number): Part[] {
  const out: Part[] = []
  api.StreamAllMeshes(id, (m) => {
    const line = api.GetLine(id, m.expressID), b: Part = { name: line.Name?.value ?? '', cls: api.GetNameFromTypeCode(api.GetLineType(id, m.expressID)).toUpperCase(), lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], p: [], alpha: 1 }
    for (let i = 0; i < m.geometries.size(); i++) {
      const part = m.geometries.get(i), g = api.GetGeometry(id, part.geometryExpressID), v = api.GetVertexArray(g.GetVertexData(), g.GetVertexDataSize()), t = part.flatTransformation
      b.alpha = Math.min(b.alpha, part.color.w)
      for (const n of api.GetIndexArray(g.GetIndexData(), g.GetIndexDataSize())) {
        const k = n * 6, q = [t[0] * v[k] + t[4] * v[k + 1] + t[8] * v[k + 2] + t[12], -(t[2] * v[k] + t[6] * v[k + 1] + t[10] * v[k + 2] + t[14]), t[1] * v[k] + t[5] * v[k + 1] + t[9] * v[k + 2] + t[13]]
        q.forEach((c, a) => { b.lo[a] = Math.min(b.lo[a], c); b.hi[a] = Math.max(b.hi[a], c) }); b.p.push(...q)
      }
    }
    out.push(b)
  })
  return out
}
function volume(t: number[]): number {
  let v = 0
  for (let i = 0; i < t.length; i += 9) v += t[i] * (t[i + 4] * t[i + 8] - t[i + 5] * t[i + 7]) + t[i + 1] * (t[i + 5] * t[i + 6] - t[i + 3] * t[i + 8]) + t[i + 2] * (t[i + 3] * t[i + 7] - t[i + 4] * t[i + 6])
  return v / 6
}

beforeAll(async () => {
  api.SetWasmPath(`${process.cwd()}/node_modules/web-ifc/`, true); await api.Init(); model = api.OpenModel(new Uint8Array(bytes)); parts = read(model)
  const other = (p: string): Part[] => { const id = api.OpenModel(new Uint8Array(readFileSync(at(p)))), r = read(id); api.CloseModel(id); return r }
  old = other(FILES[1]); person = other(FILES[2])
  const seen = new ModelParts(), same = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
  for (const b of parts) { const y: number[] = []; for (let i = 0; i < b.p.length; i += 3) y.push(b.p[i], b.p[i + 2], -b.p[i + 1]); seen.add(b.cls, y, null, same) }
  const steps = modelGroundSteps(seen, (x, z) => ground(x, -z), 0)
  for (let s = steps.next(); ; s = steps.next()) if (s.done) { map = s.value!; break }
}, 90_000)
afterAll(() => { api.CloseModel(model) })

describe('wind-turbine-navarre.ifc', () => {
  it('is IFC4X3, light, and says that it is invented, no project and not for building', () => {
    expect(text).toMatch(/FILE_SCHEMA\(\('IFC4X3_ADD2'/)
    expect(bytes.length).toBeLessThan(8e6)
    for (const s of ["'DataStatus',$,IFCLABEL('DEMO')", 'an invented wind turbine', 'nobody plans it there', 'it copies no maker', 'not for building', "'IFCVO_NotChecked'", 'OpenStreetMap contributors', 'Instituto Geografico Nacional']) expect(text).toContain(s)
    const rooted = [...text.matchAll(/=IFC\w+\('([0-9A-Za-z_$]{22})',#/g)].map((m) => m[1])
    expect(rooted.length).toBeGreaterThan(550); expect(new Set(rooted).size).toBe(rooted.length)
  })

  it('stands on the Sierra del Perdon in UTM 30, clear of the old turbines by more than both rotors', () => {
    const c = api.GetLine(model, lines(W.IFCMAPCONVERSION)[0]), crs = api.GetLine(model, lines(W.IFCPROJECTEDCRS)[0])
    expect(crs.Name.value).toBe('EPSG:25830'); expect(c.OrthogonalHeight.value).toBe(relief.z0)
    const utm = '+proj=utm +zone=30 +ellps=GRS80 +units=m +no_defs', [lon, lat] = proj4(utm).inverse([c.Eastings.value as number, c.Northings.value as number])
    expect(lat).toBeCloseTo(42.7383294, 6); expect(lon).toBeCloseTo(-1.7556382, 6)
    // The nearest of the mapped ones: middle of the tower, from OpenStreetMap, metres east and north of this.
    const near = [[-24, 187], [43, 135], [120, 102], [-102, 223], [189, 72]].map(([x, y]) => Math.hypot(x, y))
    expect(Math.min(...near)).toBeGreaterThan(81.5 + 21.5)
  })

  it('is a facility for a wind turbine, with its substructure and what stands over the ground', () => {
    const f = api.GetLine(model, lines(W.IFCFACILITY)[0]); expect(f.ObjectType.value).toBe('WINDTURBINE')
    const kinds = Object.fromEntries(lines(W.IFCFACILITYPARTCOMMON).map((i) => api.GetLine(model, i)).map((p) => [p.Name.value, p.PredefinedType.value]))
    expect(kinds).toEqual({ Foundation: 'SUBSTRUCTURE', Tower: 'ABOVEGROUND', Nacelle: 'ABOVEGROUND', Rotor: 'ABOVEGROUND', 'Crane pad and access': 'USERDEFINED' })
  })

  it('draws every element it has, in the classes the standard gives them', () => {
    for (const b of parts) { expect(UNDRAWN_CLASSES, b.cls).not.toHaveProperty(b.cls); expect(b.p.length, b.name).toBeGreaterThan(9 * 11) }
    const n = (c: string, name?: RegExp): number => of(c, name).length
    expect([n('FOOTING'), n('MECHANICALFASTENER', /^Anchor bolt/), n('REINFORCINGBAR'), n('COLUMN', /^Tower section/), n('DOOR')]).toEqual([1, 128, 5, 5, 1])
    expect([n('MEMBER', /^Blade/), n('BEARING', /^Pitch/), n('ELECTRICGENERATOR'), n('TRANSFORMER'), n('HEATEXCHANGER')]).toEqual([3, 3, 1, 2, 1])
    expect([n('ALARM'), n('LIGHTFIXTURE', /^Red lens/), n('SENSOR'), n('TRANSPORTELEMENT'), n('STAIR', /^Ladder/), n('SLAB', /platform/i)]).toEqual([2, 2, 2, 2, 5, 6])
    for (const s of [".USERDEFINED.,$", "'ROTORBLADE'", "'WINDTURBINE GENERATOR'", "'TOWERSECTION'", '.ANCHORBOLT.', '.PAD_FOOTING.', '.MAST.', '.WINDSENSOR.', "'Pset_ElectricGeneratorTypeCommon'", "'MaximumPowerOutput'", "'Pset_MemberCommon'", "'Pset_FootingCommon'"]) expect(text, s).toContain(s.replace(',$', ''))
  })

  it('has the hub at 118 m, a rotor of 163 m and its tip at 199.5 m, as its properties say', () => {
    const blades = of('MEMBER', /^Blade/).sort((a, b) => b.hi[2] - a.hi[2]), HUB = 118, R = 81.5
    expect(blades[0].hi[2]).toBeCloseTo(199.5, 1)
    expect([value('HubHeight'), value('RotorDiameter'), value('TipHeight'), value('NumberOfBlades'), value('RatedPower')]).toEqual([HUB, 2 * R, HUB + R, 3, 6.8e6])
    expect(value('SweptArea')).toBeCloseTo(Math.PI * R * R, 0)
    // Every tip is the same way from the shaft, which rises five degrees against the wind.
    const f = [Math.cos((210 * Math.PI) / 180), Math.sin((210 * Math.PI) / 180)], t = (5 * Math.PI) / 180, axis = [Math.cos(t) * f[0], Math.cos(t) * f[1], Math.sin(t)], o = [5.4 * f[0], 5.4 * f[1], HUB]
    for (const b of blades) {
      let far = 0
      for (let i = 0; i < b.p.length; i += 3) { const d = [0, 1, 2].map((k) => b.p[i + k] - o[k]), a = d[0] * axis[0] + d[1] * axis[1] + d[2] * axis[2]; far = Math.max(far, Math.sqrt(d[0] ** 2 + d[1] ** 2 + d[2] ** 2 - a * a)) }
      expect(far, b.name).toBeCloseTo(R, 1)
      // Turned to hang down, the blade passes well clear of the tower: its middle line leans away from it.
      let clear = Infinity
      for (let i = 0; i < b.p.length; i += 3) { const d = [0, 1, 2].map((k) => b.p[i + k] - o[k]), a = d[0] * axis[0] + d[1] * axis[1] + d[2] * axis[2], r = Math.sqrt(Math.max(0, d[0] ** 2 + d[1] ** 2 + d[2] ** 2 - a * a)); if (r > 20) clear = Math.min(clear, 5.4 + a * Math.cos(t) + r * Math.sin(t) - 2.15) }
      expect(clear).toBeGreaterThan(4)
    }
  })

  it('has a blade with a round root that turns flat, twisted and thin at the end', () => {
    const b = of('MEMBER', /^Blade 1$/)[0]
    // The upright one, cut at a height: how wide it is along the shaft and across it.
    const size = (r: number): number[] => { const f = [Math.cos((210 * Math.PI) / 180), Math.sin((210 * Math.PI) / 180)], s: number[] = [], w: number[] = []; for (let i = 0; i < b.p.length; i += 3) if (Math.abs(b.p[i + 2] - 118 - r) < 0.7) { s.push(b.p[i] * f[0] + b.p[i + 1] * f[1]); w.push(-b.p[i] * f[1] + b.p[i + 1] * f[0]) } return [s, w].map((q) => Math.max(...q) - Math.min(...q)) }
    const root = size(3.3), wide = size(17), end = size(78.2)
    expect(root[0]).toBeGreaterThan(2.7); expect(root[0]).toBeLessThan(3.1); expect(root[1]).toBeCloseTo(2.8, 0)
    expect(wide[1]).toBeGreaterThan(3.9); expect(wide[1]).toBeLessThan(4.5); expect(wide[0]).toBeLessThan(2.4); expect(end[1]).toBeLessThan(1.3); expect(end[0]).toBeLessThan(0.6)
  })

  it('stands without gaps: footing, grout, flange, five sections, yaw bearing and nacelle', () => {
    const [foot] = of('FOOTING'), s = of('COLUMN').sort((a, b) => a.lo[2] - b.lo[2])
    expect(foot.hi[2] - foot.lo[2]).toBeCloseTo(3.45, 3); expect(foot.hi[0] - foot.lo[0]).toBeCloseTo(24, 1)
    expect(of('FASTENER', /Grout/)[0].lo[2]).toBeCloseTo(foot.hi[2], 3); expect(of('PLATE', /^Foot/)[0].lo[2]).toBeCloseTo(of('FASTENER', /Grout/)[0].hi[2], 3)
    expect(s[0].hi[0] - s[0].lo[0]).toBeCloseTo(4.3, 1)
    s.slice(1).forEach((q, i) => { const gap = q.lo[2] - s[i].hi[2]; expect(gap).toBeGreaterThan(0); expect(gap).toBeLessThan(0.02); expect(q.hi[2] - q.lo[2]).toBeLessThan(31) })
    const house = of('COVERING', /^Housing/)[0]; expect(Math.abs(of('BEARING', /^Yaw/)[0].hi[2] - house.lo[2])).toBeLessThan(0.05)
    for (const a of parts) expect(parts.some((b) => b !== a && [0, 1, 2].every((i) => a.lo[i] <= b.hi[i] + 0.02 && b.lo[i] <= a.hi[i] + 0.02)), a.name).toBe(true)
    // What is inside the tower is inside it.
    for (const b of [...of('STAIR', /^Ladder/), ...of('CABLESEGMENT', /down the tower/), ...of('SLAB', /^(Entry )?[Pp]latform/), ...of('TRANSPORTELEMENT', /lift/), ...of('ELECTRICDISTRIBUTIONBOARD')]) for (let i = 0; i < b.p.length; i += 3) {
      const z = b.p[i + 2], r = z < 14.4 ? 2.15 : 2.15 - (0.53 * (z - 14.4)) / 101.2; if (Math.hypot(b.p[i], b.p[i + 1]) > r) throw new Error(`${b.name} stands out of the tower at ${z}`)
    }
  })

  it('holds as much concrete as it says, all of it under the grass but for the pedestal', () => {
    const [foot] = of('FOOTING'), said = Number(text.match(/'Qto_FootingBaseQuantities'[^;]*/) && text.match(/IFCQUANTITYVOLUME\('GrossVolume',\$,\$,(5\d\d\.\d+)/)![1])
    expect(volume(foot.p)).toBeCloseTo(said, 0); expect(said).toBeCloseTo(582, 0)
    for (let i = 0; i < foot.p.length; i += 3) { const r = Math.hypot(foot.p[i], foot.p[i + 1]); if (r > 3.2) expect(ground(foot.p[i], foot.p[i + 1])! - foot.p[i + 2]).toBeGreaterThan(0.3) }
  })

  it('brings its pad and its track over the slope, never under it, up to the road', () => {
    const [pad] = of('PAVEMENT'), join = of('GEOGRAPHICELEMENT', /meets the road/)[0]
    // The upper of the two faces, whichever corner: compared with the grass under it.
    let worst = Infinity
    for (const b of [pad, join]) for (let i = 0; i < b.p.length; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = b.p.slice(i, i + 9), up = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
      if (up > 1e-6) worst = Math.min(worst, (az + bz + cz) / 3 - ground((ax + bx + cx) / 3, (ay + by + cy) / 3)!)
    }
    expect(worst).toBeGreaterThan(0.05)
    expect(join.hi[2]).toBeCloseTo(ground(120, -12)!, 0)
    expect(volume(of('EARTHWORKSFILL')[0].p)).toBeGreaterThan(3000)
  })

  it('lets the map keep its hillside whole: no lid, no pit and no earth of its own', () => {
    // Hidden with the turbine for the step «today», a hole in the map stayed behind as a white spot.
    expect(map.earth ?? false).toBe(false); expect(map.rings).toEqual([])
    const [foot] = of('FOOTING'); for (let a = 0; a < 6.28; a += 0.2) expect(foot.hi[2] - ground(2.97 * Math.cos(a), 2.97 * Math.sin(a))!).toBeGreaterThan(0.6)
  })
})

describe('the two files beside it', () => {
  it('have a turbine of the size of the old ones and a person, on the same place', () => {
    const conv = (s: string): string => s.match(/=IFCMAPCONVERSION\([^,]*,[^,]*,(.*)\)/)![1]
    for (const p of FILES.slice(1)) { const s = readFileSync(at(p), 'utf8'); expect(conv(s)).toBe(conv(text)); expect(s).toContain('For scale only, invented') }
    const tip = Math.max(...old.map((b) => b.hi[2])); expect(tip).toBeCloseTo(59.5, 1)
    const said = readFileSync(at(FILES[1]), 'utf8'); expect([value('HubHeight', said), value('RotorDiameter', said)]).toEqual([40, 39])
    expect(person).toHaveLength(1); expect(person[0].hi[2] - person[0].lo[2]).toBeCloseTo(1.75, 2)
  })
})

describe('its scene', () => {
  const raw = readFileSync(at('scenes/wind-turbine-navarre.scene.json'), 'utf8'), scene = parseSceneDoc(raw), doc = JSON.parse(raw)
  it('opens the file in its own colours and says what is invented and what the map estimates', () => {
    expect(scene).toMatchObject({ ok: true, warnings: [] })
    expect(doc.models.map((m: { url: string }) => m.url)).toEqual(['/models/wind-turbine/wind-turbine-navarre.ifc', '/models/wind-turbine/wind-turbine-person.ifc'])
    expect(doc.view.finish).toBe('file')
    const meta = JSON.stringify(doc.meta); expect(meta).toMatch(/invented/); expect(meta).toMatch(/nobody plans it/); expect(meta).toMatch(/no wind data/); expect(doc.meta.license).toContain('OpenStreetMap'); expect(doc.meta.license).toContain('Instituto Geográfico Nacional')
  })
  it('shows today and the new one from the very same camera, and cuts only where it looks inside', () => {
    const [today, next, room, tower, foot] = doc.story.steps
    expect(today.camera).toEqual(next.camera); expect(doc.view.camera).toEqual(today.camera)
    expect(today.show).toEqual(['today']); for (const s of [next, room, tower, foot]) expect(s.show).toEqual([])
    expect(doc.story.steps.map((s: { section?: object }) => !!s.section)).toEqual([false, false, true, true, true, false, false])
    // The camera is on the side that is taken away.
    for (const s of [room, tower, foot]) expect(s.section.normal.reduce((a: number, n: number, i: number) => a + n * (s.camera.position[i] - s.section.point[i]), 0)).toBeLessThan(-1)
  })
  it('tells its steps in the ten languages of the site', () => {
    expect(doc.story.steps.length).toBeGreaterThanOrEqual(6)
    for (const s of doc.story.steps) for (const t of [s.title, s.text]) expect(Object.keys(t).sort()).toEqual(['ca', 'de', 'en', 'es', 'fr', 'it', 'ja', 'pt', 'th', 'zh'])
  })
})
