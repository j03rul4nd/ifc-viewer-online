import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTouchGesture, HOLD_MS, TOUCH_SLOP_PX } from './touch-gesture'

const at = (clientX: number, clientY = 0, pointerId = 1) => ({ pointerId, clientX, clientY })

function setup(canHold = true) {
  const log: string[] = []
  const g = createTouchGesture({
    canHold: () => canHold,
    onAimStart: (p) => log.push(`start ${p.clientX}`),
    onAimMove: (p) => log.push(`move ${p.clientX}`),
    onAimEnd: () => log.push('end'),
  })
  return { g, log }
}

describe('touch gesture', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('a tap that rolls inside the slop is still a tap', () => {
    const { g } = setup()
    g.down(at(100)); vi.advanceTimersByTime(160); g.move(at(100 + TOUCH_SLOP_PX - 3))
    expect(g.up(at(100 + TOUCH_SLOP_PX - 3))).toBe('tap')
  })

  it('a slow press aims and places on release', () => {
    const { g, log } = setup()
    g.down(at(100)); vi.advanceTimersByTime(HOLD_MS + 1); g.move(at(160))
    expect(g.up(at(160))).toBe('aim')
    expect(log).toEqual(['start 100', 'move 160', 'end'])
  })

  it('without a tool armed a slow press stays a tap', () => {
    const { g, log } = setup(false)
    g.down(at(100)); vi.advanceTimersByTime(HOLD_MS * 2)
    expect(g.up(at(100))).toBe('tap')
    expect(log).toEqual([])
  })

  it('a drag is never a point, even when it comes back', () => {
    const { g, log } = setup()
    g.down(at(100)); g.move(at(150)); g.move(at(100)); vi.advanceTimersByTime(HOLD_MS * 2)
    expect(g.up(at(100))).toBeNull()
    expect(log).toEqual([])
  })

  it('two fingers never place a point, whichever lifts last', () => {
    const { g } = setup()
    g.down(at(100, 0, 1)); g.down(at(140, 0, 2))
    expect(g.up(at(140, 0, 2))).toBeNull()
    expect(g.up(at(100, 0, 1))).toBeNull()
    g.down(at(100)); expect(g.up(at(100))).toBe('tap') // and the next tap works
  })

  it('a second finger calls the aim off', () => {
    const { g, log } = setup()
    g.down(at(100, 0, 1)); vi.advanceTimersByTime(HOLD_MS + 1); g.down(at(140, 0, 2))
    expect(log).toEqual(['start 100', 'end'])
    expect(g.up(at(100, 0, 1))).toBeNull()
  })

  it('a cancelled touch places nothing and leaves no finger behind', () => {
    const { g, log } = setup()
    g.down(at(100)); vi.advanceTimersByTime(HOLD_MS + 1); g.cancel(at(100))
    expect(log).toEqual(['start 100', 'end'])
    expect(g.isDown()).toBe(false)
  })

  it('ignores the release of a press it never saw', () => {
    expect(setup().g.up(at(5))).toBeNull()
  })
})
