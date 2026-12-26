import { afterEach, describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { HOLD_SHADOWS_MS, ModelAndMap, RICHER_AFTER_MS, type HostHooks } from './map-with-model-host'
import type { ModelLoad } from './map-with-model'
import { armForMapEnable } from './map-crash-guard'

const MB = 1e6
const heavy: ModelLoad = { gpuBytes: 1400 * MB, triangles: 12e6, tiles: 900 }
const NOTE = () => sessionStorage.length + localStorage.length

function make(over: Partial<HostHooks> = {}) {
  const camera = new THREE.PerspectiveCamera()
  let loads: ModelLoad[] = []
  const apply = vi.fn()
  const host = new ModelAndMap({
    renderer: { xr: {} } as unknown as THREE.WebGLRenderer, camera: () => camera, tier: () => 'high', constrained: false,
    loads: () => loads, engineBytes: () => 1500 * MB, lastTileAt: () => -Infinity, converting: () => false, models: () => [], apply, ...over,
  })
  return { host, apply, camera, open: (m: ModelLoad[]) => { loads = m } }
}
afterEach(() => { vi.useRealTimers(); sessionStorage.clear(); localStorage.clear() })

describe('a model beside the map', () => {
  it('a heavy one makes the map lighter at once; closed, the map waits and then is whole again', () => {
    const { host, apply, open } = make()
    // From the real clock, as start() reads it: on a busy machine it is past ten seconds already.
    const t0 = performance.now()
    host.start()
    expect(host.share.level).toBe(0)
    open([heavy])
    host.frame(t0 + 10_000)
    expect(host.share.level).toBeGreaterThan(1)
    expect(apply).toHaveBeenLastCalledWith(host.share, true)
    open([])
    host.frame(t0 + 20_000)
    expect(host.share.level).toBeGreaterThan(1)
    host.frame(t0 + 20_000 + RICHER_AFTER_MS)
    expect(host.share.level).toBe(0)
    expect(apply).toHaveBeenCalledTimes(2)
    host.dispose()
  })

  it('a lost context takes a step and leaves the building to whoever restores it', () => {
    const { host, apply } = make()
    host.start()
    host.lost(); host.lost()
    expect(host.share).toMatchObject({ level: 2, why: 'memory' })
    for (const [, rebuild] of apply.mock.calls) expect(rebuild).toBe(false)
    host.dispose()
  })

  it('a refusal lightens the map once, however often it is told', () => {
    const { host, apply } = make()
    host.start()
    host.outOfMemory(); host.outOfMemory()
    expect(host.share.level).toBe(2)
    expect(apply).toHaveBeenCalledTimes(1)
    host.dispose()
  })

  it('shadow maps wait while a heavy model turns, never longer than their limit', () => {
    const { host, camera, open } = make()
    open([heavy]); host.start()
    host.frame(1000)
    camera.matrixWorld.makeTranslation(1, 0, 0)
    host.frame(1010)
    expect(host.shadowsWait(1010)).toBe(false)
    expect(host.shadowsWait(1100)).toBe(true)
    expect(host.shadowsWait(1010 + HOLD_SHADOWS_MS)).toBe(false)
    expect(host.shadowsWait(9000)).toBe(false)     // still
    host.dispose()
  })

  it('the crash note stays while both are open, and goes with the map', () => {
    vi.useFakeTimers()
    const { host, open } = make()
    const before = NOTE()
    open([heavy]); host.start()
    armForMapEnable().markStable()
    vi.advanceTimersByTime(120_000)
    expect(NOTE()).toBeGreaterThan(before)
    host.stop()
    expect(NOTE()).toBe(before)
    host.dispose()
  })
})
