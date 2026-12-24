import { afterEach, describe, expect, it, vi } from 'vitest'
import { frameAt } from './frame'
import { bringWfs, drawLand, isLandFile, isWfs, readLand, readWfs, type Offer } from './land'

let answer: (url: string) => Response | Promise<Response> = () => new Response('')
const asked: string[] = []
vi.mock('./own-net', () => ({ fetchTimeout: async (u: string) => { asked.push(u); return answer(u) } }))
afterEach(() => { asked.length = 0 })

const files = import.meta.glob('../layers/__fixtures__/*', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const fx = (n: string): string => files[`../layers/__fixtures__/${n}`]
const HERE = { lat: 41.39, lon: 2.167 }, frame = frameAt(HERE.lat, HERE.lon, 0, { x: 0, y: 0 }, null), BOX = { x0: -5, y0: -5, x1: 5, y1: 5 }
const doc = (...f: Array<[string, unknown, object?]>): string => JSON.stringify({ type: 'FeatureCollection', features: f.map(([type, coordinates, properties = {}]) => ({ type: 'Feature', properties, geometry: { type, coordinates } })) })
const at = (x: number, y: number): [number, number] => { const w = frame.toWorld({ x, y })!; return [w.lon, w.lat] }
const read = async (text: string, name = 'a.geojson'): Promise<Exclude<Awaited<ReturnType<typeof readLand>>, string>> => { const r = await readLand(new Blob([text]), name); if (typeof r === 'string') throw new Error(r); return r }

describe('data with a place of its own', () => {
  it('falls in its metres, with its name and its holes', async () => {
    const square = (r: number): Array<[number, number]> => [at(-r, -r), at(r, -r), at(r, r), at(-r, r), at(-r, -r)]
    const d = drawLand(await read(doc(['Polygon', [square(20), square(8)], { refcat: '0526605' }], ['LineString', [at(0, 0), at(30, 40)]], ['Point', at(3, 4), { name: 'Arqueta' }])), frame, [100, 0], BOX)
    expect([d.n, d.out, d.near]).toEqual([3, 0, 0]); expect(d.areas.match(/Z/g)).toHaveLength(2)
    const [x, y] = /^M(\S+) ([^L]+)L/.exec(d.lines)!.slice(1).map(Number); expect(x).toBeCloseTo(-100, 1); expect(y).toBeCloseTo(0, 1)
    expect(d.points[0].x).toBeCloseTo(3, 1); expect(d.points[0].y).toBeCloseTo(4, 1)
    expect(d.names.map((n) => n.text)).toEqual(['0526605', 'Arqueta']); expect(d.names[0].wide).toBeCloseTo(40, 0)
  })
  it('what is far is left out and counted, and says how far', async () => { const d = drawLand(await read(doc(['Point', at(5000, 0)], ['Point', at(9000, 0)])), frame, [0, 0], BOX); expect([d.n, d.out]).toEqual([0, 2]); expect(d.near).toBeGreaterThan(4900); expect(d.near).toBeLessThan(5100) })
  it('says why a file cannot be used', async () => {
    expect(await readLand(new Blob(['hello']), 'a.geojson')).toBe('not-land'); expect(await readLand(new Blob(['{"a":1}']), 'a.json')).toBe('not-land'); expect(await readLand(new Blob([doc()]), 'a.geojson')).toBe('empty')
    expect(await readLand(new Blob([doc(['Point', [430500, 4582300]])]), 'a.geojson')).toBe('no-system')
    expect(['a.GeoJSON', 'b.gpkg', 'c.kmz', 'd.pdf', 'e.dxf'].map(isLandFile)).toEqual([true, true, true, false, false])
  })
  it('reads the GML of the cadastre as it is served', async () => { const g = await read(fx('catastro-cp-2members.gml'), 'plots.gml'); expect(g.features).toHaveLength(2); expect(drawLand(g, frame, [0, 0], BOX).near).toBeGreaterThan(100) })
})

describe('a WFS', () => {
  const caps = async (): Promise<Offer> => { answer = () => new Response(fx('caps-catastro.xml')); const o = await readWfs('https://ovc.catastro.meh.es/INSPIRE/wfsCP.aspx'); if (typeof o === 'string') throw new Error(o); asked.length = 0; return o }
  it('is known by its address, and what is not one is said', async () => {
    expect([isWfs('https://a.es/wfs'), isWfs('https://a.es/ows?service=WFS'), isWfs('https://a.es/INSPIRE/wfsCP.aspx'), isWfs('https://a.es/wms?service=WMS')]).toEqual([true, true, true, false])
    answer = () => new Response('<html>no</html>'); expect(await readWfs('https://a.es/wfs')).toBe('not-wfs'); expect(await readWfs('http://a.es/wfs')).toBe('not-https')
    answer = () => new Response('', { status: 401 }); expect(await readWfs('https://a.es/wfs')).toBe('key')
  })
  it('is asked only for what is around, and comes back as a file that reads the same', async () => {
    const o = await caps(); answer = () => new Response(fx('catastro-cp-2members.gml'))
    const r = await bringWfs(o, 'cp:CadastralParcel', HERE, 200); if (typeof r === 'string') throw new Error(r)
    expect(asked).toHaveLength(1); const b = new URL(asked[0]).searchParams.get('bbox')!.split(',').map(Number); expect(b[2] - b[0]).toBeGreaterThan(390); expect(b[2] - b[0]).toBeLessThan(420)
    // It said 46 and gave 2: that is not all of it.
    expect([r.n, r.more, r.file.name]).toEqual([2, true, 'CadastralParcel.geojson'])
    const a = await read(await r.file.text()), direct = await read(fx('catastro-cp-2members.gml'), 'p.gml'); expect(a.features.map((f) => f.geometry)).toEqual(direct.features.map((f) => f.geometry))
  })
  it('says that there is nothing, or that the answer is not one', async () => { const o = await caps(); answer = () => new Response('{"type":"FeatureCollection","features":[]}'); expect(await bringWfs(o, 'cp:CadastralParcel', HERE, 200)).toBe('empty'); answer = () => new Response('oops'); expect(await bringWfs(o, 'cp:CadastralParcel', HERE, 200)).toBe('not-wfs') })
})
