import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { applyEngineBudget, computeEngineBudget } from './engine-budget'

const env = (o: object) => ({ cores: 8, deviceMemoryGB: null, crossOriginIsolated: false, mobile: false, heapLimitBytes: null, ...o })

describe('engine budget', () => {
  it('gives a phone less than any desktop, whatever its screen', () => {
    const phone = computeEngineBudget(env({ mobile: true, cores: 6 }), true, true)
    const android = computeEngineBudget(env({ mobile: true, deviceMemoryGB: 8 }), true, false)
    const safariMac = computeEngineBudget(env({}), false, false)
    const pc = computeEngineBudget(env({ deviceMemoryGB: 8 }), false, false)
    const workstation = computeEngineBudget(env({ deviceMemoryGB: 32, cores: 24 }), false, false)
    const order = [phone, android, safariMac, pc, workstation]
    for (let i = 1; i < order.length; i++) {
      expect(order[i].gpuBytes).toBeGreaterThan(order[i - 1].gpuBytes)
      expect(order[i].meshCacheBytes).toBeGreaterThan(order[i - 1].meshCacheBytes)
    }
    expect(workstation.maxWorkers).toBe(8)
    expect(computeEngineBudget(env({ deviceMemoryGB: 32 }), false, false, true).gpuBytes).toBeLessThan(phone.gpuBytes)
  })
  it('never asks for fewer workers than fragments accepts', () => {
    for (const cores of [null, 1, 2, 4, 16]) {
      expect(computeEngineBudget(env({ cores }), false, false).maxWorkers).toBeGreaterThanOrEqual(2)
    }
  })
  it('puts the budget in every view and keeps the rest', () => {
    const model = { _viewManager: { newView: (fov: number) => ({ fov, graphicThreshold: 1 }) } }
    const b = computeEngineBudget(env({}), false, false)
    expect(applyEngineBudget(model, b)).toBe(true)
    expect((model._viewManager.newView as (f: number) => unknown)(60)).toEqual({ fov: 60, graphicThreshold: b.gpuBytes, meshThreshold: b.meshCacheBytes })
  })
  it('steps aside if the engine changed', () => {
    expect(applyEngineBudget({}, computeEngineBudget(env({}), false, false))).toBe(false)
    expect(applyEngineBudget(null, computeEngineBudget(env({}), false, false))).toBe(false)
  })
  it('still finds the engine internals it relies on (check after upgrading fragments)', () => {
    const src = readFileSync(resolve(process.cwd(), 'node_modules/@thatopen/fragments/dist/index.mjs'), 'utf8')
    expect(src).toContain('"_viewManager", new ViewManager()')
    expect(src).toContain('newView(frustum, fov, model)')
    expect(src).toContain('this.processTileRequest(request)')
    expect(src).toContain('TileRequestClass2["FINISH"] = 3')
    expect(src).toContain('this._onUpdate = onUpdate')
    expect(src).toContain('view.graphicThreshold =')
    expect(src).toContain('setCapacity(view.meshThreshold)')
  })
})
