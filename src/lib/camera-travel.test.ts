import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTraveller, rayToGround, travelStep, wheelNotches, type TravelHost, type Vec } from './camera-travel'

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

describe('a diagonal swipe', () => {
  it('keeps the axis it started with until the other is twice as strong', () => {
    const e = { deltaX: 18, deltaY: -14, deltaMode: 0 }
    expect(wheelNotches(e).side).toBeCloseTo(0.18)
    expect(wheelNotches(e, 'forward')).toEqual({ forward: 0.14, side: 0 })
    expect(wheelNotches({ ...e, deltaX: 30 }, 'forward').side).toBeCloseTo(0.3)
    expect(wheelNotches({ ...e, deltaY: -30 }, 'side').side).toBeCloseTo(0.18)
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
      return wall === undefined ? null : { point: { x: wall, y: 0, z: 0 }, model: true }
    },
    groundAt: () => null,
    insideModel: () => false,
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

  /** A city on a slope, the cursor looking down at 45 degrees. */
  function city(model: boolean) {
    let position: Vec = { x: 0, y: 60, z: 0 }
    let target: Vec = { x: 30, y: 30, z: 0 }
    const d = Math.SQRT1_2
    const groundAt = (x: number): number => x * 0.05
    const r = rig({
      getPose: () => ({ position, target }),
      rayDirection: () => ({ x: d, y: -d, z: 0 }),
      groundAt,
      pick: async () => {
        const point = model ? { x: 60, y: 0, z: 0 } : rayToGround(position, { x: d, y: -d, z: 0 }, 1e4, groundAt)
        return point && { point, model }
      },
      moveTo: (tgt, dist) => { target = tgt; position = { x: tgt.x - d * dist, y: tgt.y + d * dist, z: 0 } },
    })
    return { r, at: () => position, clearance: () => position.y - groundAt(position.x) }
  }

  it('comes down to the street and follows it uphill, never under the map', async () => {
    const c = city(false)
    let last = 0
    for (let i = 0; i < 120; i++) {
      await c.r.wheel()
      expect(c.clearance()).toBeGreaterThan(1.69)
      expect(c.at().x).toBeGreaterThan(last)
      last = c.at().x
    }
    expect(c.clearance()).toBeCloseTo(1.7, 1)
  })

  it('still goes down into the basement of a model', async () => {
    const c = city(true)
    for (let i = 0; i < 80; i++) await c.r.wheel()
    expect(c.clearance()).toBeLessThan(0)
  })

  /** Flat map, the cursor's ray at a given angle to the horizon. */
  function flight(height: number, degrees: number, over: Partial<TravelHost> = {}) {
    let position: Vec = { x: 0, y: height, z: 0 }
    let target: Vec = { x: 100, y: height, z: 0 }
    const a = (degrees * Math.PI) / 180
    const ray = { x: Math.cos(a), y: Math.sin(a), z: 0 }
    const r = rig({
      getPose: () => ({ position, target }),
      rayDirection: () => ray,
      groundAt: () => 0,
      openDepth: () => height,
      maxDistance: () => 30_000,
      pick: async () => {
        const point = rayToGround(position, ray, 30_000, () => 0)
        return point && { point, model: false }
      },
      moveTo: (tgt, d) => { target = tgt; position = { x: tgt.x - d, y: tgt.y, z: 0 } },
      ...over,
    })
    return { r, at: () => position, pivot: () => target.x - position.x }
  }

  it('goes down a street in strides, wherever on the horizon the cursor is', async () => {
    for (const degrees of [-0.3, -2, 3]) {
      const f = flight(1.7, degrees)
      await f.r.wheel()
      expect(f.at().x).toBeGreaterThan(4)
      expect(f.at().x).toBeLessThan(15)
    }
  })

  it('backs out of a street upwards, even with the cursor on the sky', async () => {
    for (const degrees of [30, 0, -20]) {
      const f = flight(1.7, degrees)
      for (let i = 0; i < 15; i++) await f.r.wheel({ deltaY: 100 })
      expect(f.at().y).toBeGreaterThan(30)
    }
  })

  it('does not climb after the sky', async () => {
    const f = flight(300, 40)
    for (let i = 0; i < 25; i++) await f.r.wheel()
    expect(f.at().y).toBeCloseTo(300)
    expect(f.at().x).toBeGreaterThan(500)
  })

  it('keeps the pivot no nearer than the ground while flying', async () => {
    const f = flight(460, -30)
    for (let i = 0; i < 8; i++) {
      await f.r.wheel()
      expect(f.pivot()).toBeGreaterThan(f.at().y * 0.99)
    }
  })

  it('indoors the map changes nothing', async () => {
    const f = flight(5, 20, { insideModel: () => true })
    await f.r.wheel({ deltaY: 100 })
    expect(f.at().y).toBeLessThan(5)
  })

  it('merged notches go about as far as the same notches apart', async () => {
    const apart = flight(500, -45)
    for (let i = 0; i < 3; i++) await apart.r.wheel({ deltaY: -120 })
    const merged = flight(500, -45)
    await merged.r.wheel({ deltaY: -360 })
    expect(merged.at().x / apart.at().x).toBeCloseTo(1, 1)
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

describe('rayToGround', () => {
  it('finds flat ground, and none when looking up or without a map', () => {
    const o = { x: 0, y: 100, z: 0 }
    expect(rayToGround(o, { x: 0.6, y: -0.8, z: 0 }, 1e4, () => 0)!.x).toBeCloseTo(75, 0)
    expect(rayToGround(o, { x: 1, y: 0, z: 0 }, 1e4, () => 0)).toBeNull()
    expect(rayToGround(o, { x: 0, y: -1, z: 0 }, 1e4, () => null)).toBeNull()
  })
})
