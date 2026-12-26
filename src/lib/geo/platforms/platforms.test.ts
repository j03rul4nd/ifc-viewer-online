import { describe, expect, it } from 'vitest'
import { parseOsmFeatures, type OsmFeature } from '../osm-features'
import { coverAt, gradeStrips, lengthOf, stripAt, type PlatformStrip } from './platform-strip'
import { drawFloor, drawOpen, drawRoof, postRow, roofSection, TACTILE_M } from './platform-body'
import { BAY_M, KIND, PlatformSoup } from './platform-material'
import { planFit } from './platform-fit'
import { pieceOf } from './platform-kit'
import { platformThings } from './platform-things'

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
    yield { kind: s.look[v[0] * 4], p: v.map((k) => s.pos.slice(k * 3, k * 3 + 3)), n: s.nor.slice(v[0] * 3, v[0] * 3 + 3) }
  }
}

describe('what a platform says of itself', () => {
  it('has its numbers, its floor and its station, and nothing that nobody mapped', () => {
    const f = one({ surface: 'asphalt', bench: 'no' }).facts
    expect(f).toMatchObject({ numbers: ['3', '4'], surface: 'asphalt', bench: false, name: '新宿', latin: 'Shinjuku' })
    expect(f.bin).toBeUndefined()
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
