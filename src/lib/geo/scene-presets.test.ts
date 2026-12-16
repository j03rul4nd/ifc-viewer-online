import { describe, it, expect, vi } from 'vitest'
import { SCENE_PRESETS, matchPreset, presetById } from './scene-presets'

describe('scene-presets', () => {
  it('round-trips: every preset is recognised from its own settings', () => {
    for (const p of SCENE_PRESETS) {
      expect(matchPreset({
        terrainEnabled: p.terrain,
        buildingsEnabled: p.buildings,
        contextDetail: p.detail,
        vehicles: p.vehicles,
      })).toBe(p.id)
    }
  })

  it('reads a hand-tuned combination as custom', () => {
    expect(matchPreset({
      terrainEnabled: true, buildingsEnabled: true, contextDetail: 'detailed', vehicles: false,
    })).toBeNull()
  })

  it('ignores detail and scenery while the surroundings are off', () => {
    // A leftover Showcase preference with no buildings is still the flat map.
    expect(matchPreset({
      terrainEnabled: false, buildingsEnabled: false, contextDetail: 'showcase', vehicles: true,
    })).toBe('plan')
  })

  it('orders presets from light to heavy', () => {
    const costs = SCENE_PRESETS.map((p) => p.cost)
    expect([...costs].sort()).toEqual(costs)
  })

  it('falls back to the lightest preset for an unknown id', () => {
    expect(presetById('nope' as never).id).toBe('plan')
  })
})

import {
  FIDELITY_PROFILES, migrateFidelityProfile, effectiveFidelityProfile, planFidelity,
  fidelitySourceFields, fidelityOrthoCap, fidelityWorkerPlan, defaultFidelityProfile, expectedHeapMB,
} from './scene-presets'
import { fetchCatastroBuildings } from './catastro-source'
import { fetchBcnTrees } from './bcn-trees-source'

const SITE_BCN = { lowMemory: false, inCatastro: true, inBcn: true, orthoStyle: true }

describe('fidelity profiles (T-359a)', () => {
  it('has the four profiles, each with download, memory and frame budgets', () => {
    expect(FIDELITY_PROFILES.map((p) => p.id)).toEqual(['fast', 'balanced', 'high', 'offline'])
    for (const p of FIDELITY_PROFILES) {
      expect(p.memoryMB).toBeGreaterThan(0)
      expect(p.frameMs).toBeGreaterThan(0)
      expect(p.downloadMB).toBeGreaterThanOrEqual(0)
    }
  })

  it('defaults to Balanced on desktop and Fast on low-memory phones', () => {
    expect(defaultFidelityProfile(false)).toBe('balanced')
    expect(effectiveFidelityProfile(null, true)).toEqual({ id: 'fast', forced: false })
    expect(effectiveFidelityProfile(null, false).id).toBe('balanced')
  })

  it('forces Fast on low-memory devices but keeps Offline', () => {
    expect(effectiveFidelityProfile('high', true)).toEqual({ id: 'fast', forced: true })
    expect(effectiveFidelityProfile('balanced', true)).toEqual({ id: 'fast', forced: true })
    expect(effectiveFidelityProfile('offline', true)).toEqual({ id: 'offline', forced: false })
    expect(effectiveFidelityProfile('high', false)).toEqual({ id: 'high', forced: false })
  })

  it('migrates stored values, legacy view-preset ids included', () => {
    expect(migrateFidelityProfile('high')).toBe('high')
    expect(migrateFidelityProfile('plan')).toBe('fast')
    expect(migrateFidelityProfile('relief')).toBe('fast')
    expect(migrateFidelityProfile('city')).toBe('balanced')
    expect(migrateFidelityProfile('showcase')).toBe('high')
    expect(migrateFidelityProfile('toString')).toBeNull()
    expect(migrateFidelityProfile('junk')).toBeNull()
    expect(migrateFidelityProfile(null)).toBeNull()
  })

  it('Fast: no Catastro, no BCN CSV, no provenance, ortho capped at 18', () => {
    const plan = planFidelity('fast', SITE_BCN)
    const off = Object.fromEntries(plan.layers.map((l) => [l.id, l.on ? 'on' : l.reason]))
    expect(off).toEqual({ catastro: 'profile', ortho: 'on', provenance: 'profile', bcnTrees: 'profile' })
    expect(fidelityOrthoCap(plan)).toBe(18)
    expect(fidelitySourceFields(plan)).toEqual({ offline: false, catastroHalfM: 0, allowBcnDownload: false, bcnTrees: false })
  })

  it('Balanced: Catastro and close-up ortho, BCN from cache only', () => {
    const plan = planFidelity('balanced', SITE_BCN)
    expect(plan.layers.every((l) => l.on)).toBe(true)
    expect(fidelityOrthoCap(plan)).toBe(19)
    const f = fidelitySourceFields(plan)
    expect(f.catastroHalfM).toBe(450)
    expect(f.allowBcnDownload).toBe(false)
    expect(f.bcnTrees).toBe(true)
  })

  it('High fidelity: everything, BCN download, max ortho, full Catastro radius', () => {
    const plan = planFidelity('high', SITE_BCN)
    expect(plan.layers.every((l) => l.on)).toBe(true)
    expect(fidelityOrthoCap(plan)).toBe(19)
    expect(fidelitySourceFields(plan)).toMatchObject({ allowBcnDownload: true, catastroHalfM: 700 })
    expect(plan.downloadMB).toBeGreaterThan(43)
    expect(plan.downloadMB).toBeLessThanOrEqual(plan.downloadLimitMB)
    expect(plan.memoryMB).toBeLessThanOrEqual(plan.memoryLimitMB)
  })

  it('reports a layer outside the site coverage with its reason', () => {
    const plan = planFidelity('high', { ...SITE_BCN, inBcn: false, inCatastro: false })
    expect(plan.layers.find((l) => l.id === 'bcnTrees')).toMatchObject({ on: false, reason: 'coverage' })
    expect(plan.layers.find((l) => l.id === 'catastro')).toMatchObject({ on: false, reason: 'coverage' })
    expect(fidelitySourceFields(plan).catastroHalfM).toBe(0)
  })

  it('totals stay within every profile budget at a full-coverage site', () => {
    for (const p of FIDELITY_PROFILES) {
      const plan = planFidelity(p.id, SITE_BCN)
      expect(plan.memoryMB).toBeLessThanOrEqual(plan.memoryLimitMB)
      expect(plan.downloadMB).toBeLessThanOrEqual(plan.downloadLimitMB)
    }
  })

  it('Offline: zero download, cache-only sources, no ortho requests', () => {
    const plan = planFidelity('offline', SITE_BCN)
    expect(plan.downloadMB).toBe(0)
    expect(plan.downloadLimitMB).toBe(0)
    expect(plan.layers.find((l) => l.id === 'ortho')).toMatchObject({ on: false, reason: 'offline' })
    expect(fidelityOrthoCap(plan)).toBe(0)
    expect(fidelitySourceFields(plan)).toEqual({ offline: true, catastroHalfM: 700, allowBcnDownload: false, bcnTrees: true })
  })

  it('worker plan: absent fields keep the pre-F6 behaviour; radius is clamped to the box', () => {
    expect(fidelityWorkerPlan({ halfSizeM: 700 })).toEqual({ offline: false, catastroHalfM: 700, bcnTrees: true })
    expect(fidelityWorkerPlan({ halfSizeM: 700, catastroHalfM: 2000 }).catastroHalfM).toBe(700)
    expect(fidelityWorkerPlan({ halfSizeM: 700, offline: true, catastroHalfM: 0, bcnTrees: false }))
      .toEqual({ offline: true, catastroHalfM: 0, bcnTrees: false })
  })

  it('Offline makes no network request for Catastro or BCN on a cache miss', async () => {
    const fetchImpl = vi.fn(() => Promise.reject(new Error('network used')))
    const box: [number, number, number, number] = [2.16, 41.38, 2.17, 41.39]
    const cat = await fetchCatastroBuildings(box, { deadline: Date.now() + 5_000, cacheOnly: true, fetchImpl: fetchImpl as unknown as typeof fetch })
    expect(cat).toEqual([])
    const plan = fidelitySourceFields(planFidelity('offline', SITE_BCN))
    const bcn = await fetchBcnTrees({ west: 2.16, south: 41.38, east: 2.17, north: 41.39 },
      { allowDownload: plan.allowBcnDownload, fetchImpl: fetchImpl as unknown as typeof fetch })
    expect(bcn.trees).toEqual([])
    expect(fetchImpl).not.toHaveBeenCalled()
  })
})

describe('fidelity on low-memory phones', () => {
  it('explains the layers Fast leaves out as protecting the device memory', () => {
    const plan = planFidelity('high', { ...SITE_BCN, lowMemory: true })
    expect(plan.forced).toBe(true)
    expect(plan.layers.find((l) => l.id === 'catastro')).toMatchObject({ on: false, reason: 'device' })
  })
})

describe('fidelity omitted reasons and peak (T-359c)', () => {
  it('says the close-up ortho needs Hybrid + 3D terrain, not "no data"', () => {
    const vector = planFidelity('balanced', { ...SITE_BCN, orthoStyle: false })
    expect(vector.layers.find((l) => l.id === 'ortho')).toMatchObject({ on: false, reason: 'needsHybridTerrain' })
    const flat = planFidelity('balanced', { ...SITE_BCN, terrainOn: false })
    expect(flat.layers.find((l) => l.id === 'ortho')).toMatchObject({ on: false, reason: 'needsHybridTerrain' })
  })

  it('High shows the CSV download peak and keeps it within its memory limit', () => {
    const plan = planFidelity('high', SITE_BCN)
    expect(plan.peakMemoryMB).toBeGreaterThan(plan.memoryMB)
    expect(plan.peakMemoryMB).toBeLessThanOrEqual(plan.memoryLimitMB)
    expect(planFidelity('balanced', SITE_BCN).peakMemoryMB).toBe(planFidelity('balanced', SITE_BCN).memoryMB)
  })
})

describe('page heap calibration (T-361)', () => {
  // T-360 measurements: [plan context MB, measured heap peak MB]. Vielha is
  // left out on purpose — its overload was a bug, not a cost.
  const MEASURED: Array<[string, number, number]> = [
    ['BCN fast', 60, 419], ['Sant Feliu fast', 60, 335], ['Cantavieja fast', 60, 366],
    ['Shanghai fast', 60, 408], ['Madrid fast', 60, 498],
    ['BCN high', 255, 739], ['Sant Feliu high', 90, 422], ['Cantavieja high', 90, 354],
    ['Shanghai high', 65, 510], ['Madrid high', 90, 571],
  ]

  it('lands within 30 % of every T-360 measurement', () => {
    for (const [site, ctx, heap] of MEASURED) {
      const err = Math.abs(expectedHeapMB(ctx) - heap) / heap
      expect(err, site).toBeLessThan(0.3)
    }
  })

  it('no longer reads the context share as the whole page (BCN High: 255 vs 739 measured)', () => {
    const plan = planFidelity('high', { lowMemory: false, inCatastro: true, inBcn: true, orthoStyle: true })
    expect(plan.memoryMB).toBe(255)
    expect(plan.heapMB).toBeGreaterThan(650)
    expect(plan.peakHeapMB).toBeGreaterThanOrEqual(plan.heapMB)
  })
})
