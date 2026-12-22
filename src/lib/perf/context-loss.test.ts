import { describe, expect, it } from 'vitest'
import { ContextLossPolicy, LOSS_WINDOW_MS } from './context-loss'

describe('context loss policy', () => {
  it('reloads once as before, then with less, then stops', () => {
    const p = new ContextLossPolicy()
    expect(p.recover(0)).toEqual({ reload: true, budget: 1, density: 1 })
    const second = p.recover(1000)
    expect(second.reload).toBe(true)
    expect(second.budget).toBeLessThan(1)
    expect(p.recover(2000).reload).toBe(false)
  })
  it('forgets losses far apart (a phone put away and picked up)', () => {
    const p = new ContextLossPolicy()
    for (let i = 0; i < 6; i++) expect(p.recover(i * (LOSS_WINDOW_MS + 1)).budget).toBe(1)
  })
})
