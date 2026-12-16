import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { catastroOutcome, fetchCatastroWithOutcome } from './catastro-source'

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
