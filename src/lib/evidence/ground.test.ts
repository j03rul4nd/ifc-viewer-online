import { describe, expect, it } from 'vitest'
import type { GeorefExtraction } from '../geo/geo-types'
import { frameOf, type Frame } from './frame'
import { layOf, MOST_TILES, scaleBar, tilesFor, type GroundTile, type Window } from './ground'
import type { PlanPoint } from './types'

const geo = (g: Partial<GeorefExtraction>): GeorefExtraction => ({ status: 'partial', epsgCode: null, eastings: null, northings: null, orthogonalHeight: null, rotationDeg: 0, scale: 1, lat: null, lon: null, siteIsCentre: false, ...g } as GeorefExtraction)
const OSM = { urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', maxZoom: 19, tileDimension: 256 } as const
const PLACES: Array<[string, GeorefExtraction]> = [
  ['Barcelona, UTM, turned 37°', geo({ epsgCode: 'EPSG:25831', eastings: 431000, northings: 4583000, rotationDeg: 37 })],
  ['Amsterdam, only the place of its site', geo({ lat: 52.37, lon: 4.9, rotationDeg: -112 })],
  ['Oslo, far from the middle of its zone', geo({ epsgCode: 'EPSG:25832', eastings: 598000, northings: 6643000, rotationDeg: 4 })],
  ['Sydney', geo({ lat: -33.86, lon: 151.21, rotationDeg: 200 })],
]
/** Web mercator as its definition writes it, apart from the code under test. */
const mercator = (lat: number, lon: number, z: number): { x: number; y: number } => ({ x: ((lon + 180) / 360) * 2 ** z, y: ((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z })
const on = (t: Pick<GroundTile, 'lay'>, u: number, v: number): PlanPoint => ({ x: t.lay[0] * u + t.lay[2] * v + t.lay[4], y: t.lay[1] * u + t.lay[3] * v + t.lay[5] })
const windowOf = (cx: number, cy: number, w: number, h: number): Window => ({ x0: cx - w / 2, x1: cx + w / 2, y0: cy - h / 2, y1: cy + h / 2 })

describe.each(PLACES)('%s', (_name, g) => {
  const f = frameOf(g) as Frame
  it('goes to the world and comes back', () => {
    for (const p of [{ x: 0, y: 0 }, { x: 250, y: -90 }, { x: -8000, y: 12000 }]) { const w = f.toWorld(p)!, q = f.toPlan(w.lat, w.lon)!; expect(Math.hypot(q.x - p.x, q.y - p.y)).toBeLessThan(0.01) }
  })
  it.each([[900, 600, 12], [900, 600, 1.2], [900, 600, 0.1], [390, 700, 40]])('covers a screen of %i × %i at %d pixels in a metre, and what it shows is where it says', (w, h, k) => {
    const see = windowOf(120, -45, w / k, h / k), tiles = tilesFor(f, see, k, OSM)
    expect(tiles.length).toBeGreaterThan(0); expect(tiles.length).toBeLessThanOrEqual(MOST_TILES)
    let worst = 0
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) {
      const p = { x: see.x0 + ((see.x1 - see.x0) * i) / 6, y: see.y0 + ((see.y1 - see.y0) * j) / 6 }, m = f.toWorld(p)!, c = mercator(m.lat, m.lon, tiles[0].z)
      const t = tiles.find((q) => q.x === Math.floor(c.x) && q.y === Math.floor(c.y))
      expect(t, `nothing at ${i},${j}`).toBeTruthy()
      const q = on(t!, c.x - Math.floor(c.x), c.y - Math.floor(c.y)); worst = Math.max(worst, Math.hypot(q.x - p.x, q.y - p.y) * k)
    }
    expect(worst).toBeLessThan(0.5)
  })
})

describe('what is asked for', () => {
  const f = frameOf(PLACES[0][1]) as Frame
  it('takes the ones in the middle first and never one twice', () => {
    const t = tilesFor(f, windowOf(0, 0, 300, 200), 4, OSM); expect(new Set(t.map((x) => x.key)).size).toBe(t.length)
    expect(t[0].url).toMatch(/^https:\/\/tile\.openstreetmap\.org\/\d+\/\d+\/\d+\.png$/)
    const m = f.toWorld({ x: 0, y: 0 })!, c = mercator(m.lat, m.lon, t[0].z); expect([t[0].x, t[0].y]).toEqual([Math.floor(c.x), Math.floor(c.y)])
  })
  it('closer than the source goes, it stretches what there is', () => { expect(tilesFor(f, windowOf(0, 0, 4, 3), 300, OSM).every((t) => t.z === 19)).toBe(true) })
  it('does not take a whole region away', () => { expect(tilesFor(f, windowOf(0, 0, 400_000, 300_000), 0.004, OSM).length).toBeLessThanOrEqual(MOST_TILES) })
  it('a frame that does not reach there asks for nothing', () => { expect(tilesFor({ ...f, toWorld: () => null }, windowOf(0, 0, 10, 10), 10, OSM)).toEqual([]); expect(layOf({ ...f, toPlan: () => null }, 15, 1, 1)).toBeNull() })
  it('north goes up when nothing is turned', () => { const g = frameOf(geo({ lat: 41, lon: 2 }))!, t = tilesFor(g, windowOf(0, 0, 100, 100), 5, OSM)[0]; expect(t.lay[0]).toBeGreaterThan(0); expect(t.lay[3]).toBeLessThan(0); expect(Math.abs(t.lay[1])).toBeLessThan(0.01) })
})

it('the bar of the scale is a round length that fits', () => {
  for (const k of [0.013, 0.4, 3, 27, 310]) { const s = scaleBar(k); expect(s.px).toBeLessThanOrEqual(110); expect(s.px).toBeGreaterThan(40); expect(['1', '2', '5']).toContain(s.metres.toExponential()[0]) }
})
