// The house on a slope (build-hillside-house.py), read the way the app reads it: its volumes measured
// again from the ground and from the shapes, and what the map does with the hillside under it.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import * as THREE from 'three'
import * as WebIFC from 'web-ifc'
import { insideRing, ModelParts, modelGroundSteps, type ModelGround } from '../../src/lib/geo/model-ground'
import { buildModelGround } from '../../src/lib/geo/model-ground-mesh'

const read = (p: string): string => readFileSync(path.join(process.cwd(), p), 'utf8')
const SOIL = read('public/models/hillside-house/hillside-excavation.ifc'), HOUSE = read('public/models/hillside-house/hillside-house.ifc')
const relief = JSON.parse(read('scripts/samples/hillside-ground.json')) as { lat: number; lon: number; yaw: number; z0: number; x0: number; y0: number; d: number; cm: number[][] }
/** The ground of the map in the frame of the house, metres over its upper floor. Two triangles a square, as in the file. */
function ground(x: number, y: number): number {
  const i = (x - relief.x0) / relief.d, j = (y - relief.y0) / relief.d, a = Math.floor(i), b = Math.floor(j), f = i - a, k = j - b, g = (p: number, q: number): number => relief.cm[q][p] / 100
  return f > k ? g(a, b) + f * (g(a + 1, b) - g(a, b)) + k * (g(a + 1, b + 1) - g(a + 1, b)) : g(a, b) + k * (g(a, b + 1) - g(a, b)) + f * (g(a + 1, b + 1) - g(a, b + 1))
}
/** The file's origin is this far downhill from the frame of the ground. */
const DOWN = 14, DEEP = -14, BLOCK = { x0: -10, x1: 13, y0: -31, y1: -1 }

interface Part { cls: string; name: string; gid: string; tris: number[] }
let api: WebIFC.IfcAPI
/** Triangles in the frame of the ground: x along the road, y uphill, z up. `cuts: false` reads the ground before anything is taken out. */
function parts(ifc: string, cuts = true): Part[] {
  const text = cuts ? ifc : ifc.replace(/^#\d+=IFCRELVOIDSELEMENT\(.*$/gm, ''), out: Part[] = []
  const id = api.OpenModel(new Uint8Array(Buffer.from(text)), { COORDINATE_TO_ORIGIN: false })
  api.StreamAllMeshes(id, (m) => {
    const line = api.GetLine(id, m.expressID) as { Name?: { value: string }; GlobalId: { value: string } }, tris: number[] = []
    for (let i = 0; i < m.geometries.size(); i++) {
      const part = m.geometries.get(i), g = api.GetGeometry(id, part.geometryExpressID), t = part.flatTransformation
      const v = api.GetVertexArray(g.GetVertexData(), g.GetVertexDataSize()), ix = api.GetIndexArray(g.GetIndexData(), g.GetIndexDataSize())
      for (const k of ix) { const x = v[k * 6], y = v[k * 6 + 1], z = v[k * 6 + 2]; tris.push(t[0] * x + t[4] * y + t[8] * z + t[12], -(t[2] * x + t[6] * y + t[10] * z + t[14]) - DOWN, t[1] * x + t[5] * y + t[9] * z + t[13]) }
    }
    out.push({ cls: api.GetNameFromTypeCode(api.GetLineType(id, m.expressID)).toUpperCase(), name: line.Name?.value ?? '', gid: line.GlobalId.value, tris })
  })
  api.CloseModel(id); return out
}
/** What a closed shape holds, from its faces. */
function volume(t: number[]): number {
  let v = 0
  for (let i = 0; i < t.length; i += 9) v += t[i] * (t[i + 4] * t[i + 8] - t[i + 5] * t[i + 7]) + t[i + 1] * (t[i + 5] * t[i + 6] - t[i + 3] * t[i + 8]) + t[i + 2] * (t[i + 3] * t[i + 7] - t[i + 4] * t[i + 6])
  return v / 6
}
/** Metres of the shapes over and under one point of the plan. */
function column(list: Part[], x: number, y: number): number {
  let sum = 0
  for (const { tris: t } of list) for (let i = 0; i < t.length; i += 9) {
    const ax = t[i] - x, ay = t[i + 1] - y, bx = t[i + 3] - x, by = t[i + 4] - y, cx = t[i + 6] - x, cy = t[i + 7] - y
    const u = bx * cy - by * cx, v = cx * ay - cy * ax, w = ax * by - ay * bx
    if (!((u >= 0 && v >= 0 && w >= 0) || (u <= 0 && v <= 0 && w <= 0))) continue
    const a = u + v + w; if (Math.abs(a) < 1e-9) continue
    sum += Math.sign(a) * (u * t[i + 2] + v * t[i + 5] + w * t[i + 8]) / a
  }
  return sum
}
/** A quantity as it is written in the file, by the name of its element. */
function written(ifc: string, name: string, quantity: string): number {
  const id = new RegExp(`#(\\d+)=IFC\\w+\\('[^']+',#\\d+,'${name}'`).exec(ifc)![1]
  for (const [, set] of ifc.matchAll(new RegExp(`=IFCRELDEFINESBYPROPERTIES\\([^(]*\\((?:#\\d+,)*#${id}(?:,#\\d+)*\\),#(\\d+)\\)`, 'g'))) {
    const rows = new RegExp(`^#${set}=IFCELEMENTQUANTITY\\(.*\\(([^)]*)\\)\\);`, 'm').exec(ifc); if (!rows) continue
    for (const r of rows[1].split(',')) { const q = new RegExp(`^${r}=IFCQUANTITY\\w+\\('${quantity}',\\$,\\$,([-\\d.E]+)`, 'm').exec(ifc); if (q) return Number(q[1]) }
  }
  return NaN
}
const count = (f: string, cls: string): number => (f.match(new RegExp(`=${cls}\\(`, 'g')) ?? []).length
const of = (list: Part[], cls: string): Part[] => list.filter((p) => p.cls === cls)

let soil: Part[], whole: Part[], house: Part[], laid: ModelGround
/** What the map does with its ground under these parts, with its relief `off` metres over the file's. */
function measured(list: Part[], off: (x: number, y: number) => number = () => 0): ModelGround {
  const all = new ModelParts(), one = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
  for (const p of list) { const v: number[] = []; for (let i = 0; i < p.tris.length; i += 3) v.push(p.tris[i], p.tris[i + 2], -p.tris[i + 1]); all.add(p.cls, v, Uint32Array.from({ length: v.length / 3 }, (_, i) => i), one) }
  const at = (x: number, y: number): number => ground(Math.min(16.9, Math.max(-13.9, x)), Math.min(2.9, Math.max(-32.9, y))) + off(x, y)
  for (const it_ = modelGroundSteps(all, (x, z) => at(x, -z), 0); ;) { const r = it_.next(); if (r.done) return r.value! }
}
const opened = (g: ModelGround, x: number, y: number): boolean => g.rings.some((r) => insideRing({ x, y: -y }, r.outer) && !r.holes.some((h) => insideRing({ x, y: -y }, h)))
beforeAll(async () => {
  api = new WebIFC.IfcAPI(); api.SetWasmPath(`${process.cwd()}/node_modules/web-ifc/`, true); await api.Init()
  soil = parts(SOIL); whole = parts(SOIL, false); house = parts(HOUSE)
  laid = measured(house)
}, 120_000)

describe('the soil, measured again', () => {
  it('has in each cut and each fill the volume that is written on it', () => {
    const cuts = of(whole, 'IFCEARTHWORKSCUT'), fills = of(house, 'IFCEARTHWORKSFILL')
    expect(cuts.length).toBe(count(SOIL, 'IFCEARTHWORKSCUT')); expect(cuts.length).toBeGreaterThanOrEqual(9); expect(fills.length).toBeGreaterThanOrEqual(7)
    for (const c of cuts) { const v = volume(c.tris); expect(written(SOIL, c.name, 'UndisturbedVolume'), c.name).toBeCloseTo(v, 1); expect(written(SOIL, c.name, 'LooseVolume'), c.name).toBeCloseTo(v * 1.25, 1) }
    for (const f of fills) expect(written(HOUSE, f.name, 'CompactedVolume'), f.name).toBeCloseTo(volume(f.tris), 1)
  })
  it('counts no soil twice and no air: hillside, less what stays, is what the cuts hold', () => {
    const cuts = of(whole, 'IFCEARTHWORKSCUT'), stays = house.filter((p) => p.name === 'The hillside after the dig'); let sum = 0, off = 0, n = 0
    expect(stays).toHaveLength(1)
    // The last metre of the block falls away on three sides, and nothing is dug there.
    for (let x = BLOCK.x0 + 1.257; x < BLOCK.x1 - 1; x += 0.5) for (let y = BLOCK.y0 + 1.263; y < BLOCK.y1; y += 0.5) {
      const taken = ground(x, y) - DEEP - column(stays, x, y); sum += taken * 0.25; n++
      off = Math.max(off, Math.abs(taken - column(cuts, x, y)))
    }
    expect(n).toBe(42 * 58); expect(off).toBeLessThan(0.02)
    const total = cuts.reduce((a, c) => a + volume(c.tris), 0)
    expect(Math.abs(sum / total - 1)).toBeLessThan(0.02)
  })
  it('takes every cut from a ground: a hole has something it is a hole in', () => {
    const strata = new Set([...SOIL.matchAll(/#(\d+)=IFCGEOTECHNICALSTRATUM\(/g)].map((m) => m[1])), cuts = [...SOIL.matchAll(/#(\d+)=IFCEARTHWORKSCUT\(/g)].map((m) => m[1])
    const pairs = [...SOIL.matchAll(/=IFCRELVOIDSELEMENT\([^#]*#\d+,\$,\$,#(\d+),#(\d+)\)/g)]
    expect(pairs.map((m) => m[2]).sort()).toEqual(cuts.sort()); for (const p of pairs) expect(strata.has(p[1])).toBe(true)
  })
  it('writes what is taken out in one file and what is put back in the other', () => {
    expect(HOUSE).not.toMatch(/UndisturbedVolume|IFCEARTHWORKSCUT/); expect(SOIL).not.toMatch(/CompactedVolume|IFCEARTHWORKSFILL/)
    expect(written(HOUSE, 'The hillside after the dig', 'Volume')).toBeNaN()
  })
  it('puts back no more than was taken out, once both are measured in the ground', () => {
    const cut = of(whole, 'IFCEARTHWORKSCUT').reduce((a, c) => a + volume(c.tris), 0), fill = of(house, 'IFCEARTHWORKSFILL').filter((f) => !/ravel/.test(f.name)).reduce((a, c) => a + volume(c.tris), 0)
    expect(fill / 0.9).toBeLessThan(cut); expect(fill).toBeGreaterThan(cut * 0.4)
  })
})

describe('the house on it', () => {
  it('is a whole house: three floors a half level apart, with their rooms, stairs, doors and windows', () => {
    const levels = [...HOUSE.matchAll(/=IFCBUILDINGSTOREY\(.*?'([^']+)'.*,([-\d.]+)\);/g)].map((m) => Number(m[2])).sort((a, b) => a - b)
    expect(levels).toEqual([-3.8, -1.9, 0, 3.3])
    expect(count(HOUSE, 'IFCSPACE')).toBe(8); expect(count(HOUSE, 'IFCWINDOW')).toBeGreaterThanOrEqual(15); expect(count(HOUSE, 'IFCDOOR')).toBe(7); expect(count(HOUSE, 'IFCSTAIRFLIGHT')).toBe(4); expect(count(HOUSE, 'IFCROOF')).toBe(3)
    expect(count(HOUSE, 'IFCRELFILLSELEMENT')).toBe(count(HOUSE, 'IFCOPENINGELEMENT')); expect(count(HOUSE, 'IFCOPENINGELEMENT')).toBeGreaterThanOrEqual(18)
  })
  it('holds the hill with what a wall needs: footing, drain, gravel, cloth, membrane and holes', () => {
    expect((HOUSE.match(/\.RETAININGWALL\./g) ?? []).length).toBeGreaterThanOrEqual(5); expect(count(HOUSE, 'IFCFOOTING')).toBe(5)
    for (const n of ['Perforated drain behind the wall', 'Weep holes through the wall', 'Studded membrane on the wall', 'Filter cloth round the gravel', 'Drainage gravel behind the uphill wall']) expect(HOUSE).toContain(n)
  })
  it('has nothing in the air: each thing touches the ground or another thing', () => {
    const box = (t: number[]): number[] => { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = 0; i < t.length; i++) { b[i % 3] = Math.min(b[i % 3], t[i]); b[3 + (i % 3)] = Math.max(b[3 + (i % 3)], t[i]) } return b }
    const all = house.map((p) => ({ p, b: box(p.tris) })), near = (a: number[], b: number[]): boolean => [0, 1, 2].every((k) => a[k] < b[k + 3] + 0.06 && b[k] < a[k + 3] + 0.06)
    const held = new Set(all.filter((q) => q.p.cls === 'IFCGEOTECHNICALSTRATUM'))
    for (let grew = true; grew;) { grew = false; for (const q of all) if (!held.has(q) && [...held].some((h) => near(q.b, h.b) && (h.p.cls !== 'IFCGEOTECHNICALSTRATUM' || low(q.p.tris)))) { held.add(q); grew = true } }
    expect(all.filter((q) => !held.has(q)).map((q) => q.p.name)).toEqual([])
  })
  it('stands under no hillside: no room lower than the ground of the map is covered by it', () => {
    const open = (x: number, y: number): boolean => laid.rings.some((r) => insideRing({ x, y: -y }, r.outer) && !r.holes.some((h) => insideRing({ x, y: -y }, h)))
    for (let x = -4.8; x < 5; x += 0.8) for (let y = -21.2; y < -9.8; y += 0.8) if (ground(x, y) > (y > -13.5 ? 0 : y > -17.5 ? -1.9 : -3.8) - 0.02) expect(open(x, y), `${x.toFixed(1)}, ${y.toFixed(1)}`).toBe(true)
    // The court dug into the slope, the roof terrace and the steps beside the house too.
    for (const [x, y] of [[-6, -5], [-3, -5], [1, -4], [-4, -10], [-6.2, -10], [-6.2, -12]]) { expect(ground(x, y)).toBeGreaterThan(1); expect(open(x, y), `${x}, ${y}`).toBe(true) }
  })
  it('meets the hillside of the map along its four sides, and goes under it at the edge of the block', () => {
    const top = house.filter((p) => /hillside after|Topsoil put back|Backfill beside/.test(p.name)), over = (x: number, y: number): number => column(top, x, y) + DEEP - ground(x, y)
    for (const [x, y] of [[-8.9, -5.1], [-8.9, -15.1], [-8.9, -27.1], [11.9, -12.1], [11.9, -25.1], [0.2, -29.9], [6.1, -29.9], [-5.1, -29.9]]) expect(Math.abs(over(x, y)), `${x}, ${y}`).toBeLessThan(0.05)
    // A relief drawn up to a metre lower there showed the cut face of the block.
    for (const [x, y] of [[-9.95, -5.1], [-9.95, -15.1], [12.95, -12.1], [0.2, -30.95]]) { expect(over(x, y), `${x}, ${y}`).toBeLessThan(-1); expect(over(x, y)).toBeGreaterThan(-1.3) }
    for (const [x, y] of [[-9.6, -5.1], [-9.6, -15.1], [-9.6, -26.1], [12.6, -12.1], [0.2, -30.6]]) expect(laid.rings.some((r) => insideRing({ x, y: -y }, r.outer) && !r.holes.some((h) => insideRing({ x, y: -y }, h))), `${x}, ${y} open`).toBe(false)
  })
})
describe('the map gives way to the ground a file brings', () => {
  /** Points of the block, half a metre in from its edge, where the map goes on over the file. */
  const kept = (g: ModelGround): string[] => { const out: string[] = []; for (let x = BLOCK.x0 + 0.5; x < BLOCK.x1; x += 0.7) for (let y = BLOCK.y0 + 0.5; y < BLOCK.y1 - 0.4; y += 0.7) if (!opened(g, x, y)) out.push(`${x.toFixed(1)}, ${y.toFixed(1)}`); return out }
  it('over the whole block of the excavation, cuts in it or out of it, steep as it is', () => {
    for (const list of [soil, soil.filter((p) => p.cls !== 'IFCEARTHWORKSCUT')]) {
      const g = measured(list)
      expect(g.earth).toBe(true); expect(kept(g)).toEqual([])
      expect(opened(g, BLOCK.x0 - 0.5, -15)).toBe(false); expect(opened(g, 0, BLOCK.y0 - 0.5)).toBe(false)
    }
  })
  it('also where its relief lies a little over the file, or bends another way', () => {
    // The file stands 0.10 m up. Under the map by 0.15 m all over, then in waves of 0.6 m, as between two reliefs.
    expect(kept(measured(soil, () => 0.25))).toEqual([])
    const g = measured(soil, (x, y) => 0.1 + 0.6 * Math.sin(x / 5) * Math.sin(y / 6)), left = kept(g).map((q) => q.split(', ').map(Number))
    // And over a brow the relief of the map cuts off by a metre: the hole under it has no grass.
    expect(kept(measured(soil, (x, y) => (y > -12 && y < -5 ? -1.2 : 0)))).toEqual([])
    // At the rim it may stay, no further in than a metre and a half.
    for (const [x, y] of left) expect(Math.min(x - BLOCK.x0, BLOCK.x1 - x, y - BLOCK.y0, BLOCK.y1 - y), `${x}, ${y}`).toBeLessThan(1.8)
  })
  it('and ends in earth, no higher than the lower of the two grounds', () => {
    for (const [name, off] of [['file 0.1 over', 0], ['map 0.1 over', 0.2], ['map 0.4 over', 0.5]] as const) {
      const map = (x: number, y: number): number => ground(Math.min(16.9, Math.max(-13.9, x)), Math.min(2.9, Math.max(-32.9, y))) + off, file = (x: number, y: number): number => ground(x, y) + 0.1
      const edge = buildModelGround([measured(soil, () => off)], (x, z) => map(x, -z), false)!.object.children.find((c) => c.name === 'model-ground-edge') as THREE.Mesh, p = edge.geometry.attributes.position, c = edge.geometry.attributes.color
      expect(p.count).toBeGreaterThan(200); let over = -9
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i) + edge.position.x, y = -(p.getZ(i) + edge.position.z), z = p.getY(i) + edge.position.y
        if (x < BLOCK.x0 || x > BLOCK.x1 || y < BLOCK.y0 || y > BLOCK.y1) continue
        over = Math.max(over, z - Math.max(Math.min(map(x, y), file(x, y)), map(x, y) - 0.25))
        expect(c.getX(i)).toBeGreaterThan(c.getZ(i) * 1.5)
      }
      expect(over, name).toBeLessThan(0.12); expect(over, name).toBeGreaterThan(-0.2)
    }
  })
  it('not to a layer far under a street, nor to the fill beside a tunnel', () => {
    expect(measured(soil, () => 6).earth).toBeUndefined()
    const flat = (cls: string): ModelParts => { const m = new ModelParts(); m.add(cls, [0, 0, 0, 20, 0, 0, 20, 0, 20, 0, 0, 20], [0, 2, 1, 0, 3, 2], [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); return m }
    const run = (cls: string, road: boolean): ModelGround => { for (const s of [modelGroundSteps(flat(cls), (x) => x * 0.6 - 6, 0, road)]) for (;;) { const r = s.next(); if (r.done) return r.value! } throw new Error() }
    expect(run('IFCEARTHWORKSFILL', true).earth).toBeUndefined()
  })
})
/** Does the lowest of it reach the ground, dug or put back? */
function low(t: number[]): boolean {
  let k = 2; for (let i = 2; i < t.length; i += 3) if (t[i] < t[k]) k = i
  const x = t[k - 2], y = t[k - 1]; if (x < BLOCK.x0 || x > BLOCK.x1 || y < BLOCK.y0 || y > BLOCK.y1) return false
  return t[k] < Math.max(ground(x, y), column(house.filter((p) => /STRATUM|FILL/.test(p.cls)), x, y) + DEEP) + 0.08
}

describe('the two files and their scene', () => {
  it('are IFC4X3, small, on the same place, and say that they are invented', () => {
    for (const f of [SOIL, HOUSE]) { expect(f).toMatch(/FILE_SCHEMA\(\('IFC4X3/); expect(f.length).toBeLessThan(6e6); expect(f).toContain('IFCVO_Provenance'); expect(f).toMatch(/invented/); expect(f).toContain('EPSG:25831') }
    const place = (f: string): string => /=IFCMAPCONVERSION\(#\d+,#\d+,(.*)\);/.exec(f)![1]
    expect(place(SOIL).split(',').slice(0, 2)).toEqual(place(HOUSE).split(',').slice(0, 2)); expect(Number(place(SOIL).split(',')[2]) - relief.z0).toBeCloseTo(0.1, 6); expect(Number(place(HOUSE).split(',')[2])).toBeCloseTo(relief.z0, 3)
    // The origin stands just over the ground: the map never sinks a file whose origin is under it.
    expect(-ground(0, -DOWN)).toBeGreaterThan(0.2); expect(-ground(0, -DOWN)).toBeLessThan(4)
  })
  it('give every rooted thing an id of its own', () => {
    for (const f of [SOIL, HOUSE]) { const ids = [...f.matchAll(/=IFC\w+\('([0-9A-Za-z_$]{22})',#/g)].map((m) => m[1]); expect(ids.length).toBeGreaterThan(40); expect(new Set(ids).size).toBe(ids.length) }
  })
  it('are told in five steps and ten languages', () => {
    const scene = JSON.parse(read('public/scenes/hillside-house.scene.json'))
    for (const m of scene.models) expect(read(`public${m.url}`)).toContain('IFC4X3')
    expect(scene.meta.notes[0]).toMatch(/invented/); expect(scene.meta.license).toMatch(/OpenStreetMap/); expect(scene.meta.license).toMatch(/ICGC/)
    expect(scene.story.steps).toHaveLength(5)
    for (const s of scene.story.steps) for (const t of [s.title, s.text]) expect(Object.keys(t).sort()).toEqual(['ca', 'de', 'en', 'es', 'fr', 'it', 'ja', 'pt', 'th', 'zh'])
  })
  it('have the same volumes in the table one downloads', () => {
    const rows = read('public/models/hillside-house/hillside-volumes.csv').trim().split('\n').slice(1).map((r) => r.split(','))
    for (const [kind, name, , inGround, loose] of rows.filter((r) => r[0] === 'cut')) { expect(kind).toBe('cut'); expect(written(SOIL, name, 'UndisturbedVolume')).toBeCloseTo(Number(inGround), 1); expect(written(SOIL, name, 'LooseVolume')).toBeCloseTo(Number(loose), 1) }
    expect(rows.filter((r) => r[0] === 'cut')).toHaveLength(count(SOIL, 'IFCEARTHWORKSCUT')); expect(rows.filter((r) => r[0] === 'fill')).toHaveLength(count(HOUSE, 'IFCEARTHWORKSFILL'))
  })
})
