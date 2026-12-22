import { describe, expect, it, vi } from 'vitest'
import {
  easeOutCubic, easeInOutCubic, revealDurationMs, revealProgress, RevealClock, staggerDelayMs,
  runRevealTween, REVEAL_MS_DESKTOP, REVEAL_MS_MOBILE,
} from './pc-reveal'
import { glide, glideToBox, glideToBoxOblique, arrivalPolar, ARRIVAL_POLAR_MIN, ARRIVAL_POLAR_MAX, GLIDE_SMOOTH_TIME } from '../camera-glide'

describe('easing', () => {
  it('clamps and hits the ends exactly', () => {
    for (const f of [easeOutCubic, easeInOutCubic]) {
      expect(f(-1)).toBe(0); expect(f(0)).toBe(0); expect(f(1)).toBe(1); expect(f(2)).toBe(1)
      expect(f(Number.NaN)).toBe(0)
    }
  })
  it('ease-out is front-loaded and monotonic', () => {
    expect(easeOutCubic(0.5)).toBeCloseTo(0.875)
    let prev = 0
    for (let t = 0; t <= 1; t += 0.05) { const v = easeOutCubic(t); expect(v).toBeGreaterThanOrEqual(prev); prev = v }
  })
  it('ease-in-out is symmetric', () => {
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5)
    expect(easeInOutCubic(0.25) + easeInOutCubic(0.75)).toBeCloseTo(1)
  })
})

describe('revealDurationMs', () => {
  it('is zero under reduced motion, shorter on phones', () => {
    expect(revealDurationMs({ mobile: false, reducedMotion: true })).toBe(0)
    expect(revealDurationMs({ mobile: true, reducedMotion: true })).toBe(0)
    expect(revealDurationMs({ mobile: false, reducedMotion: false })).toBe(REVEAL_MS_DESKTOP)
    expect(revealDurationMs({ mobile: true, reducedMotion: false })).toBe(REVEAL_MS_MOBILE)
    expect(REVEAL_MS_MOBILE).toBeLessThan(REVEAL_MS_DESKTOP)
  })
  it('revealProgress is instant at duration 0', () => {
    expect(revealProgress(100, 100, 0)).toBe(1)
    expect(revealProgress(0, 0, 500)).toBe(0)
    expect(revealProgress(0, 500, 500)).toBe(1)
  })
})

describe('RevealClock', () => {
  it('tracks items until they land, then forgets them', () => {
    const c = new RevealClock<string>(100)
    c.start('a', 0)
    expect(c.active()).toBe(true)
    expect(c.progress('a', 50)).toBeGreaterThan(0.5)
    expect(c.progress('a', 50)).toBeLessThan(1)
    expect(c.progress('a', 100)).toBe(1)
    expect(c.active()).toBe(false)
    expect(c.progress('unknown', 0)).toBe(1)
  })
  it('does nothing at duration 0', () => {
    const c = new RevealClock<string>(0)
    c.start('a', 0)
    expect(c.active()).toBe(false)
    expect(c.progress('a', 0)).toBe(1)
  })
  it('prunes stale entries on the next start', () => {
    const c = new RevealClock<string>(100)
    c.start('gone', 0)
    c.start('b', 1000)
    c.forget('b')
    expect(c.active()).toBe(false)
  })
})

describe('staggerDelayMs', () => {
  it('spreads items over the window regardless of count', () => {
    expect(staggerDelayMs(0, 10, 900)).toBe(0)
    expect(staggerDelayMs(9, 10, 900)).toBe(900)
    expect(staggerDelayMs(999, 1000, 900)).toBe(900)
    expect(staggerDelayMs(50, 10, 900)).toBe(900)
    expect(staggerDelayMs(0, 1, 900)).toBe(0)
  })
})

describe('runRevealTween', () => {
  function fakeClock() {
    let t = 0
    const queue: Array<() => void> = []
    return {
      deps: { now: () => t, raf: (cb: () => void) => { queue.push(cb); return queue.length }, cancel: vi.fn() },
      tick(ms: number) { t += ms; const q = queue.splice(0); for (const f of q) f() },
    }
  }
  it('runs 0 → 1 and ends exactly on 1', () => {
    const c = fakeClock()
    const seen: number[] = []
    runRevealTween((p) => seen.push(p), 100, c.deps)
    for (let i = 0; i < 8; i++) c.tick(16)
    expect(seen[0]).toBe(0)
    expect(seen[seen.length - 1]).toBe(1)
    for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThanOrEqual(seen[i - 1])
  })
  it('applies 1 at once for duration 0', () => {
    const apply = vi.fn()
    runRevealTween(apply, 0)
    expect(apply).toHaveBeenCalledOnce()
    expect(apply).toHaveBeenCalledWith(1)
  })
  it('stop jumps to the end state', () => {
    const c = fakeClock()
    const seen: number[] = []
    const stop = runRevealTween((p) => seen.push(p), 1000, c.deps)
    c.tick(16)
    stop()
    expect(seen[seen.length - 1]).toBe(1)
    const n = seen.length
    c.tick(16)
    expect(seen.length).toBe(n)
  })
})

describe('camera glide', () => {
  it('reduced motion moves instantly and leaves smoothing alone', () => {
    const controls = { smoothTime: 0.25, fitToBox: vi.fn(() => Promise.resolve()) }
    glideToBox(controls, {} as never, { reducedMotion: true })
    expect(controls.fitToBox).toHaveBeenCalledWith({}, false)
    expect(controls.smoothTime).toBe(0.25)
  })
  it('lengthens smoothing for the move and restores it after', async () => {
    let resolve!: () => void
    const controls = { smoothTime: 0.25 }
    const move = vi.fn(() => new Promise<void>((r) => { resolve = r }))
    glide(controls, move, { reducedMotion: false })
    expect(controls.smoothTime).toBe(GLIDE_SMOOTH_TIME)
    await Promise.resolve()
    expect(move).toHaveBeenCalledWith(true)
    resolve()
    await new Promise((r) => setTimeout(r, 0))
    expect(controls.smoothTime).toBe(0.25)
  })
  it('a glide during a glide does not ratchet the base', async () => {
    const controls = { smoothTime: 0.25 }
    glide(controls, () => Promise.resolve(), { reducedMotion: false })
    glide(controls, () => Promise.resolve(), { reducedMotion: false })
    await new Promise((r) => setTimeout(r, 0))
    expect(controls.smoothTime).toBe(0.25)
  })
})

describe('arrival framing', () => {
  it('tilts an edge-on or top-down view into the three-quarter band', () => {
    expect(arrivalPolar(Math.PI / 2)).toBe(ARRIVAL_POLAR_MAX)
    expect(arrivalPolar(0)).toBe(ARRIVAL_POLAR_MIN)
    expect(arrivalPolar(1)).toBe(1)
    expect(arrivalPolar(Number.NaN)).toBe(ARRIVAL_POLAR_MAX)
  })
  it('keeps the heading and fits the sphere in one move', async () => {
    const c = { smoothTime: 0.25, azimuthAngle: 0.7, polarAngle: Math.PI / 2, rotateTo: vi.fn(), fitToSphere: vi.fn() }
    glideToBoxOblique(c, {} as never, { reducedMotion: true })
    expect(c.rotateTo).toHaveBeenCalledWith(0.7, ARRIVAL_POLAR_MAX, false)
    expect(c.fitToSphere).toHaveBeenCalledWith({}, false)
  })
})
