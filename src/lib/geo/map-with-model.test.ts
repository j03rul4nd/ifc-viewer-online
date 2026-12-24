import { describe, expect, it } from 'vitest'
import {
  engineShare, FULL_HALF_M, isOutOfMemory, mapRoom, mapShare, mapShareOff, memoryPressure, modelBytes,
  type ModelLoad, type ShareInputs,
} from './map-with-model'
import { needsBuild } from './map-with-model-host'
import { computeEngineBudget, applyEngineBudget } from '../perf/engine-budget'
import { modelFirst, paceRest, restMs, setPace } from './map-with-model-pace'

const MB = 1e6
const model = (mb: number, triM = mb / 60): ModelLoad => ({ gpuBytes: mb * MB, triangles: triM * 1e6, tiles: Math.round(mb) })
const on = (over: Partial<ShareInputs> = {}): ShareInputs => ({
  tier: 'high', constrained: false, memoryGb: 16, models: [], engineBytes: 1500 * MB, losses: 0, pressure: 'none', ...over,
})

describe('one budget for the model and the map', () => {
  it('leaves an ordinary model and the map alone', () => {
    for (const tier of ['high', 'mid', 'low'] as const) {
      const s = mapShare(on({ tier, engineBytes: tier === 'low' ? 256 * MB : 1500 * MB, models: [model(20)] }))
      expect([tier, s.level, s.reduced, s.why]).toEqual([tier, 0, [], null])
    }
    expect(mapShare(on()).level).toBe(0)
  })

  it('gives the map less the more the model takes, and never nothing', () => {
    const levels = [100, 1500, 1900, 2300].map((mb) => mapShare(on({ engineBytes: 3000 * MB, models: [model(mb, 1)] })).level)
    expect(levels).toEqual([...levels].sort())
    expect(levels[levels.length - 1]).toBe(3)
    const least = mapShare(on({ engineBytes: 9e9, models: [model(9000, 99)] }))
    expect(least.halfM).toBeGreaterThan(200)
    expect(least.triangles).toBeGreaterThan(0)
    expect(least.why).toBe('model')
    expect(least.reduced).toEqual(['area', 'detail', 'far'])
  })

  it('counts what a file will still bring, not only the tiles that are here', () => {
    const here = { gpuBytes: 30 * MB, triangles: 2e5, tiles: 40 }
    expect(modelBytes([{ ...here, fileBytes: 900 * MB }], 1500 * MB)).toBeGreaterThan(900 * MB)
    expect(modelBytes([{ ...here, fileBytes: 9000 * MB }], 1500 * MB)).toBe(1500 * MB)
  })

  it('gets lighter at once and richer only with room to spare', () => {
    const at = (mb: number): ShareInputs => on({ engineBytes: 3000 * MB, models: [model(mb, 1)] })
    let mb = 1000
    while (mapShare(at(mb)).level === 0) mb++
    expect(mapShare(at(mb), 0).level).toBe(1)
    expect(mapShare(at(mb - 5), 1).level).toBe(1)
    expect(mapShare(at(mb - 200), 1).level).toBe(0)
  })

  it('a closed model gives its room back', () => {
    const heavy = [model(1500, 9)], share = mapShare(on({ models: heavy }))
    expect(share.level).toBeGreaterThan(0)
    expect(mapShare(on(), share.level).level).toBe(0)
  })

  it('a lost context and short memory each cost a step, and say so', () => {
    expect(mapShare(on({ losses: 1 }))).toMatchObject({ level: 1, why: 'memory' })
    expect(mapShare(on({ losses: 9 })).level).toBe(2)
    expect(mapShare(on({ pressure: 'critical' }))).toMatchObject({ level: 2, why: 'memory' })
    expect(mapRoom(on({ models: [model(99999)] , engineBytes: 1e12 }))).toBe(0)
  })

  it('only what can be seen to be less is told', () => {
    const one = mapShare(on({ losses: 1 }))
    expect(one.reduced).toEqual([])
    expect(one.halfM).toBe(FULL_HALF_M)
  })

  it('builds again only when another district comes out', () => {
    const s = (losses: number) => mapShare(on({ losses }))
    expect(needsBuild(s(0), s(1))).toBe(false)
    expect(needsBuild(s(1), s(2))).toBe(true)
  })
})

describe('several files, one ceiling', () => {
  it('does not hand each worker the whole budget', () => {
    expect(engineShare(1)).toBe(1)
    expect(engineShare(2)).toBe(0.5)
    expect(engineShare(9)).toBe(0.4)
    let open = 1
    const m = { _viewManager: { newView: () => ({}) as { graphicThreshold?: number } } }
    const b = computeEngineBudget({ cores: 16, deviceMemoryGB: 16, crossOriginIsolated: false, mobile: false, heapLimitBytes: null }, false, false)
    applyEngineBudget(m, b, () => engineShare(open))
    expect(m._viewManager.newView().graphicThreshold).toBe(b.gpuBytes)
    open = 2
    expect(m._viewManager.newView().graphicThreshold).toBe(b.gpuBytes / 2)
  })
})

describe('signs of short memory', () => {
  it('reads the heap where there is one, and believes a refusal first', () => {
    expect(memoryPressure({ heapUsed: null, heapLimit: null, refused: false })).toBe('none')
    expect(memoryPressure({ heapUsed: 50, heapLimit: 100, refused: false })).toBe('none')
    expect(memoryPressure({ heapUsed: 75, heapLimit: 100, refused: false })).toBe('tight')
    expect(memoryPressure({ heapUsed: 95, heapLimit: 100, refused: false })).toBe('critical')
    expect(memoryPressure({ heapUsed: 1, heapLimit: 100, refused: true })).toBe('critical')
  })
  it('knows an allocation error', () => {
    expect(isOutOfMemory(new RangeError('Array buffer allocation failed'))).toBe(true)
    expect(isOutOfMemory(new Error('no such layer'))).toBe(false)
  })
  it('can be switched off', () => {
    expect(mapShareOff('seen', '?a=1&mapshare=0')).toBe(true)
    expect(mapShareOff('seen', '?mapshare=no-seen,no-strip')).toBe(true)
    expect(mapShareOff('budget', '?mapshare=no-seen,no-strip')).toBe(false)
    expect(mapShareOff('pace', '')).toBe(false)
  })
})

describe('who works first', () => {
  it('the city rests for the model and for the hand, and never stops', () => {
    expect(restMs({ converting: false, tiles: false, moving: false })).toBe(0)
    expect(restMs({ converting: true, tiles: true, moving: true })).toBeLessThan(100)
    expect(restMs({ converting: true, tiles: false, moving: false })).toBeGreaterThan(0)
  })
  it('asks nobody while the map is off', () => {
    setPace(null)
    expect(paceRest()).toBeNull()
  })
  it('waits for a model that is arriving, up to its limit', async () => {
    let clock = 0, tiles = true
    setPace(() => { clock += 100; if (clock > 500) tiles = false; return { converting: false, tiles, moving: false } })
    await modelFirst(() => true, 6000, () => clock)
    expect(tiles).toBe(false)
    setPace(() => { clock += 1000; return { converting: false, tiles: true, moving: false } })
    const from = clock
    await modelFirst(() => true, 3000, () => clock)
    expect(clock - from).toBeLessThanOrEqual(4000)
    setPace(null)
  })
})
