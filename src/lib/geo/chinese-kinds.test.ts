import { describe, expect, it } from 'vitest'
import { parseOsmFeatures } from './osm-features'
import { isChineseBuilt } from './chinese-kinds'
import { isMasonryOffice } from './chinese-fabric'
import { buildBuildingsGeometry } from './building-mesh'
import temple from './__fixtures__/city/shanghai-temple.json'
import offices from './__fixtures__/city/shanghai-bund-offices.json'

const near = (json: unknown, dLat: number, dLon: number): unknown => JSON.parse(JSON.stringify(json), (k, v) => (k === 'lat' ? v + dLat : k === 'lon' ? v + dLon : v))
const row = (id: number, y: number, extra: Record<string, string> = {}): unknown => {
  const p = (x: number, z: number) => ({ lat: 31.22 + z / 111_132, lon: 121.48 + x / 95_200 })
  return { type: 'way', id, tags: { building: 'yes', ...extra }, geometry: [p(0, y), p(34, y), p(34, y + 10), p(0, y + 10), p(0, y)] }
}

describe('a temple plot', () => {
  const all = parseOsmFeatures(temple), chinese = all.filter((f) => f.style.chinese), kinds = chinese.map((f) => f.style.chinese!.kind)
  it('has one main hall, a gate, a pagoda, a wall with a way in and a paved court', () => {
    expect(chinese.filter((f) => f.style.chinese!.main)).toHaveLength(1)
    for (const k of ['gate', 'pagoda', 'wall', 'archway'] as const) expect(kinds).toContain(k)
    expect(all.some((f) => f.id.includes('-court-'))).toBe(true)
    expect(chinese.every((f) => f.height.estimated || f.height.basis === 'height')).toBe(true)
  })
  it('does not take a market of 60 by 150 m on its land for a hall', () => {
    const box = (id: number, x: number, y: number, w: number, d: number, tags: Record<string, string>): unknown => {
      const p = (dx: number, dy: number) => ({ lat: 31.17 + (y + dy) / 111_132, lon: 121.45 + (x + dx) / 95_260 })
      return { type: 'way', id, tags, geometry: [p(0, 0), p(w, 0), p(w, d), p(0, d), p(0, 0)] }
    }
    const f = parseOsmFeatures({ elements: [box(1, 0, 0, 200, 220, { amenity: 'place_of_worship', religion: 'buddhist' }), box(2, 20, 40, 28, 20, { building: 'yes' }), box(3, 90, 30, 60, 150, { building: 'yes' })] })
    expect(f.find((x) => x.id === 'w2')!.style.chinese?.main).toBe(true)
    expect(f.find((x) => x.id === 'w3')!.style.chinese).toBeUndefined()
  })
  it('is only read that way where people build that way', () => {
    expect(isChineseBuilt(35.7, 139.7)).toBe(false); expect(isChineseBuilt(41.4, 2.17)).toBe(false); expect(isChineseBuilt(39.9, 116.4)).toBe(true); expect(isChineseBuilt(25.04, 121.5)).toBe(true); expect(isChineseBuilt(37.56, 126.98)).toBe(false)
    expect(parseOsmFeatures(near(temple, 10.2, -119.3)).some((f) => f.style.chinese)).toBe(false)
  })
  it('meshes, at a bounded price', () => {
    const f = all.filter((x) => x.kind === 'building') as Parameters<typeof buildBuildingsGeometry>[0]
    const m = buildBuildingsGeometry(f, { anchorLat: 31.225358, anchorLon: 121.440631, detail: 'detailed', lit: true, genericFacades: true, localOrigin: true })!
    expect(m.geometry.getAttribute('position').count / 3).toBeLessThan(190_000)
    const simple = buildBuildingsGeometry(f, { anchorLat: 31.225358, anchorLon: 121.440631 })!
    expect(simple.geometry.getAttribute('position').count / 3).toBeLessThan(9_000)
  })
})

describe('the stone offices', () => {
  it('are the listed and dated ones, and look at the river', () => {
    const f = parseOsmFeatures(offices).filter((x) => x.style.masonry && !x.style.masonry.turret)
    expect(f.length).toBeGreaterThan(5)
    // The row along the water faces east.
    const row = f.filter((x) => x.ring!.some((p) => p.lon > 121.48545) && x.style.masonry!.front)
    expect(row.filter((x) => x.style.masonry!.front!.x > 0.7).length).toBeGreaterThan(row.length / 2)
  })
  it('leaves houses, new blocks and undated ones alone', () => {
    expect(isMasonryOffice({ building: 'yes', 'building:levels': '7', heritage: 'yes', start_date: '1923' })).toBe(true)
    expect(isMasonryOffice({ building: 'house', 'building:levels': '5', heritage: 'yes' })).toBe(false)
    expect(isMasonryOffice({ building: 'yes', 'building:levels': '7' })).toBe(false)
    expect(isMasonryOffice({ building: 'office', 'building:levels': '30', start_date: '1930' })).toBe(false)
    expect(isMasonryOffice({ building: 'commercial', 'building:levels': '8', start_date: '1985' })).toBe(false)
  })
})

describe('the lanes', () => {
  it('takes three rows a lane apart for one quarter, of one brick', () => {
    const f = parseOsmFeatures({ elements: [row(1, 0), row(2, 13.5), row(3, 27)] })
    expect(f.map((x) => x.style.lane?.tone)).toEqual([f[0].style.lane!.tone, f[0].style.lane!.tone, f[0].style.lane!.tone])
    expect(f[0].style.roofShape).toBe('gabled')
    expect(f[0].style.lane!.front!.y).toBeLessThan(-0.9)
    expect(f[0].height.estimated).toBe(true)
  })
  it('is not blocks of flats with the sun between them, nor two houses, nor what has a height', () => {
    expect(parseOsmFeatures({ elements: [row(1, 0), row(2, 24), row(3, 48)] }).some((x) => x.style.lane)).toBe(false)
    expect(parseOsmFeatures({ elements: [row(1, 0), row(2, 13.5)] }).some((x) => x.style.lane)).toBe(false)
    expect(parseOsmFeatures({ elements: [row(1, 0, { 'building:levels': '6' }), row(2, 13.5, { 'building:levels': '6' }), row(3, 27, { 'building:levels': '6' })] }).some((x) => x.style.lane)).toBe(false)
  })
})
