import { describe, expect, it } from 'vitest'
import type { P2, Soup } from './building-soup'
import { mallBlock, type BlockShape } from './mall-block'
import { markStores, streetSide } from './mall-kinds'
import { shopSigns } from './shop-signs'
import { SKIN, STORE_SKIN_GLSL } from './store-skin-shader'
import type { OsmFeature } from './osm-features'

const rect = (w: number, d: number): P2[] => [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: d }, { x: 0, y: d }]
const shape = (seed: number, more: Partial<BlockShape> = {}): BlockShape => ({
  ring: rect(60, 40), holes: [], footM: -2, deckM: 37.1, topM: 38, raised: false, seed, street: (a, b) => (a.y === 0 && b.y === 0 ? 3 : a.x === 60 && b.x === 60 ? 1.5 : 0),
  blocked: () => false, groundM: () => 0, roof: true, fine: true, ...more,
})
function check(s: Soup & { fa: number[]; fb: number[]; fc: number[] }): void {
  const n = s.pos.length / 3
  expect(s.pos.every(Number.isFinite)).toBe(true)
  // Four numbers a vertex in each, or the mesh would clad the next building in them.
  for (const a of [s.fa, s.fb, s.fc]) expect(a.length).toBe(n * 4)
  // What the packed attributes can hold (building-pack).
  expect(Math.max(...s.fb.map(Math.abs))).toBeLessThan(32)
  expect(Math.max(...s.fa.map(Math.abs))).toBeLessThan(327)
}

describe('a department store in a street', () => {
  it('is well formed whatever its variant, and stays near its outline', () => {
    for (let seed = 0; seed < 40; seed++) {
      const s = mallBlock(shape(seed))
      check(s)
      const far = [0, 1, 2].map((k) => s.pos.filter((_, i) => i % 3 === k)).map((v) => [Math.min(...v), Math.max(...v)])
      expect(far[0][0]).toBeGreaterThan(-4); expect(far[0][1]).toBeLessThan(65); expect(far[1][0]).toBeGreaterThan(-5); expect(far[2][1]).toBeLessThan(48)
      expect(s.pos.length / 9).toBeLessThan(6000)
    }
  })
  it('shows nothing where a neighbour stands', () => {
    const s = mallBlock(shape(3, { blocked: () => true }))
    check(s)
    expect(s.fb.some((v, i) => i % 4 === 0 && (v === SKIN.display || v === SKIN.screen))).toBe(false)
  })
})

describe('the signs of a narrow commercial building', () => {
  it('hangs them on the street, over the heads of people', () => {
    let signs = 0
    for (let seed = 0; seed < 40; seed++) {
      const s = shopSigns({ ring: rect(9, 14), topM: 26, deckM: 25.1, seed, street: (a, b) => (a.y === 0 && b.y === 0 ? 2 : 0), blocked: () => false, fine: true })
      check(s)
      expect(s.pos.some((v, i) => i % 3 === 2 && v < 24 && (v < 2.7 || s.pos[i - 1] > 0.3))).toBe(false)
      if (s.fb.some((v) => v === SKIN.sign)) signs++
      expect(s.pos.length / 9).toBeLessThan(420)
    }
    expect(signs).toBeGreaterThan(36)
  })
  it('has none on a wall no street passes', () => {
    expect(shopSigns({ ring: rect(9, 14), topM: 26, deckM: 25, seed: 1, street: () => 0, blocked: () => false, fine: true }).pos).toHaveLength(0)
  })
})

describe('which buildings are which', () => {
  const at = (x: number, y: number, lat: number, lon: number): { lat: number; lon: number } => ({ lat: lat + y / 111_132, lon: lon + x / (111_320 * Math.cos((lat * Math.PI) / 180)) })
  const home = (id: string, x: number, y: number, w: number, d: number, heightM: number, style: object, o: [number, number]): OsmFeature => ({
    id, kind: 'building', ring: [at(x, y, ...o), at(x + w, y, ...o), at(x + w, y + d, ...o), at(x, y + d, ...o)], height: { heightM, minHeightM: 0, estimated: false }, style: { roofShape: 'flat', roofHeightM: 0, ...style } } as OsmFeature)
  const road = (o: [number, number]): OsmFeature => ({ id: 'w9', kind: 'road', widthM: 15, ring: [at(-50, -9, ...o), at(150, -9, ...o)], height: { heightM: 0, minHeightM: 0, estimated: true }, style: { roofShape: 'flat', roofHeightM: 0, roadClass: 'vehicular' } } as OsmFeature)
  it('takes a tall store for a block anywhere, a low one for a hall', () => {
    const o: [number, number] = [41.39, 2.17], tall = home('w1', 0, 0, 60, 40, 32, { mall: true, use: 'retail' }, o), low = home('w2', 80, 0, 60, 40, 12, { mall: true, use: 'retail' }, o)
    markStores([tall, low, road(o)])
    expect(tall.style.store?.kind).toBe('block'); expect(low.style.store?.kind).toBe('hall')
    const faces = tall.style.store!.faces.map((f) => f.street)
    expect(Math.max(...faces)).toBe(faces[0]); expect(faces[2]).toBe(0)
  })
  it('takes the gap between two halls of a centre for a walk, not one a car park wide', () => {
    const o: [number, number] = [41.44, 2.197], hall = (id: string, y: number): OsmFeature => home(id, 0, y, 60, 40, 12, { mall: true, use: 'retail' }, o)
    const list = [hall('w1', 0), hall('w2', 52), hall('w3', 150)]
    markStores(list)
    const seen = list.map((f) => f.style.store!.faces.map((x) => x.street))
    expect(seen[0]).toEqual([0, 0, 1, 0]); expect(seen[1]).toEqual([1, 0, 0, 0]); expect(seen[2]).toEqual([0, 0, 0, 0])
  })
  it('hangs columns of signs only where cities do', () => {
    const tokyo: [number, number] = [35.69, 139.7], europe: [number, number] = [41.39, 2.17]
    for (const [o, n] of [[tokyo, 6], [europe, 0]] as const) {
      const row = Array.from({ length: 6 }, (_, i) => home(`w${i + 1}`, i * 9, 0, 8, 14, 24, { use: 'retail' }, o))
      markStores([...row, road(o)])
      expect(row.filter((f) => f.style.store?.kind === 'slim')).toHaveLength(n)
    }
  })
  it('finds the street of a wall drawn in one piece over several mapped', () => {
    const f = streetSide([{ x: 2, y: 0, street: 1 }, { x: 8, y: 0.1, street: 2 }, { x: 5, y: 9, street: 3 }])
    expect(f({ x: 0, y: 0 }, { x: 10, y: 0 })).toBe(2); expect(f({ x: 10, y: 0 }, { x: 10, y: 9 })).toBe(0)
  })
  it('has a branch in the shader for each skin', () => {
    expect(STORE_SKIN_GLSL).toContain('mode > 7.5')
    for (let i = 1; i <= 5; i++) expect(STORE_SKIN_GLSL).toContain(`mode < ${i}.5`)
    expect(STORE_SKIN_GLSL.split('{').length).toBe(STORE_SKIN_GLSL.split('}').length)
  })
})
