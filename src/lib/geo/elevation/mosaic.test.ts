import { afterEach, describe, expect, it, vi } from 'vitest'
import { mosaicChain } from './providers'
import { buildMosaic } from './mosaic'
import { blendWithFill } from './patch-merge'
import { gatedFetch, setNetOffline } from '../net-gate'
import type { Bbox4326, ElevationProvider, ElevIO, Provenance } from './types'

const box = (lat: number, lon: number, d = 0.02): Bbox4326 => [lon - d, lat - d, lon + d, lat + d]
const ids = (lat: number, lon: number, prefs = {}): string[] => mosaicChain(lat, lon, box(lat, lon), prefs).map((p) => p.meta.id)

describe('mosaicChain', () => {
  it('Barcelona: ICGC 5 m, then IGN, then Terrarium', () => {
    expect(ids(41.39, 2.17)).toEqual(['icgc-met5', 'ign-mdt', 'terrarium'])
  })
  it('Vielha and Andorra (outside the ICGC service box): the 5 m survey with its decimals, then IGN, then Terrarium', () => {
    expect(ids(42.70, 0.79)).toEqual(['mapterhorn', 'ign-mdt', 'terrarium'])
    expect(ids(42.58, 1.652)).toEqual(['mapterhorn', 'ign-mdt', 'terrarium'])
  })
  it('Delft and Eindhoven: the Dutch survey, then Terrarium; not where the tiles were measured wrong', () => {
    expect(ids(52.0115, 4.359)).toEqual(['mapterhorn-nl', 'terrarium'])
    expect(ids(51.44, 5.48)).toEqual(['mapterhorn-nl', 'terrarium'])
    expect(ids(52.28, 5.92)).toEqual(['terrarium']) // Apeldoorn: roofs and trees
    expect(ids(51.48, 4.66)).toEqual(['terrarium']) // the border: Belgian datum
  })
  it('Madrid: IGN, then Terrarium', () => {
    expect(ids(40.42, -3.70)).toEqual(['ign-mdt', 'terrarium'])
  })
  it('Paris: Terrarium only', () => {
    expect(ids(48.86, 2.35)).toEqual(['terrarium'])
  })
  it('Tokyo: GSI, then Terrarium', () => {
    expect(ids(35.68, 139.76)).toEqual(['gsi-dem10b', 'terrarium'])
  })
  it('explicit choice goes first', () => {
    expect(ids(41.39, 2.17, { explicitId: 'ign-mdt' })).toEqual(['ign-mdt', 'icgc-met5', 'terrarium'])
  })
  it('paid Copernicus only with the flag AND a proxy, before Terrarium', () => {
    expect(ids(40.42, -3.70, { paidEnabled: true, paidProxyUrl: null })).toEqual(['ign-mdt', 'terrarium'])
    expect(ids(40.42, -3.70, { paidEnabled: false, paidProxyUrl: 'https://p' })).toEqual(['ign-mdt', 'terrarium'])
    expect(ids(40.42, -3.70, { paidEnabled: true, paidProxyUrl: 'https://p' })).toEqual(['ign-mdt', 'copernicus-glo30', 'terrarium'])
  })
})

const W = 64
function fakeProvider(id: string, fill: (x: number, y: number) => number, opts: { fail?: boolean } = {}) {
  const calls = { n: 0 }
  const p: ElevationProvider = {
    meta: {
      id, label: id, resolutionM: 5, coverage: 'global', licence: 'x', attribution: `© ${id}`, verticalDatum: 'unknown',
      crs: 4326, date: 'x', surface: 'DTM', tier: 'free', kind: 'official',
    },
    covers: () => true,
    fetchGrid: () => Promise.reject(new Error('unused')),
  }
  const prov: Provenance = {
    sourceId: id, sourceLabel: id, licence: 'x', attribution: `© ${id}`, retrievedAt: 't', sourceDate: 'x', resolutionM: 5,
    crs: 4326, verticalDatum: 'unknown', surface: 'DTM', method: 'test', limitations: [], label: 'official',
  }
  const fetchLayer = async (target: Float32Array): Promise<Provenance> => {
    calls.n++
    if (opts.fail) throw new Error('CORS')
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) target[y * W + x] = fill(x, y)
    return prov
  }
  return { p, fetchLayer, calls }
}

function run(layers: ReturnType<typeof fakeProvider>[], out = new Float32Array(W * W)) {
  const byId = new Map(layers.map((l) => [l.p.meta.id, l]))
  return buildMosaic(out, layers.map((l) => l.p), {
    W, band: 8, pxM: 5,
    fetchLayer: (p, target) => byId.get(p.meta.id)!.fetchLayer(target),
  }).then((r) => ({ r, out }))
}

const plane = (x: number, y: number): number => 100 + 0.1 * x + 0.05 * y

describe('buildMosaic (layered merge)', () => {
  it('keeps the higher-rank cells bit-exact, bounds the seam step, shares sum to 1', async () => {
    const a = fakeProvider('a', (x, y) => (x < 32 ? Math.fround(plane(x, y) + Math.sin(x * y) * 0.3) : NaN))
    const b = fakeProvider('b', (x, y) => plane(x, y) + 10)
    const { r, out } = await run([a, b])
    for (let y = 0; y < W; y++) for (let x = 0; x < 32; x++) {
      expect(out[y * W + x]).toBe(Math.fround(plane(x, y) + Math.sin(x * y) * 0.3))
    }
    let maxStep = 0
    for (let y = 0; y < W; y++) maxStep = Math.max(maxStep, Math.abs(out[y * W + 32] - out[y * W + 31]))
    // Without the blend the step would be ~10 m.
    expect(maxStep).toBeLessThan(1)
    expect(out.every((v) => Number.isFinite(v))).toBe(true)
    const sum = r.shares.reduce((s, m) => s + m.share, 0)
    expect(sum).toBeCloseTo(1, 9)
    expect(r.shares.map((m) => m.sourceId)).toEqual(['a', 'b'])
    expect(r.shares[0].share).toBeCloseTo(0.5, 9)
    expect(r.provenance.mosaic).toEqual(r.shares)
  })

  it('a failed layer is skipped and recorded; the next one fills', async () => {
    const a = fakeProvider('a', () => 1, { fail: true })
    const b = fakeProvider('b', (x, y) => plane(x, y))
    const { r, out } = await run([a, b])
    expect(r.shares.map((m) => m.sourceId)).toEqual(['b'])
    expect(r.provenance.sourceId).toBe('b')
    expect(r.provenance.limitations.some((l) => /a skipped \(CORS\)/.test(l))).toBe(true)
    expect(out[5]).toBe(Math.fround(plane(5, 0)))
  })

  it('stops fetching once the patch is full', async () => {
    const a = fakeProvider('a', (x, y) => plane(x, y))
    const b = fakeProvider('b', () => 0)
    const { r } = await run([a, b])
    expect(b.calls.n).toBe(0)
    expect(r.shares).toHaveLength(1)
    expect(r.shares[0].share).toBe(1)
  })

  it('primary provenance is the largest-share source', async () => {
    const a = fakeProvider('a', (x) => (x < 8 ? 50 : NaN))
    const b = fakeProvider('b', () => 50)
    const { r } = await run([a, b])
    expect(r.provenance.sourceId).toBe('b')
    expect(r.shares[0].sourceId).toBe('a')
  })
})

describe('blendWithFill easeSource', () => {
  it('default eases source cells near the hole; easeSource:false leaves them exact', () => {
    const mk = () => { const g = new Float32Array(W * W); for (let k = 0; k < g.length; k++) g[k] = (k % W) < 32 ? 100 : NaN; return g }
    const fill = new Float32Array(W * W).fill(90).map((v, k) => v + ((k * 7) % 5))
    const eased = mk()
    blendWithFill(eased, fill, W, 16)
    const exact = mk()
    blendWithFill(exact, fill, W, 16, { easeSource: false })
    let changed = 0
    for (let y = 0; y < W; y++) for (let x = 0; x < 32; x++) {
      expect(exact[y * W + x]).toBe(100)
      if (eased[y * W + x] !== 100) changed++
    }
    expect(changed).toBeGreaterThan(0)
  })
})

describe('offline', () => {
  afterEach(() => setNetOffline(false))
  it('makes no request and builds nothing', async () => {
    setNetOffline(true)
    const spy = vi.fn(() => Promise.resolve(new Response('')))
    const io: ElevIO = {
      fetch: (u, i) => gatedFetch(u, i, spy as unknown as typeof fetch),
      decodeImage: async (u) => { await gatedFetch(u, undefined, spy as unknown as typeof fetch); throw new Error('unreachable') },
    }
    const chain = mosaicChain(41.39, 2.17, box(41.39, 2.17))
    await expect(buildMosaic(new Float32Array(W * W), chain, {
      W, band: 8, pxM: 5,
      fetchLayer: async (p, target) => {
        const g = await p.fetchGrid({ bbox4326: box(41.39, 2.17), targetCellM: 50 }, io)
        target.set(g.heights.subarray(0, target.length))
        return g.provenance
      },
    })).rejects.toThrow(/no source answered/)
    expect(spy).not.toHaveBeenCalled()
  })
})
