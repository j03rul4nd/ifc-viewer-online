import { describe, expect, it } from 'vitest'
import {
  ACTIVE_MS, AMBIENT_REDRAW_MS, fewerPixelsCanHelp, FrameGate, GestureScale, HEARTBEAT_MS, LONG_HEARTBEAT_MS, LONG_IDLE_MS, LONG_MOVE_MS, QUIET_REDRAW_MS, redrawInterval, ResolutionGovernor, WINDOW_FRAMES,
} from './render-governor'

/** Draws in [from, to) at 60 ticks a second. */
function draws(gate: FrameGate, from: number, to: number, changed = false): number {
  let n = 0
  for (let t = from; t < to; t += 1000 / 60) if (gate.shouldRender(t, changed)) n++
  return n
}

/** Feed `windows` full windows of a device that takes `cost(scale)` ms a frame. */
function drive(g: ResolutionGovernor, cost: (scale: number) => number, windows: number, start = 0): number {
  let t = start
  for (let i = 0; i < windows * WINDOW_FRAMES; i++) { const dt = cost(g.scale); t += dt; g.frame(t, dt) }
  return t
}

describe('FrameGate', () => {
  it('draws a change even when the frame before it outlasted the whole wake, and says it is news once', () => {
    const g = new FrameGate(0)
    let t = 0
    while (g.shouldRender(t, false)) t += 16
    g.wake(t)
    const late = t + ACTIVE_MS + 50
    expect(g.shouldRender(late, false)).toBe(true)
    expect(g.news).toBe(true)
    expect(g.shouldRender(late + 16, false)).toBe(false)
  })
  it('a camera that comes to rest is drawn, without passing for a change', () => {
    const g = new FrameGate(0)
    g.wake(5000, ACTIVE_MS, false)
    expect(g.shouldRender(5000 + ACTIVE_MS + 50, false)).toBe(true)
    expect(g.news).toBe(false)
    g.wake(9000); g.wake(9001, ACTIVE_MS, false)
    expect(g.shouldRender(9002, false)).toBe(true)
    expect(g.news).toBe(true)
  })
  it('draws every tick while something changes', () => {
    expect(draws(new FrameGate(0), 0, 1000, true)).toBeGreaterThanOrEqual(60)
  })
  it('falls to the heartbeat when idle, then to the slow one', () => {
    const g = new FrameGate(0)
    draws(g, 0, ACTIVE_MS)
    expect(draws(g, ACTIVE_MS, ACTIVE_MS + 2000)).toBeLessThanOrEqual(2000 / HEARTBEAT_MS + 1)
    expect(draws(g, LONG_IDLE_MS + 2000, LONG_IDLE_MS + 12_000)).toBeLessThanOrEqual(10_000 / LONG_HEARTBEAT_MS + 1)
  })
  it('never waits longer than the slow heartbeat, so an unannounced change still shows', () => {
    const g = new FrameGate(0)
    let last = 0, worst = 0
    for (let t = 0; t < 30_000; t += 1000 / 60) if (g.shouldRender(t, false)) { worst = Math.max(worst, t - last); last = t }
    expect(worst).toBeLessThanOrEqual(LONG_HEARTBEAT_MS + 20)
  })
  it('draws on the very next tick after waking', () => {
    const g = new FrameGate(0)
    draws(g, 0, 20_000)
    g.wake(20_001)
    expect(g.shouldRender(20_002, false)).toBe(true)
    expect(g.shouldRender(20_018, false)).toBe(true)
  })
})

describe('a scene that says how often to draw it', () => {
  const g = (every?: number) => ({ userData: every === undefined ? {} : { redrawEveryMs: () => every } })
  it('takes the shortest wait, and draws every tick for a group it does not know', () => {
    expect(redrawInterval([g(45), g(33)], () => false)).toBe(33)
    expect(redrawInterval([g(45), g()], () => false)).toBe(0)
    expect(redrawInterval([g()], () => true)).toBe(Infinity)
  })
  it('draws every second tick for distant water, at 60 and at 120 ticks a second', () => {
    for (const hz of [60, 120]) {
      const gate = new FrameGate(0)
      let n = 0
      // A real clock jitters by a millisecond or two.
      for (let i = 0; i < hz * 10; i++) if (gate.shouldRender(10_000 + (i * 1000) / hz + (i % 3), false, AMBIENT_REDRAW_MS)) n++
      expect(n / 10).toBeGreaterThan(28)
      expect(n / 10).toBeLessThan(32)
    }
  })
  it('keeps that pace after a long idle, and a pointer passing does not raise it', () => {
    const gate = new FrameGate(0)
    let n = 0
    for (let t = 20_000; t < 30_000; t += 1000 / 60) { gate.notice(t); if (gate.shouldRender(t, false, AMBIENT_REDRAW_MS)) n++ }
    expect(n / 10).toBeLessThan(32)
    expect(gate.idleFor(30_000)).toBeLessThan(20)
  })
  it('waits less than a frame the map calls slow, so slow devices are still noticed', () => {
    expect(QUIET_REDRAW_MS).toBeLessThan(50)
  })
})

describe('ResolutionGovernor', () => {
  it('leaves a fast device alone', () => {
    const g = new ResolutionGovernor(0.5)
    drive(g, () => 16.7, 50)
    expect(g.scale).toBe(1)
  })
  it('trades pixels until a pixel-bound GPU is smooth, and keeps what it learnt', () => {
    const g = new ResolutionGovernor(0.5)
    const cost = (s: number) => Math.max(16.7, 45 * s * s)
    drive(g, cost, 12)
    expect(cost(g.scale)).toBeLessThanOrEqual(24)
    const learnt = g.scale
    g.pause()
    expect(g.scale).toBe(learnt)
  })
  it('goes back to full resolution when the CPU is the limit', () => {
    const g = new ResolutionGovernor(0.5)
    drive(g, () => 50, 2)
    expect(g.scale).toBe(1)
  })
  it('does not blur a browser capped at 30 fps', () => {
    const g = new ResolutionGovernor(0.5)
    let blurred = 0
    let t = 0
    for (let i = 0; i < 60 * 30; i++) { t += 33.3; g.frame(t, 33.3); if (g.scale < 1) blurred++ }
    // Tries now and then, ever more rarely, and always comes back.
    expect(blurred / (60 * 30)).toBeLessThan(0.05)
  })
  it('sharpens again once the scene gets lighter', () => {
    const g = new ResolutionGovernor(0.5)
    const t = drive(g, (s) => Math.max(16.7, 45 * s * s), 12)
    expect(g.scale).toBeLessThan(1)
    drive(g, () => 16.7, 400, t)
    expect(g.scale).toBe(1)
  })
  it('settles instead of flickering between two steps', () => {
    const g = new ResolutionGovernor(0.5)
    const cost = (s: number) => Math.max(16.7, 45 * s * s)
    let t = drive(g, cost, 12)
    let changes = 0, prev = g.scale
    for (let i = 0; i < 60 * 60; i++) { const dt = cost(g.scale); t += dt; g.frame(t, dt); if (g.scale !== prev) { changes++; prev = g.scale } }
    expect(changes).toBeLessThanOrEqual(12)
  })
  it('never goes under the floor and ignores stalls', () => {
    const g = new ResolutionGovernor(0.7)
    drive(g, (s) => 200 * s * s, 40)
    expect(g.scale).toBeGreaterThanOrEqual(0.7)
    const h = new ResolutionGovernor(0.5)
    for (let i = 0; i < 100; i++) h.frame(i * 900, 900)
    expect(h.scale).toBe(1)
  })
})

describe('fewerPixelsCanHelp', () => {
  it('leaves an ordinary 1x screen alone, not a dense, huge or ambient-occluded one', () => {
    expect(fewerPixelsCanHelp(1920 * 1080, 1, false)).toBe(false)
    expect(fewerPixelsCanHelp(1440 * 900 * 4, 2, false)).toBe(true)
    expect(fewerPixelsCanHelp(3840 * 2160, 1, false)).toBe(true)
    expect(fewerPixelsCanHelp(1920 * 1080, 1, true)).toBe(true)
  })
})

describe('GestureScale', () => {
  /** A gesture of `ms`, on a GPU whose frame costs `cost(scale)`. Returns the scales it used. */
  const move = (g: GestureScale, cost: (s: number) => number, from: number, ms: number) => {
    const used = [g.start(from)]
    let t = from
    while (t < from + ms) { const dt = cost(used[used.length - 1]); t += dt; used.push(g.frame(t, dt)) }
    g.pause()
    return { used: new Set(used), end: t }
  }
  const pixelBound = (s: number) => Math.max(16.7, 45 * s * s)

  it('never changes the canvas in the middle of a drag, and starts the next one lighter', () => {
    const g = new GestureScale(new ResolutionGovernor(0.5))
    const first = move(g, pixelBound, 0, 4000)
    expect([...first.used]).toEqual([1])
    const second = move(g, pixelBound, first.end + 1000, 4000)
    expect(second.used.size).toBe(1)
    expect(pixelBound([...second.used][0])).toBeLessThanOrEqual(24)
  })
  it('still finds out that fewer pixels do not help', () => {
    const g = new GestureScale(new ResolutionGovernor(0.5))
    const a = move(g, () => 50, 0, 3000)
    const b = move(g, () => 50, a.end + 1000, 3000)
    const c = move(g, () => 50, b.end + 1000, 3000)
    expect([...b.used][0]).toBeLessThan(1)
    expect([...c.used]).toEqual([1])
  })
  it('does not leave a long walk slow until it ends', () => {
    const g = new GestureScale(new ResolutionGovernor(0.5))
    const { used } = move(g, pixelBound, 0, LONG_MOVE_MS + 2000)
    expect(used.size).toBe(2)
  })
})
