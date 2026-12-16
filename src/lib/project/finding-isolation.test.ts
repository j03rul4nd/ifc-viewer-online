import { describe, expect, it, vi } from 'vitest'
import { createFindingIsolation } from './finding-isolation'

const viewer = () => ({ isolateElements: vi.fn(), frameElements: vi.fn() })

describe('finding isolation (P7)', () => {
  it('isolates both models, frames the first, and show-all restores the scene and filters', () => {
    const v = viewer()
    const changes: boolean[] = []
    const iso = createFindingIsolation(() => v, (a) => changes.push(a))
    iso.isolate([{ expressId: 5, modelId: 'A' }, { expressId: 9, modelId: 'S' }])
    expect(iso.active).toBe(true)
    expect(v.isolateElements).toHaveBeenCalledWith([{ expressId: 5, modelId: 'A' }, { expressId: 9, modelId: 'S' }], true)
    expect(v.frameElements).toHaveBeenCalledWith([5], 'A')
    const reapply = vi.fn()
    iso.clear(reapply)
    expect(v.isolateElements).toHaveBeenLastCalledWith([], false)
    expect(reapply).toHaveBeenCalledTimes(1)
    expect(iso.active).toBe(false)
    expect(changes).toEqual([true, false])
  })

  it('clear is a no-op when nothing is isolated; empty targets do not isolate', () => {
    const v = viewer()
    const iso = createFindingIsolation(() => v)
    iso.isolate([])
    const reapply = vi.fn()
    iso.clear(reapply)
    expect(v.isolateElements).not.toHaveBeenCalled()
    expect(reapply).not.toHaveBeenCalled()
  })
})
