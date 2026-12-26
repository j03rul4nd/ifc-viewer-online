import { describe, expect, it } from 'vitest'
import { parseOsmFeatures, type OsmFeature } from '../osm-features'
import { coverAt, gradeStrips, lengthOf, stripAt, type PlatformStrip } from './platform-strip'
import { drawFloor, drawOpen, drawRoof, postRow, roofSection, TACTILE_M } from './platform-body'
import { BAY_M, KIND, PlatformSoup } from './platform-material'
import { planFit } from './platform-fit'
import { pieceOf } from './platform-kit'
import { platformThings } from './platform-things'
import { drawLifts, drawStairs, liftsOn, stairsOn } from './platform-stairs'
import { drawFront, frontsOf } from './station-front'
import { drawRoofCell, roofCells, stationRoofs } from './station-roof'
import { platformLayerSteps } from './platform-layer'
import { runToEnd } from '../steps'
import { drawBand, OVER_WIRE_M, piersUnder } from './over-tracks'

const LAT = 35.66, LON = 139.7, KX = 111_320 * Math.cos((LAT * Math.PI) / 180)
const local = (p: { lat: number; lon: number }): { x: number; y: number } => ({ x: (p.lon - LON) * KX, y: (p.lat - LAT) * 111_132 })
let id = 1
const way = (pts: number[][], tags: Record<string, string>): unknown => ({ type: 'way', id: id++, tags, geometry: pts.map(([x, y]) => ({ lat: LAT + y / 111_132, lon: LON + x / KX })) })
const track = (x: number, tags: Record<string, string> = {}): unknown => way(Array.from({ length: 21 }, (_, i) => [x, -100 + i * 20]), { railway: 'rail', gauge: '1067', ...tags })
/** An island nine metres wide between two tracks, unless told otherwise. */
const quay = (tags: Record<string, string> = {}, x0 = 1.2, x1 = 10.8, y0 = 3.3, y1 = 201.7): unknown => way([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], { railway: 'platform', ...tags })
const node = (x: number, y: number, tags: Record<string, string>): unknown => ({ type: 'node', id: id++, lat: LAT + y / 111_132, lon: LON + x / KX, tags })
const parse = (...elements: unknown[]): OsmFeature[] => parseOsmFeatures({ elements })
const strips = (...e: unknown[]): PlatformStrip[] => gradeStrips(parse(...e), local, () => ({ z: 0, groundZ: 0 }), () => Infinity, () => 0)
const one = (tags: Record<string, string> = {}): PlatformStrip => strips(quay({ shelter: 'yes', ref: '3;4', ...tags }), track(0), track(12), node(20, 100, { railway: 'station', name: '新宿', 'name:en': 'Shinjuku Station' }))[0]

/** Every triangle of a soup, with its kind. */
function* faces(s: PlatformSoup): Generator<{ kind: number; p: number[][]; n: number[] }> {
  for (let i = 0; i < s.idx.length; i += 3) {
    const v = s.idx.slice(i, i + 3)
    yield { kind: s.look[v[0] * 4], p: [...v].map((k) => [...s.pos.slice(k * 3, k * 3 + 3)]), n: [...s.nor.slice(v[0] * 3, v[0] * 3 + 3)].map((x) => x / 127) }
  }
}

describe('what a platform says of itself', () => {
  it('has its numbers, its floor and its station, and nothing that nobody mapped', () => {
    const f = one({ surface: 'asphalt', bench: 'no' }).facts
    expect(f).toMatchObject({ numbers: ['3', '4'], surface: 'asphalt', bench: false, name: '新宿', latin: 'Shinjuku' })
    expect(f.bin).toBeUndefined(); expect(f.machines).toBe(true)
    expect(strips(quay(), track(0))[0].facts.name).toBeUndefined()
  })
  it('takes a name of its own for the station, but not one that is a number of platform', () => {
    const at = (name: string): string | undefined => strips(quay({ name }), track(0), node(20, 100, { railway: 'station', name: '新宿' }))[0].facts.name
    expect(at('西太子堂')).toBe('西太子堂')
    expect(at('新宿駅1・2番線ホーム')).toBe('新宿')
  })
})

describe('a platform as a strip', () => {
  it('goes from one end of the outline to the other, and leaves room for the train', () => {
    const p = one(), a = p.at[0], b = p.at[p.at.length - 1]
    expect(lengthOf(p)).toBeCloseTo(198.4, 0)
    expect(Math.min(a.y, b.y)).toBeCloseTo(3.3, 0)
    // Drawn 1.2 m from the middle of the track: half a car is 1.475 m.
    for (const q of p.at) for (const d of [q.right, q.left]) { const x = q.x - q.uy * d; expect(Math.min(Math.abs(x), Math.abs(x - 12))).toBeGreaterThan(1.475 + 0.05) }
    expect(p.at.every((q) => q.onRight && q.onLeft)).toBe(true)
    expect(p.at[4].z).toBeCloseTo(0.4 + 0.33 + 1.1, 2)
  })
  it('is marked, so that no slab is drawn under it, and only where there is a track along it', () => {
    const fs = parse(quay(), track(0), quay({}, 80, 90))
    expect(fs.filter((f) => f.style.railKind === 'platform').map((f) => f.style.platformStrip)).toEqual([true, undefined])
  })
  it('has a roof only where it is said to be sheltered, and none under another roof', () => {
    expect(strips(quay(), track(0), track(12))[0].roofs).toHaveLength(0)
    expect(one().roofs).toHaveLength(1)
    const half = strips(quay({ shelter: 'yes' }), track(0), track(12), way([[-9, -20], [30, -20], [30, 90], [-9, 90], [-9, -20]], { building: 'train_station', height: '14' }))[0]
    expect(half.roofs).toHaveLength(1)
    expect(half.roofs[0][1] - half.roofs[0][0]).toBeLessThan(115)
    expect(coverAt(half, half.at[0].y < half.at[3].y ? 20 : lengthOf(half) - 20)).toBeGreaterThan(0.9)
  })
})

describe('what is built on it', () => {
  it('has a floor that looks up, whole, with a strip of studs at each track', () => {
    const p = one(), s = new PlatformSoup()
    drawFloor(p, s)
    let area = 0, studs = 0
    for (const f of faces(s)) {
      if (f.n[2] < 0.9) continue
      const [a, b, c] = f.p, A = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2
      area += A
      if (f.kind === KIND.tactile) studs += A
    }
    const wide = p.at[5].left - p.at[5].right
    expect(area / (lengthOf(p) * wide)).toBeCloseTo(1, 2)
    expect(studs).toBeCloseTo(lengthOf(p) * (TACTILE_M[1] - TACTILE_M[0]) * 2, 0)
  })
  it('carries its roof on posts clear of the studs, with room for heads and wires', () => {
    for (const p of [one(), strips(quay({ shelter: 'yes' }, 1.7, 6.2), track(0))[0], strips(quay({ shelter: 'yes' }, 1.7, 7.9), track(0), track(9.6))[0]]) {
      const s = new PlatformSoup(), z = p.at[0].z
      drawRoof(p, s); drawOpen(p, s)
      expect(s.triangles).toBeGreaterThan(500)
      expect(s.pos.every(Number.isFinite)).toBe(true)
      const posts = postRow(p)
      expect(posts.length).toBeGreaterThan(10)
      for (const { s: at, d } of posts) { const q = stripAt(p, at); expect(at % BAY_M).toBeCloseTo(0, 5); if (q.onRight) expect(d - q.right).toBeGreaterThan(TACTILE_M[1] + 0.1); if (q.onLeft) expect(q.left - d).toBeGreaterThan(TACTILE_M[1] + 0.1) }
      for (const f of faces(s)) if (f.kind === KIND.lamp || f.kind === KIND.soffit) expect(Math.min(...f.p.map((v) => v[2]))).toBeGreaterThan(z + 2.5)
      // Nothing of it in the way of a car or its wire: the eaves end at the platform's edge.
      const x = roofSection(p, stripAt(p, 60)), q = stripAt(p, 60)
      expect(x.d[0]).toBeGreaterThan(q.right - 0.4); expect(x.d[x.d.length - 1]).toBeLessThan(q.left + 0.4)
    }
  })
  it('sets things out where one can walk past them', () => {
    const p = one({ bench: 'yes' }), { fits, signs } = planFit(p)
    expect(new Set(fits.map((f) => f.slot)).size).toBeGreaterThan(5)
    for (const f of fits.filter((x) => x.slot === 'bench' || x.slot === 'machine')) expect(Math.abs(f.x - 6)).toBeLessThan(1)
    const stood = fits.filter((x) => ['bench', 'machine', 'bins', 'board'].includes(x.slot)).map((f) => f.y).sort((a, b) => a - b)
    for (let i = 1; i < stood.length; i++) expect(stood[i] - stood[i - 1]).toBeGreaterThan(1.5)
    expect(signs.some((x) => x.kind === 'name')).toBe(true); expect(signs.some((x) => x.kind === 'number')).toBe(true)
    // What the map says there is not, is not there.
    expect(planFit(one({ bench: 'no' })).fits.some((f) => f.slot === 'bench')).toBe(false)
    expect(planFit(strips(quay({ shelter: 'yes' }), track(0), track(12))[0]).signs).toHaveLength(0)
  })
  it('draws the things in reach as copies, a few hundred triangles each', () => {
    expect(pieceOf('bench', false)!.getAttribute('position').count).toBeLessThan(pieceOf('bench', true)!.getAttribute('position').count / 4)
    for (const slot of ['bench', 'machine', 'bins', 'board', 'foot', 'clock', 'speaker', 'button'] as const) {
      const g = pieceOf(slot, true)!
      expect(g.getAttribute('aLook').count).toBe(g.getAttribute('position').count)
      expect(g.getAttribute('position').count / 3).toBeLessThan(9000)
    }
    expect(platformThings([])).toBeNull()
    expect(platformThings(planFit(one()).fits)!.children.length).toBeGreaterThan(8)
  })
})

describe('a building the map puts over the tracks', () => {
  const hall = (tags: Record<string, string>, x0 = -40, x1 = 52): unknown => way([[x0, 40], [x1, 40], [x1, 120], [x0, 120], [x0, 40]], { building: 'train_station', ...tags })
  const built = (...e: unknown[]): OsmFeature[] => parse(...e).filter((f) => f.kind === 'building')
  it('starts above their wires, and keeps its ground floor beside them', () => {
    const all = built(hall({ layer: '2', height: '17.5' }), track(0), track(12)), over = all.filter((f) => f.style.overTracks)
    expect(over).toHaveLength(1)
    expect(over[0].height).toMatchObject({ minHeightM: OVER_WIRE_M, heightM: 17.5 })
    const beside = all.filter((f) => !f.style.overTracks)
    expect(beside).toHaveLength(2)
    for (const f of beside) {
      expect(f.height).toMatchObject({ minHeightM: 0, heightM: OVER_WIRE_M })
      for (const p of f.ring!.map(local)) expect(Math.min(Math.abs(p.x), Math.abs(p.x - 12))).toBeGreaterThan(2.5)
    }
  })
  it('stays as mapped where the map does not say it is over them, or is too low to be', () => {
    for (const t of [{ height: '17.5' }, { layer: '1', height: '7' }, { layer: '-1', height: '17' }] as Array<Record<string, string>>) expect(built(hall(t), track(0), track(12)).every((f) => !f.style.overTracks)).toBe(true)
    expect(built(hall({ layer: '1' }, 20, 90), track(0)).every((f) => !f.style.overTracks)).toBe(true)
    expect(built(hall({ layer: '1' }), track(0, { bridge: 'yes', layer: '1' })).every((f) => !f.style.overTracks)).toBe(true)
  })
  it('has columns only where a train clears them, and none on a platform', () => {
    const fs = parse(hall({ layer: '2' }), track(0), track(4), track(12)), out = piersUnder(fs, local)
    expect(out.length).toBeGreaterThan(5)
    for (const p of out) expect(Math.min(...[0, 4, 12].map((x) => Math.abs(p.x - x)))).toBeGreaterThan(1.475 + 0.45)
    expect(piersUnder(parse(hall({ layer: '2' }), quay(), track(0), track(12)), local)).toHaveLength(0)
  })
  it('stands on the platform under it, on columns with their own lamps', () => {
    const p = strips(quay({ shelter: 'yes' }), track(0), track(12), hall({ layer: '2' }))[0]
    expect(p.halls).toHaveLength(1)
    expect(p.halls![0].clearM).toBeCloseTo(OVER_WIRE_M - p.at[0].z, 1)
    expect(p.roofs.length).toBe(2)
  })
})

describe('the way into a station building', () => {
  const house = way([[100, 0], [160, 0], [160, 20], [100, 20], [100, 0]], { building: 'train_station', height: '9' })
  const fronts = (...e: unknown[]): ReturnType<typeof frontsOf> => frontsOf(parse(house, ...e), local)
  const named = node(130, 10, { railway: 'station', name: '新宿', 'name:en': 'Shinjuku Station' })
  it('is where the map has an entrance on its wall, looks out, and carries the name', () => {
    const [f, ...more] = fronts(named, node(130, 0, { entrance: 'main' }), node(130, 10, { entrance: 'yes' }))
    expect(more).toHaveLength(0)
    expect(f).toMatchObject({ main: true, name: '新宿', latin: 'Shinjuku' })
    expect(Math.sin(f.out)).toBeCloseTo(-1, 2); expect(f.y).toBeCloseTo(0, 1)
    const s = new PlatformSoup(), sign = drawFront(f, 5, s)!
    // Nothing of it inside the building, and the canopy over people's heads.
    expect(Math.max(...s.pos.filter((_, i) => i % 3 === 1))).toBeLessThan(0.05)
    for (const q of faces(s)) if (q.kind === KIND.lamp) expect(q.p[0][2]).toBeGreaterThan(5 + 2.6)
    expect(sign.foot[1]).toBeLessThan(-3)
  })
  it('is not invented, nor shared with an underground, nor opened into the next house', () => {
    expect(fronts(named)).toHaveLength(0)
    expect(fronts(named, node(130, 0, { railway: 'subway_entrance' }))).toHaveLength(0)
    expect(fronts(named, node(160, 10, { entrance: 'yes' }), way([[160, 0], [190, 0], [190, 20], [160, 20], [160, 0]], { building: 'yes' }))).toHaveLength(0)
  })
})

describe('words on the signs', () => {
  it('lie on their boxes, on both sides', () => {
    const p = one(), layer = runToEnd(platformLayerSteps([p]))!, words = layer.objects.find((o) => o.name === 'osm-platform-signs')
    // No canvas in a test: the plates may be missing, their places are what counts.
    const { signs } = planFit(p)
    if (!words) return
    const pos = (words as unknown as { geometry: { getAttribute(n: string): { count: number; getX(i: number): number; getY(i: number): number } } }).geometry.getAttribute('position')
    for (let i = 0; i < pos.count; i++) expect(Math.min(...signs.map((s) => Math.hypot(s.x - pos.getX(i), s.y - pos.getY(i))))).toBeLessThan(1.3)
  })
})

describe('the roof of a station', () => {
  const big = [[0, 0], [100, 0], [100, 70], [0, 70]].map(([x, y]) => ({ x, y }))
  it('has plant well inside its walls, none on a small one', () => {
    const cells = roofCells(big, [], 7)
    expect(cells.length).toBeGreaterThan(8)
    const a = new PlatformSoup()
    for (const c of cells) drawRoofCell(c, 17, a, a)
    for (let i = 0; i < a.pos.length; i += 3) { expect(a.pos[i]).toBeGreaterThan(2); expect(a.pos[i]).toBeLessThan(98); expect(a.pos[i + 1]).toBeGreaterThan(2); expect(a.pos[i + 1]).toBeLessThan(68) }
    expect(roofCells(big.map((p) => ({ x: p.x / 5, y: p.y / 5 })), [], 7)).toHaveLength(0)
  })
  it('makes nothing up on a monument', () => {
    const roof = (t: Record<string, string>): number => stationRoofs(parse(way([[0, 0], [100, 0], [100, 70], [0, 70], [0, 0]], { building: 'train_station', height: '12', ...t })), local, () => 7).length
    expect(roof({})).toBe(1); expect(roof({ heritage: '2' })).toBe(0)
  })
})

describe('stairs mapped on a platform', () => {
  const steps = (x: number, y0: number, y1: number, t: Record<string, string>): unknown => way([[x, y0], [x, y1]], { highway: 'steps', ...t })
  const at = (...e: unknown[]): PlatformStrip => {
    const fs = parse(quay({ shelter: 'yes' }), track(0), track(12), ...e), p = gradeStrips(fs, local, () => ({ z: 0, groundZ: 0 }), () => Infinity, () => 0)[0]
    p.stairs = stairsOn(p, fs.find((f) => f.id === p.id)!.style.platformStairs ?? [], local)
    return p
  }
  it('are one opening where they lie side by side, clear of the trains and of the posts', () => {
    const p = at(steps(5, 60, 72, { level: '-1;0', incline: 'up' }), steps(7, 60, 72, { level: '-1;0', incline: 'up', conveying: 'forward' }))
    expect(p.stairs).toHaveLength(1)
    const t = p.stairs![0]
    expect(t.up).toBe(false); expect(t.kind).toBeGreaterThan(1); expect(t.to - t.from).toBeCloseTo(12, 0)
    // The way of the line goes up from y = 60: its head, on the platform, is at 72.
    const head = stripAt(p, t.dir > 0 ? t.from : t.to)
    expect(head.y).toBeCloseTo(72, 0)
    expect(t.right).toBeGreaterThan(p.at[5].right + 1.5); expect(t.left).toBeLessThan(p.at[5].left - 1.5)
    for (const q of postRow(p)) expect(q.s > t.from && q.s < t.to && q.d > t.right && q.d < t.left).toBe(false)
    for (const f of planFit(p).fits) if (f.slot === 'bench') expect(f.y > 58 && f.y < 74).toBe(false)
    const holes = { pos: [] as number[], hole: [] as number[], dim: [] as number[], axis: [] as number[] }, s = new PlatformSoup()
    drawStairs(p, s, s, holes)
    expect(holes.pos).toHaveLength(18); expect(s.triangles).toBeGreaterThan(50)
  })
  it('go up only where a building over the tracks takes them, and none is made up', () => {
    const up = steps(6, 60, 72, { level: '0;1', incline: 'up' }), s = new PlatformSoup(), holes = { pos: [], hole: [], dim: [], axis: [] }
    drawStairs(at(up), s, s, holes)
    expect(s.triangles).toBe(0)
    const p = at(up, way([[-40, 50], [52, 50], [52, 120], [-40, 120], [-40, 50]], { building: 'train_station', layer: '2' }))
    drawStairs(p, s, s, holes)
    expect(Math.max(...s.pos.filter((_, i) => i % 3 === 2))).toBeGreaterThan(p.at[0].z + p.halls![0].clearM - 0.1)
    expect(at().stairs).toHaveLength(0)
    expect(at(steps(6, 60, 72, { level: '-3', tunnel: 'yes' })).stairs).toHaveLength(0)
  })
})

describe('the glass of a concourse', () => {
  it('stands a hand out of its long walls, and looks out', () => {
    for (const ring of [[[0, 0], [60, 0], [60, 40], [0, 40]], [[0, 40], [60, 40], [60, 0], [0, 0]]].map((r) => r.map(([x, y]) => ({ x, y })))) {
      const s = new PlatformSoup()
      drawBand(ring, 10, 10.7, s, s)
      for (const f of faces(s)) if (f.kind === KIND.glass) { const c = [0, 1].map((k) => (f.p[0][k] + f.p[1][k] + f.p[2][k]) / 3); expect((c[0] - 30) * f.n[0] + (c[1] - 20) * f.n[1]).toBeGreaterThan(0) }
      expect(Math.min(...s.pos.filter((_, i) => i % 3 === 0))).toBeGreaterThan(-0.2)
    }
    // Clicked every five metres it is the same wall.
    const soup = (r: number[][]): PlatformSoup => { const s = new PlatformSoup(); drawBand(r.map(([x, y]) => ({ x, y })), 10, 10.7, s, s); return s }
    const many = [...Array.from({ length: 12 }, (_, i) => [i * 5, i % 2 ? 0.05 : 0]), [60, 0], [60, 40], [0, 40]]
    expect(soup(many).triangles).toBe(soup([[0, 0], [60, 0], [60, 40], [0, 40]]).triangles)
    const low = new PlatformSoup(); drawBand([{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 60, y: 40 }], 10, 4, low, low)
    expect(low.triangles).toBe(0)
  })
})

describe('lifts mapped on a platform', () => {
  const at = (level: string): OsmFeature[] => parse(quay({ level: '0' }), track(0), track(12), node(6, 60, { highway: 'elevator', level }))
  it('are its own when they go up from it, not when they go down', () => {
    expect(at('0;1').find((f) => f.style.accessKind === 'elevator')!.style.platformLift).toBeTruthy()
    expect(at('-1;0').some((f) => f.style.platformLift)).toBe(false)
  })
  it('stand clear of the studs, under a building only, and as high as it is', () => {
    const p = one(), points = [{ lat: LAT + 60 / 111_132, lon: LON + 9 / KX }]
    expect(liftsOn(p, points, local)).toEqual([])
    p.halls = [{ from: 0, to: lengthOf(p), clearM: 5.4 }]
    p.lifts = liftsOn(p, points, local)
    expect(p.lifts).toHaveLength(1)
    const q = stripAt(p, p.lifts[0].from), s = new PlatformSoup()
    expect(q.left - p.lifts[0].left).toBeGreaterThan(1.4); expect(p.lifts[0].right - q.right).toBeGreaterThan(1.4)
    drawLifts(p, s, s)
    expect(Math.max(...s.pos.filter((_, i) => i % 3 === 2)) - q.z).toBeCloseTo(5.4, 1)
  })
})
