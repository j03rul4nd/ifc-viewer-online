import { describe, expect, it, vi } from 'vitest'
import { cityGains, firstCity, PATIENCE_MS, PATIENCE_WITH_COPY_MS, type CitySources } from './city-source'

const never = new Promise<never>(() => {})
const city = (...ids: number[]) => ({ elements: ids.map((id) => ({ type: 'way', id })) })

function sources(over: Partial<CitySources>): CitySources {
  return {
    kept: null, full: () => never, api: async () => city(2), tiles: async () => city(3),
    sleep: async () => {}, ...over,
  }
}

describe('firstCity', () => {
  it('uses the full answer when it comes in time, and asks nobody else', async () => {
    const api = vi.fn(async () => city(2))
    const r = await firstCity(sources({ full: async () => city(1), api, sleep: () => never }))
    expect(r).toMatchObject({ json: city(1), branch: 'osm-overpass', fallback: false, late: null })
    expect(api).not.toHaveBeenCalled()
  })

  it('draws from the API when the full answer is slow, and still hands it over', async () => {
    let answer: (v: unknown) => void = () => {}
    const sleep = vi.fn(async () => {})
    const r = await firstCity(sources({ full: () => new Promise((ok) => { answer = ok }), sleep }))
    expect(sleep).toHaveBeenCalledWith(PATIENCE_MS)
    expect(r).toMatchObject({ json: city(2), branch: 'osm-api', fallback: false })
    answer(city(1, 2))
    await expect(r.late).resolves.toEqual(city(1, 2))
  })

  it('prefers an older copy of the place, and waits less for it', async () => {
    const sleep = vi.fn(async () => {}), api = vi.fn(async () => city(2))
    const r = await firstCity(sources({ kept: city(9), sleep, api }))
    expect(sleep).toHaveBeenCalledWith(PATIENCE_WITH_COPY_MS)
    expect(r).toMatchObject({ json: city(9), branch: 'osm-cache' })
    expect(api).not.toHaveBeenCalled()
  })

  it('asks a full server once more, later', async () => {
    const full = vi.fn().mockRejectedValueOnce(new Error('HTTP 502')).mockResolvedValueOnce(city(1, 2))
    const r = await firstCity(sources({ full }))
    expect(r.branch).toBe('osm-api')
    await expect(r.late).resolves.toEqual(city(1, 2))
    expect(full).toHaveBeenCalledTimes(2)
  })

  it('falls to the tiles, labelled, and says why when nothing answers', async () => {
    const no = (m: string) => async () => { throw new Error(m) }
    expect(await firstCity(sources({ full: no('HTTP 502'), api: no('api') }))).toMatchObject({ branch: 'omt', fallback: true })
    await expect(firstCity(sources({ full: no('HTTP 502'), api: no('api'), tiles: no('tiles') })))
      .rejects.toThrow('HTTP 502 — fallback failed too: tiles')
  })
})

describe('cityGains', () => {
  const many = Array.from({ length: 1000 }, (_, i) => i)
  it('is not worth a new drawing for a handful of objects', () => {
    expect(cityGains(city(...many), city(...many.slice(8)))).toBe(false)
  })
  it('is, when a ski area or a whole river comes with it', () => {
    expect(cityGains(city(...many), city(...many.slice(40)))).toBe(true)
  })
})
