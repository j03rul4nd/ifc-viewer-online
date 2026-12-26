import { describe, expect, it } from 'vitest'
import { BALCONY_STRIDE, BOX_STRIDE, ReliefKit, reliefOf, type ReliefWall } from './house-relief'
import { markStores, streetForm } from './mall-kinds'
import type { OsmFeature } from './osm-features'
import { streetCut, streetRoof, streetTypology, streetWall } from './street-forms'

const wall = (seed: string, len: number, topM: number, more: Partial<ReliefWall> = {}): ReliefWall => {
  const bays = Math.max(1, Math.floor(len / 2.45 + 0.35)), storeys = Math.max(1, Math.round((topM - 0.9 - 3.6) / 3.35))
  return {
    a: { x: 0, y: 0 }, b: { x: len, y: 0 }, u0: 0, lengthM: len, bayM: len / bays, windowM: 1.6, groundM: 3.6, storeyM: (topM - 4.5) / storeys, topM, wallTopM: topM,
    style: 6, balconies: false, flatRoof: true, wall: [0.6, 0.58, 0.55], seed, family: 'street', front: true, ...more,
  }
}
const kitOf = (w: ReliefWall, form: 'zakkyo' | 'office', side: 'front' | 'side' | 'gap'): ReliefKit => { const kit = new ReliefKit(); streetWall(kit, w, form, side, side === 'front' ? (form === 'zakkyo' && streetCut({ ...w, len: w.lengthM })) || true : false, true); return kit }
const copies = (k: ReliefKit): number => (k.fine.length + k.bold.length) / BOX_STRIDE + k.balconies.length / BALCONY_STRIDE

describe('which ordinary building it is', () => {
  it('asks use, floor, height and trade, never where it is', () => {
    expect(streetForm('generic', 90, 24, true)).toBe('zakkyo')
    expect(streetForm('generic', 90, 24, false)).toBe('flats')
    expect(streetForm('generic', 900, 30, true)).toBe('office')
    expect(streetForm('retail', 3000, 100, false)).toBe('office')
    expect(streetForm('apartments', 300, 24, true)).toBe('flats')
    // A house, a school, a hall: their own fronts.
    for (const [use, m2, h] of [['generic', 80, 7], ['civic', 900, 20], ['house', 80, 12], ['industrial', 900, 15]] as const) expect(streetForm(use, m2, h, true)).toBeNull()
  })

  const o = [35.69, 139.7] as const, kx = 111_320 * Math.cos((o[0] * Math.PI) / 180)
  const at = (x: number, y: number, c: readonly [number, number] = o): { lat: number; lon: number } => ({ lat: c[0] + y / 111_132, lon: c[1] + x / kx })
  const home = (id: string, x: number, w: number, d: number, basis: string, heightM: number, c = o): OsmFeature => ({ id, kind: 'building', ring: [at(x, 0, c), at(x + w, 0, c), at(x + w, d, c), at(x, d, c)], height: { heightM, minHeightM: 0, estimated: true, basis }, style: { roofShape: 'flat', roofHeightM: 0, use: 'generic' } } as unknown as OsmFeature)
  const road = (c = o): OsmFeature => ({ id: 'w9', kind: 'road', widthM: 8, ring: [at(-60, -6, c), at(160, -6, c)], height: { heightM: 0, minHeightM: 0, estimated: true }, style: { roofShape: 'flat', roofHeightM: 0, roadClass: 'vehicular' } } as unknown as OsmFeature)
  const shops = Array.from({ length: 12 }, (_, i) => ({ type: 'node', id: i, ...at(i * 3, 5), tags: { shop: 'yes' } }))

  it('counts the mapped shops round it, shows its front to the street and nothing to a neighbour', () => {
    const a = home('w1', 0, 8, 14, 'height', 24), b = home('w2', 8.5, 8, 14, 'height', 24)
    markStores([a, b, road()], shops)
    expect(a.style.street?.form).toBe('zakkyo'); expect(a.style.store?.kind).toBe('slim')
    const f = a.style.street!.faces
    expect(f[0].street).toBeGreaterThan(0.55); expect(f[1].gap).toBe(true); expect(f[3].gap).toBeUndefined()
    // Measured is measured.
    expect(a.height.heightM).toBe(24)
  })
  it('lives in flats where nobody trades, and only in Japan', () => {
    const a = home('w1', 0, 12, 16, 'height', 24), seoul = [37.56, 126.98] as const, b = home('w1', 0, 12, 16, 'height', 24, seoul as never)
    markStores([a, road()]); markStores([b, road(seoul as never)])
    expect(a.style.housing?.family).toBe('mansion'); expect(a.style.housing!.face.y).toBeCloseTo(-1); expect(b.style.housing).toBeUndefined()
    const small = home('w3', 0, 8, 12, 'guess', 14)
    markStores([small, road()])
    expect(small.style.street).toBeUndefined()
  })
  it('gives flats their windows over a low neighbour, and blinds them against a tall one', () => {
    const flat = (nextM: number): boolean => { const a = home('w1', 0, 12, 16, 'height', 40), b = home('w2', 12.5, 12, 16, 'height', nextM); markStores([a, b, road()]); return a.style.street!.faces[1].gap === true }
    expect(flat(11)).toBe(false); expect(flat(36)).toBe(true)
  })
  it('leaves some of the small plots of a low quarter to its houses', () => {
    const row = Array.from({ length: 24 }, (_, i) => home(`w${i + 1}`, i * 9, 8, 14, 'guess', 11.6))
    markStores([...row, road()], shops)
    const n = row.filter((f) => f.style.street).length
    expect(n).toBeGreaterThan(4); expect(n).toBeLessThan(20)
  })
  it('does not build a quarter as high as one guess, and still calls it a guess', () => {
    const row = Array.from({ length: 12 }, (_, i) => home(`w${i + 1}`, i * 9, 8, 14, 'guess', 31))
    markStores([...row, road()], shops)
    expect(new Set(row.map((f) => f.height.heightM)).size).toBeGreaterThan(3)
    for (const f of row) { expect(f.height.basis).toBe('guess'); expect(f.height.source).toBe('rule'); expect(f.height.heightM).toBeGreaterThan(10.9); expect(f.height.heightM).toBeLessThan(38) }
  })
})

describe('what stands out of its walls', () => {
  it('keeps near the wall, over the pavement and under the budget', () => {
    let stairs = 0, lobbies = 0, most = 0
    for (let i = 0; i < 80; i++) {
      const w = wall(`w${i}`, 4 + (i % 9), 14 + (i % 7) * 3.35), cut = streetCut({ ...w, len: w.lengthM }), kit = kitOf(w, 'zakkyo', 'front')
      if (cut?.kind === 'stair') stairs++; else if (cut) lobbies++
      most = Math.max(most, copies(kit))
      let bad = 0
      // The street is at y < 0: a balcony's own depth out of it, a stair's into it.
      for (const [list, s] of [[kit.fine, BOX_STRIDE], [kit.bold, BOX_STRIDE], [kit.balconies, BALCONY_STRIDE]] as const) for (let k = 0; k < list.length; k += s) {
        const x = list[k], y = list[k + 1], top = list[k + 2] + list[k + 7]
        if (!(list.slice(k, k + s).every(Number.isFinite) && x > -0.2 && x < w.lengthM + 0.2 && y > -1.3 && y < 1.6 && top < w.wallTopM + 1.2)) bad++
      }
      expect(bad).toBe(0)
    }
    expect(stairs).toBeGreaterThan(8); expect(lobbies).toBeGreaterThan(20); expect(most).toBeLessThan(110)
  })
  it('cuts its way in inside one bay, never through a mapped shop', () => {
    for (let i = 0; i < 40; i++) {
      const w = wall(`w${i}`, 9, 24), cut = streetCut({ ...w, len: 9 })!
      expect(cut.c - cut.half).toBeGreaterThan(cut.bay[0]); expect(cut.c + cut.half).toBeLessThan(cut.bay[1]); expect(cut.z1).toBeLessThan(w.wallTopM - 1)
      const other = streetCut({ ...w, len: 9, taken: [cut.bay] })
      expect(other === null || other.bay[0] !== cut.bay[0]).toBe(true)
      expect(streetCut({ ...w, len: 9, taken: [[0, 9]] })).toBeNull()
    }
  })
  it('leaves a wall against a neighbour blank', () => {
    const k = kitOf(wall('w1', 14, 24, { bayM: 0 }), 'zakkyo', 'gap')
    expect(copies(k)).toBeLessThan(8); expect(k.balconies).toHaveLength(0)
  })
  it('gives a tower what stands before its glass for a few copies a floor', () => {
    for (const style of [0, 1, 2, 3]) {
      const w = wall('w1', 42, 120, { style, bayM: 3.23, groundM: 4.8, storeyM: 3.8 }), k = kitOf(w, 'office', 'front')
      expect(copies(k)).toBeGreaterThan(20); expect(copies(k)).toBeLessThan(110)
    }
  })
  it('puts machines on a deck only where there is room', () => {
    const k = new ReliefKit()
    streetRoof(k, 'w1', { x: 0, y: 0 }, { x: 1, y: 0 }, 1.5, 20, true); expect(k.empty).toBe(true)
    streetRoof(k, 'w1', { x: 0, y: 0 }, { x: 1, y: 0 }, 4, 20, true); expect(copies(k)).toBeGreaterThan(3); expect(copies(k)).toBeLessThan(16)
  })
  it('has walls the packed attributes can hold', () => {
    for (const form of ['zakkyo', 'office'] as const) for (const r of streetTypology({ form, faces: [] })!.rhythms!) expect(8 * r + 7).toBeLessThan(64)
    expect(streetTypology({ form: 'flats', faces: [] })).toBeNull()
  })
})

describe('a small Japanese house', () => {
  it('has its own door, frames and poles near by, and few of them from afar', () => {
    const of = (seed: string, spare: boolean): number => { const k = new ReliefKit(); reliefOf(k, wall(seed, 8, 7, { bayM: 8 / 3, windowM: 1.6, groundM: 2.9, storeyM: 2.75, style: 1, family: 'house-jp', balconies: true, spare })); return copies(k) }
    let near = 0, far = 0
    for (let i = 0; i < 30; i++) { const n = of(`h${i}`, false), f = of(`h${i}`, true); expect(f).toBeLessThanOrEqual(n); near += n / 30; far += f / 30 }
    expect(near).toBeGreaterThan(18); expect(near).toBeLessThan(60); expect(far).toBeLessThan(26)
  })
})
