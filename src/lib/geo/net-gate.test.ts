import { afterEach, describe, expect, it, vi } from 'vitest'
import { gatedFetch, isNetOffline, offlineMisses, OfflineCacheMiss, setNetOffline } from './net-gate'
import { loadRaster, PNOA } from './basemap/raster-sources'
import { loadTileJson } from './basemap/tilejson'
import { sampleElevation } from './elevation'

afterEach(() => {
  setNetOffline(false)
  vi.unstubAllGlobals()
})

describe('net-gate (T-359a Offline)', () => {
  it('passes requests through while online', async () => {
    const impl = vi.fn(() => Promise.resolve(new Response('ok')))
    await gatedFetch('https://tiles.example/1/2/3.png', undefined, impl as unknown as typeof fetch)
    expect(impl).toHaveBeenCalledTimes(1)
  })

  it('refuses every request while offline and counts the misses', async () => {
    const impl = vi.fn(() => Promise.resolve(new Response('ok')))
    setNetOffline(true)
    expect(isNetOffline()).toBe(true)
    await expect(gatedFetch('https://tiles.example/1/2/3.png', undefined, impl as unknown as typeof fetch))
      .rejects.toBeInstanceOf(OfflineCacheMiss)
    expect(impl).not.toHaveBeenCalled()
    expect(offlineMisses()).toBe(1)
  })

  it('Offline: basemap ortho, TileJSON and DEM tiles make no fetch', async () => {
    const spy = vi.fn(() => Promise.reject(new Error('network used')))
    vi.stubGlobal('fetch', spy)
    setNetOffline(true)
    // Madrid, inside PNOA coverage, at a level PNOA serves.
    const z = 17
    const n = 2 ** z
    const x = Math.floor(((-3.7 + 180) / 360) * n)
    const latR = (40.42 * Math.PI) / 180
    const y = Math.floor(((1 - Math.log(Math.tan(latR) + 1 / Math.cos(latR)) / Math.PI) / 2) * n)
    expect(await loadRaster(PNOA, z, x, y)).toEqual([])
    await expect(loadTileJson('https://tiles.example/offline-test.json')).rejects.toBeInstanceOf(OfflineCacheMiss)
    await expect(sampleElevation(40.42, -3.7)).rejects.toBeTruthy()
    expect(spy).not.toHaveBeenCalled()
    expect(offlineMisses()).toBeGreaterThanOrEqual(3)
  })
})
