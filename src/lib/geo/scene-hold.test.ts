import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSceneHold } from './scene-hold'

afterEach(() => { vi.useRealTimers() })

describe('scene hold (T-359d)', () => {
  it('a wait right after a profile switch does not resolve before the rebuild lands', async () => {
    const h = createSceneHold(30_000)
    h.hold() // setFidelityProfile, synchronously
    let done = false
    void h.wait().then(() => { done = true })
    await Promise.resolve(); await Promise.resolve()
    expect(done).toBe(false)
    h.release() // the surroundings build landed
    await Promise.resolve(); await Promise.resolve()
    expect(done).toBe(true)
  })

  it('resolves immediately when nothing is owed', async () => {
    const h = createSceneHold(30_000)
    await expect(h.wait()).resolves.toBeUndefined()
    expect(h.held).toBe(false)
  })

  it('is capped: a scene that never comes releases after the cap', async () => {
    vi.useFakeTimers()
    const h = createSceneHold(1_000)
    h.hold()
    let done = false
    void h.wait().then(() => { done = true })
    await vi.advanceTimersByTimeAsync(999)
    expect(done).toBe(false)
    await vi.advanceTimersByTimeAsync(2)
    expect(done).toBe(true)
  })

  it('a second hold while one is owed is the same wait', () => {
    const h = createSceneHold(1_000)
    h.hold()
    const a = h.wait()
    h.hold()
    expect(h.wait()).toBe(a)
    h.release()
  })
})
