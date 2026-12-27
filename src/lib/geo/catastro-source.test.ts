import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { catastroTiles } from './catastro-buildings'
import { catastroOutcome, estateTiles, fetchCatastroPlots, fetchCatastroWithOutcome, ringTiles } from './catastro-source'

const gml = readFileSync(join(__dirname, '__fixtures__', 'catastro-bu-small.gml'), 'utf8')
// A small box: a single tile, so each case makes one pair of requests.
const box: [number, number, number, number] = [2.19, 41.39, 2.191, 41.391]

function bytes(text: string): Response {
  return new Response(new TextEncoder().encode(text), { status: 200 })
}

describe('catastroOutcome (T-361)', () => {
  it('names every way a download can end', () => {
    expect(catastroOutcome({ buildings: 3, answered: 1, failure: 'timeout', missed: 0 })).toBe('ok')
    expect(catastroOutcome({ buildings: 0, answered: 2, failure: null, missed: 0 })).toBe('empty')
    expect(catastroOutcome({ buildings: 0, answered: 0, failure: 'timeout', missed: 0 })).toBe('timeout')
    expect(catastroOutcome({ buildings: 0, answered: 0, failure: 'error', missed: 0 })).toBe('error')
    expect(catastroOutcome({ buildings: 0, answered: 0, failure: null, missed: 4 })).toBe('no-cache')
  })
})

describe('fetchCatastroWithOutcome (T-361)', () => {
  it('reports ok with the buildings when the service answers', async () => {
    const r = await fetchCatastroWithOutcome(box, {
      deadline: Date.now() + 5000,
      fetchImpl: (async (url: string) => bytes(String(url).includes('BuildingPart') ? '<x/>' : gml)) as typeof fetch,
    })
    expect(r.outcome).toBe('ok')
    expect(r.buildings.length).toBeGreaterThan(0)
  })

  it('reports error, not silence, when the service fails', async () => {
    const r = await fetchCatastroWithOutcome(box, {
      deadline: Date.now() + 5000,
      fetchImpl: (async () => new Response('', { status: 503 })) as typeof fetch,
    })
    expect(r).toEqual({ buildings: [], outcome: 'error' })
  })

  it('reports timeout when the service hangs past the deadline', async () => {
    const r = await fetchCatastroWithOutcome(box, {
      deadline: Date.now() + 50,
      fetchImpl: ((_u: string, init?: RequestInit) => new Promise<Response>((_res, rej) => {
        init?.signal?.addEventListener('abort', () => rej(new Error('aborted')))
      })) as typeof fetch,
    })
    expect(r.outcome).toBe('timeout')
  })

  it('reports empty when the service answers with no buildings', async () => {
    const r = await fetchCatastroWithOutcome(box, {
      deadline: Date.now() + 5000,
      fetchImpl: (async () => bytes('<wfs:FeatureCollection/>')) as typeof fetch,
    })
    expect(r.outcome).toBe('empty')
  })

  it('reports no-cache offline with nothing cached', async () => {
    const r = await fetchCatastroWithOutcome(box, { deadline: Date.now() + 5000, cacheOnly: true })
    expect(r.outcome).toBe('no-cache')
  })
})

describe('a slow cadastre over several tiles', () => {
  const wide: [number, number, number, number] = [2.19, 41.39, 2.2, 41.3975]
  const middle = [(wide[1] + wide[3]) / 2, (wide[0] + wide[2]) / 2]
  const boxOfUrl = (u: string): number[] => new URL(u).searchParams.get('bbox')!.split(',').map(Number)

  it('asks for the ground round the site first', async () => {
    const asked: string[] = []
    await fetchCatastroWithOutcome(wide, { deadline: Date.now() + 5000, fetchImpl: (async (u: string) => { asked.push(String(u)); return bytes('<x/>') }) as typeof fetch })
    const [s, w, n, e] = boxOfUrl(asked[0])
    expect(middle[0] > s && middle[0] < n && middle[1] > w && middle[1] < e).toBe(true)
    expect(asked.length).toBe(18)
  })

  it('goes on after a tile that failed, and says what it has after each one', async () => {
    let n = 0
    const said: number[] = []
    const r = await fetchCatastroWithOutcome(wide, {
      deadline: Date.now() + 5000, onProgress: (soFar) => said.push(soFar().length),
      fetchImpl: (async (u: string) => { if (n++ < 1) return new Response('', { status: 500 }); return bytes(String(u).includes('BuildingPart') ? '<x/>' : gml) }) as typeof fetch,
    })
    expect(r.outcome).toBe('ok')
    expect(said).toHaveLength(8)
  })

  it('reads plots and open-air pools, and only looks for them where houses stand apart', async () => {
    const ring = '<gml:exterior><gml:posList>41.39 2.19 41.3902 2.19 41.3902 2.1902 41.39 2.19</gml:posList></gml:exterior>'
    const plots = await fetchCatastroPlots([box], { deadline: Date.now() + 5000, fetchImpl: (async (u: string) => bytes(String(u).includes('wfsCP')
      ? `<cp:CadastralParcel><cp:areaValue uom="m2">640</cp:areaValue>${ring}<localId>P1</localId></cp:CadastralParcel>`
      : `<bu:OtherConstruction>${ring}<bu:constructionNature>openAirPool</bu:constructionNature><base:localId>B1</base:localId></bu:OtherConstruction><bu:OtherConstruction>${ring}<bu:constructionNature>other</bu:constructionNature><base:localId>B2</base:localId></bu:OtherConstruction>`)) as typeof fetch })
    expect(plots.parcels).toMatchObject([{ id: 'P1', areaM2: 640 }])
    expect(plots.pools.map((p) => p.id)).toEqual(['B1'])
    const house = (i: number, m: number) => { const lat = 41.3903, lon = 2.1902 + i * 0.0001, d = m / 111_132, e = m / 83_500; return { id: `${i}`, floorsAboveGround: 2, ring: [{ lat, lon }, { lat: lat + d, lon }, { lat: lat + d, lon: lon + e }, { lat, lon: lon + e }] } }
    expect(estateTiles([box], [0, 1, 2, 3, 4, 5, 6].map((i) => house(i, 10)))).toHaveLength(1)
    expect(estateTiles([box], [0, 1, 2, 3, 4, 5, 6].map((i) => house(i, 60)))).toHaveLength(0)
  })

  it('goes on round them on the same grid, without asking for a tile twice', () => {
    const half = 450 / 111_132, wide450: [number, number, number, number] = [2.19 - 450 / 83_530, 41.39 - half, 2.19 + 450 / 83_530, 41.39 + half]
    const inner = catastroTiles(wide450), ring = ringTiles(wide450, 700)
    expect(inner).toHaveLength(9)
    expect(ring).toHaveLength(16)
    const at = (t: number[]) => `${Math.round((t[0] - wide450[0]) / (inner[0][2] - inner[0][0]))},${Math.round((t[1] - wide450[1]) / (inner[0][3] - inner[0][1]))}`
    expect(new Set([...inner, ...ring].map(at)).size).toBe(25)
  })
})
