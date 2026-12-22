import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTraveller, travelStep, wheelNotches, type TravelHost, type Vec } from './camera-travel'

describe('wheelNotches', () => {
  it('wheel up goes forward, wheel down goes back', () => {
    expect(wheelNotches({ deltaY: -100, deltaMode: 0 })).toEqual({ forward: 1, side: 0 })
    expect(wheelNotches({ deltaY: 3, deltaMode: 1 })).toEqual({ forward: -1, side: 0 })
  })
  it('Shift+wheel goes sideways, whether or not the browser swapped the axes', () => {
    expect(wheelNotches({ deltaX: 0, deltaY: 100, deltaMode: 0, shiftKey: true })).toEqual({ forward: 0, side: 1 })
    expect(wheelNotches({ deltaX: 100, deltaY: 0, deltaMode: 0, shiftKey: true })).toEqual({ forward: 0, side: 1 })
  })
  it('ignores the sideways leak of a vertical touchpad scroll', () => {
    expect(wheelNotches({ deltaX: 3, deltaY: -20, deltaMode: 0 })).toEqual({ forward: 0.2, side: 0 })
  })
})

describe('travelStep', () => {
  it('never reaches zero, however close the surface is', () => {
    expect(travelStep(1, 0, 0, 25)).toBeGreaterThan(0.2)
  })
  it('covers more ground far away and in a sustained gesture', () => {
    expect(travelStep(1, 50, 0, 25)).toBeGreaterThan(travelStep(1, 5, 0, 25))
    expect(travelStep(1, 50, 1, 25)).toBeGreaterThan(travelStep(1, 50, 0, 25))
  })
  it('is gentle with a small object', () => {
    expect(travelStep(1, 0, 0, 0.5)).toBeLessThan(0.02)
  })
})

/** Walls at x = 10, 20, 30; the camera looks along +x from the origin. */
function rig(over: Partial<TravelHost> = {}) {
  let position: Vec = { x: 0, y: 0, z: 0 }
  let target: Vec = { x: 15, y: 0, z: 0 }
  const picks: number[] = []
  let t = 0
  const host: TravelHost = {
    canTravel: () => true,
    getPose: () => ({ position, target }),
    rayDirection: () => ({ x: 1, y: 0, z: 0 }),
    pick: async (x) => {
      picks.push(x)
      const wall = [10, 20, 30].find((w) => w > position.x)
      return wall === undefined ? null : { x: wall, y: 0, z: 0 }
    },
    openDepth: () => 0,
    sceneSize: () => 40,
    sceneDistance: (p) => Math.hypot(p.x - 20, p.y, p.z),
    maxDistance: () => 500,
    moveTo: (tgt, d) => { target = tgt; position = { x: tgt.x - d, y: tgt.y, z: tgt.z } },
    ...over,
  }
  const traveller = createTraveller(host, () => t)
  const wheel = async (patch: Partial<WheelEvent> = {}, gap = 80): Promise<boolean> => {
    t += gap
    const took = traveller.wheel({ deltaX: 0, deltaY: -100, deltaMode: 0, clientX: 5, clientY: 5, ...patch } as WheelEvent, 0)
    await vi.advanceTimersByTimeAsync(0)
    return took
  }
  return { wheel, picks, traveller, at: () => position, target: () => target }
}

describe('createTraveller', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('goes through every wall for as long as the wheel turns', async () => {
    const r = rig()
    let last = 0
    for (let i = 0; i < 120; i++) {
      await r.wheel()
      expect(r.at().x - last).toBeGreaterThan(0.2)
      last = r.at().x
    }
    expect(last).toBeGreaterThan(30)
  })

  it('goes just as far with slow, separate notches', async () => {
    const r = rig()
    for (let i = 0; i < 120; i++) await r.wheel({}, 600)
    expect(r.at().x).toBeGreaterThan(30)
  })

  it('keeps the orbit target ahead, no further than the surface approached', async () => {
    const r = rig()
    await r.wheel()
    expect(r.target().x).toBeCloseTo(10)
    for (let i = 0; i < 60; i++) {
      await r.wheel()
      expect(r.target().x).toBeGreaterThan(r.at().x)
    }
  })

  it('backs out again', async () => {
    const r = rig()
    for (let i = 0; i < 10; i++) await r.wheel()
    const inside = r.at().x
    await r.wheel({ deltaY: 100 })
    expect(r.at().x).toBeLessThan(inside)
  })

  it('does not get lost in space', async () => {
    const r = rig()
    for (let i = 0; i < 400; i++) await r.wheel({ deltaY: 100 })
    expect(Math.abs(r.at().x - 20)).toBeLessThanOrEqual(500)
    const far = r.at().x
    await r.wheel({ deltaY: -100 })
    expect(r.at().x).toBeGreaterThan(far)
  })

  it('moves sideways without turning', async () => {
    const r = rig({ moveTo: (tgt, d) => { moved = { tgt, d } } })
    let moved: { tgt: Vec; d: number } | null = null
    await r.wheel({ shiftKey: true, deltaY: 100 })
    expect(moved!.d).toBeCloseTo(15)
    expect(moved!.tgt.x).toBeCloseTo(15)
    expect(moved!.tgt.z).toBeGreaterThan(0)
  })

  it('moves even when the pick never answers', async () => {
    const r = rig({ pick: () => new Promise(() => {}) })
    await r.wheel()
    expect(r.at().x).toBe(0)
    await vi.advanceTimersByTimeAsync(100)
    expect(r.at().x).toBeGreaterThan(0)
  })

  it('declines where there is no depth to travel', async () => {
    expect(await rig({ canTravel: () => false }).wheel()).toBe(false)
  })

  it('does nothing after being disposed', async () => {
    const r = rig({ pick: () => new Promise(() => {}) })
    await r.wheel()
    r.traveller.dispose()
    await vi.advanceTimersByTimeAsync(200)
    expect(r.at().x).toBe(0)
  })
})
