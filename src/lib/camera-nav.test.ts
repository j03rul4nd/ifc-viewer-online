import { describe, it, expect } from 'vitest'
import { azimuthOfNorth, clearPolar, createMapDrag, eyeForGrab, eyeForPinch, fingersAt, flickVelocity, glideReach, grabAt, groundReach, headingOf, openGround, orbitDistance, tether, turnDistance, turned, twoFingerMode, wrapAngle, type MapDrag } from './camera-map'
import { rayToGround } from './camera-travel'
import { bindWalkNavigation } from './camera-walk'
import { bindNavigation, classifyWheel, PINCH_DELTA_SCALE, type NavigableControls, type NavKeyTarget } from './camera-nav'

/** camera-controls' ACTION values are opaque numbers; only identity matters. */
const ORBIT = 1
const TRUCK = 2

function makeControls(): NavigableControls<number> {
  return {
    dollyToCursor: false,
    dollySpeed: 1,
    truckSpeed: 1,
    smoothTime: 0.25,
    draggingSmoothTime: 0.125,
    restThreshold: 0.0025,
    infinityDolly: false,
    mouseButtons: { left: ORBIT, middle: 0, right: 0 },
  }
}

function makeTarget(): NavKeyTarget & {
  fire(type: string, key?: string, patch?: Record<string, unknown>): void
  count(): number
} {
  const listeners = new Map<string, Set<(e: Event) => void>>()
  return {
    addEventListener(type, listener) {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type)!.add(listener)
    },
    removeEventListener(type, listener) {
      listeners.get(type)?.delete(listener)
    },
    fire(type, key, patch = {}) {
      for (const l of listeners.get(type) ?? []) l({ type, key, ...patch } as unknown as Event)
    },
    count() {
      let n = 0
      for (const set of listeners.values()) n += set.size
      return n
    },
  }
}

function bind(controls = makeControls(), target = makeTarget()) {
  const teardown = bindNavigation(controls, target, { truckAction: TRUCK, wheelTarget: target })
  return { controls, target, teardown }
}

describe('dragging on the map', () => {
  const NONE = 0
  function withMap(taken = true) {
    const log: string[] = []
    const controls = makeControls()
    const target = makeTarget()
    const mapDrag: MapDrag = {
      free: () => false,
      press: (kind) => { log.push(kind); return taken && kind === 'pan' },
      move: () => { log.push('move') },
      release: () => undefined,
      stop: () => undefined,
      fly: async () => null,
      pinch: () => undefined,
      pinchMove: () => undefined,
      turnBy: () => undefined,
      turnTo: () => undefined,
    }
    bindNavigation(controls, target, { truckAction: TRUCK, noneAction: NONE, wheelTarget: target, mapDrag })
    return { log, controls, target }
  }

  it('takes the pan over and hands the button back', () => {
    const { log, controls, target } = withMap()
    target.fire('pointerdown', undefined, { button: 2, buttons: 2 })
    expect(controls.mouseButtons.right).toBe(NONE)
    target.fire('pointermove', undefined, { buttons: 2 })
    target.fire('pointerup', undefined, { button: 2 })
    expect(controls.mouseButtons.right).toBe(TRUCK)
    expect(log).toEqual(['pan', 'move'])
  })

  it('leaves the button alone without a map', () => {
    const { controls, target } = withMap(false)
    target.fire('pointerdown', undefined, { button: 2, buttons: 2 })
    expect(controls.mouseButtons.right).toBe(TRUCK)
  })

  it('Shift released in mid-pan gives orbit back to the left button', () => {
    const { log, controls, target } = withMap()
    target.fire('keydown', 'Shift')
    target.fire('pointerdown', undefined, { button: 0, buttons: 1 })
    expect(log).toEqual(['pan'])
    target.fire('keyup', 'Shift')
    expect(controls.mouseButtons.left).toBe(ORBIT)
    target.fire('pointerup', undefined, { button: 0 })
    expect(controls.mouseButtons.left).toBe(ORBIT)
  })

  it('a release nobody saw does not leave the button muted', () => {
    const { controls, target } = withMap()
    target.fire('pointerdown', undefined, { button: 2, buttons: 2 })
    target.fire('pointermove', undefined, { buttons: 0 })
    expect(controls.mouseButtons.right).toBe(TRUCK)
  })
})

describe('buttons over the map', () => {
  function over(free: boolean) {
    const log: string[] = []
    let orbit: (() => void) | undefined
    const controls = makeControls()
    const target = makeTarget()
    const mapDrag: MapDrag = {
      free: () => free,
      press: (kind, _x, _y, o) => { log.push(kind); orbit = o; return kind !== 'orbit' },
      move: () => undefined,
      release: () => undefined,
      stop: () => undefined,
      fly: async () => null,
      pinch: () => undefined,
      pinchMove: () => undefined,
      turnBy: () => undefined,
      turnTo: () => undefined,
    }
    bindNavigation(controls, target, { truckAction: TRUCK, noneAction: 0, rotateAction: ORBIT, wheelTarget: target, mapDrag })
    const press = (patch: Record<string, unknown>) => {
      target.fire('pointerdown', undefined, { buttons: 1, ...patch })
      target.fire('pointerup', undefined, patch)
    }
    return { log, controls, target, press, orbit: () => orbit?.() }
  }

  it('left grabs, right, middle and Ctrl + left turn, Shift + left pans', () => {
    const { log, press, target } = over(true)
    press({ button: 0 })
    press({ button: 2 })
    press({ button: 1 })
    press({ button: 0, ctrlKey: true })
    target.fire('keydown', 'Shift')
    press({ button: 0, shiftKey: true })
    expect(log).toEqual(['grab', 'turn', 'turn', 'turn', 'pan'])
  })

  it('with a tool in hand the buttons keep their jobs', () => {
    const { log, press } = over(false)
    press({ button: 0 })
    press({ button: 2 })
    expect(log).toEqual(['orbit', 'pan'])
  })

  it('a turn gives the button to the orbit, and the release gives it back', () => {
    const { controls, target, orbit } = over(true)
    target.fire('pointerdown', undefined, { button: 2, buttons: 2 })
    expect(controls.mouseButtons.right).toBe(0)
    orbit()
    expect(controls.mouseButtons.right).toBe(ORBIT)
    target.fire('pointerup', undefined, { button: 2 })
    expect(controls.mouseButtons.right).toBe(TRUCK)
  })

  it('Shift pressed in mid-grab does not leave the left button dead', () => {
    const { controls, target } = over(true)
    target.fire('pointerdown', undefined, { button: 0, buttons: 1 })
    target.fire('keydown', 'Shift')
    target.fire('pointerup', undefined, { button: 0 })
    target.fire('keyup', 'Shift')
    expect(controls.mouseButtons.left).toBe(ORBIT)
  })
})

describe('walk mode in the middle of a drag', () => {
  /** Both real modules over the same buttons. */
  function both(orbits = false) {
    const controls = makeControls()
    const target = makeTarget()
    const log: string[] = []
    const mapDrag: MapDrag = {
      free: () => true,
      press: (kind, _x, _y, o) => { log.push(kind); if (orbits) queueMicrotask(() => o?.()); return true },
      move: () => undefined, release: () => undefined, stop: () => { log.push('stop') }, fly: async () => null,
      pinch: () => undefined, pinchMove: () => undefined, turnBy: () => undefined, turnTo: () => undefined,
    }
    const nav = bindNavigation(controls, target, { truckAction: TRUCK, noneAction: 0, rotateAction: ORBIT, wheelTarget: target, mapDrag })
    const walk = bindWalkNavigation({
      getPosition: () => ({ x: 0, y: 0, z: 0 }), getTarget: () => ({ x: 0, y: 0, z: -10 }), setLookAt: () => undefined,
      mouseButtons: controls.mouseButtons,
    }, target, { noneAction: 0, requestFrame: () => 1, cancelFrame: () => undefined, settleButtons: nav.cancel })
    return { controls, target, walk, log }
  }

  it('leaves the left button to the walk, and to the map afterwards', async () => {
    for (const orbits of [false, true]) {
      const { controls, target, walk, log } = both(orbits)
      target.fire('pointerdown', undefined, { button: 0, buttons: 1 })
      await Promise.resolve()
      walk.start()
      expect(controls.mouseButtons.left).toBe(0)
      target.fire('pointermove', undefined, { buttons: 1 })
      target.fire('pointerup', undefined, { button: 0 })
      expect(controls.mouseButtons.left).toBe(0)
      walk.stop()
      expect(controls.mouseButtons.left).toBe(ORBIT)
      log.length = 0
      target.fire('pointerdown', undefined, { button: 0, buttons: 1 })
      expect(log).toContain('grab')
    }
  })

  it('a Shift held on the way in or out is not remembered either', () => {
    const { controls, target, walk } = both()
    target.fire('keydown', 'Shift')
    walk.start()
    target.fire('keyup', 'Shift')
    expect(controls.mouseButtons.left).toBe(0)
    target.fire('keydown', 'Shift')
    walk.stop()
    target.fire('keyup', 'Shift')
    expect(controls.mouseButtons.left).toBe(ORBIT)
  })
})

describe('fingers over the map', () => {
  const finger = (id: number, x = 0, y = 0, patch: Record<string, unknown> = {}) =>
    ({ button: 0, buttons: 1, pointerType: 'touch', pointerId: id, clientX: x, clientY: y, isPrimary: id === 1, ...patch })
  function hands(free = true) {
    const log: string[] = []
    let orbit: (() => void) | undefined
    const controls = { ...makeControls(), touches: { one: 11 as unknown, two: 12 as unknown, three: 13 as unknown } }
    const target = makeTarget()
    const mapDrag: MapDrag = {
      free: () => free,
      press: (kind, _x, _y, o) => { log.push(kind); orbit = o; return kind !== 'orbit' },
      move: () => { log.push('move') },
      release: (at) => { if (at !== undefined) log.push('let go') },
      stop: () => undefined,
      fly: async () => null,
      pinch: (a, b) => { log.push(`pinch ${a.x} ${b.x}`) },
      pinchMove: (a, b) => { log.push(`to ${a.x} ${b.x}`) },
      turnBy: () => undefined,
      turnTo: () => undefined,
    }
    const teardown = bindNavigation(controls, target, { truckAction: TRUCK, noneAction: 0, rotateAction: ORBIT, wheelTarget: target, mapDrag })
    return { log, controls, target, teardown, orbit: () => orbit?.() }
  }
  const OWN = { one: 11, two: 12, three: 13 }

  it('one grabs, two pinch, and the one that is left goes on holding', () => {
    const { log, controls, target } = hands()
    target.fire('pointerdown', undefined, finger(1, 10))
    expect(controls.touches).toEqual({ one: 0, two: 0, three: 0 })
    target.fire('pointermove', undefined, finger(1, 12))
    target.fire('pointerdown', undefined, finger(2, 50))
    target.fire('pointermove', undefined, finger(2, 60))
    target.fire('pointerup', undefined, finger(1, 12))
    target.fire('pointermove', undefined, finger(2, 70))
    target.fire('pointerup', undefined, finger(2, 70, 0, { timeStamp: 5 }))
    expect(log).toEqual(['grab', 'move', 'pinch 12 50', 'to 12 60', 'pan', 'move', 'let go'])
    expect(controls.touches).toEqual(OWN)
  })

  it('a finger on the model orbits it, until a second one comes', () => {
    const { controls, target, orbit } = hands()
    target.fire('pointerdown', undefined, finger(1))
    orbit()
    expect(controls.touches.one).toBe(11)
    target.fire('pointerdown', undefined, finger(2))
    expect(controls.touches.one).toBe(0)
    target.fire('pointerup', undefined, finger(2))
    target.fire('pointerup', undefined, finger(1))
    expect(controls.touches).toEqual(OWN)
  })

  it('a third finger holds everything still', () => {
    const { log, target } = hands()
    for (const id of [1, 2, 3]) target.fire('pointerdown', undefined, finger(id, id))
    target.fire('pointermove', undefined, finger(3, 40))
    expect(log).toEqual(['grab', 'pinch 1 2'])
  })

  it('with a tool in hand the fingers keep their jobs', () => {
    const { log, controls, target } = hands(false)
    target.fire('pointerdown', undefined, finger(1))
    target.fire('pointerdown', undefined, finger(2))
    expect(log).toEqual(['orbit'])
    expect(controls.touches).toEqual(OWN)
  })

  it('gives the fingers back when the gesture is cut short', () => {
    for (const cut of ['blur', 'pointercancel', 'teardown']) {
      const { controls, target, teardown } = hands()
      target.fire('pointerdown', undefined, finger(1))
      if (cut === 'teardown') teardown()
      else target.fire(cut, undefined, finger(1))
      expect(controls.touches, cut).toEqual(OWN)
    }
  })

  it('tells a tilt from a pinch', () => {
    expect(twoFingerMode({ x: 0, y: 3 }, { x: 0, y: 2 })).toBeNull()
    expect(twoFingerMode({ x: 1, y: -12 }, { x: -1, y: -10 })).toBe('tilt')
    expect(twoFingerMode({ x: 0, y: -12 }, { x: 0, y: 12 })).toBe('pinch')
    expect(twoFingerMode({ x: 12, y: 0 }, { x: 11, y: 1 })).toBe('pinch')
    // The other finger may not have reported yet.
    expect(twoFingerMode({ x: 0, y: 12 }, { x: 0, y: 0 })).toBeNull()
    expect(twoFingerMode({ x: 0, y: 30 }, { x: 0, y: 0 })).toBe('pinch')
  })

  const unit = (x: number, y: number, z: number) => { const l = Math.hypot(x, y, z); return { x: x / l, y: y / l, z: z / l } }

  it('a pinch keeps the ground between the fingers there, twice as near', () => {
    const point = { x: 100, y: 0, z: 0 }
    const eye = { x: 0, y: 100, z: 0 }
    expect(eyeForPinch('ground', point, eye, unit(1, -1, 0), 1, 1.6)).toEqual({ x: expect.closeTo(0), y: expect.closeTo(100), z: expect.closeTo(0) })
    const ray = unit(1, -0.8, 0.2)
    const near = eyeForPinch('ground', point, eye, ray, 2, 1.6)
    expect(near.y).toBeCloseTo(50)
    const s = near.y / -ray.y
    expect(near.x + ray.x * s).toBeCloseTo(100)
    expect(near.z + ray.z * s).toBeCloseTo(0)
  })

  it('a pinch in the street goes on along it, and through a wall', () => {
    const eye = { x: 0, y: 1.6, z: 0 }
    const street = eyeForPinch('ground', { x: 10, y: 0, z: 0 }, eye, unit(1, -0.16, 0), 2, 1.6)
    expect(street.y).toBeCloseTo(1.6)
    expect(street.x).toBeCloseTo(5)
    expect(eyeForPinch('facade', { x: 1, y: 1.6, z: 0 }, eye, unit(1, 0, 0), 2, 1.6).x).toBeCloseTo(2.5)
  })

  it('turns the view the way the fingers turn', () => {
    const v = turned({ x: Math.sin(0.3), y: 0, z: Math.cos(0.3) }, 0.5)
    expect(Math.atan2(v.x, v.z)).toBeCloseTo(0.8)
    expect(wrapAngle(3 + 3)).toBeCloseTo(6 - 2 * Math.PI)
    expect(fingersAt({ x: 0, y: 0 }, { x: 0, y: 10 })).toEqual({ x: 0, y: 5, spread: 10, angle: Math.PI / 2 })
  })
})

describe('a press on the map that is not a drag for us', () => {
  const touch = (id: number) => ({ button: 0, buttons: 1, pointerType: 'touch', pointerId: id })
  function pressed() {
    const log: string[] = []
    const controls = makeControls()
    const target = makeTarget()
    const mapDrag: MapDrag = {
      free: () => false,
      press: (kind) => { log.push(kind); return kind === 'pan' },
      move: () => { log.push('move') },
      release: () => undefined,
      stop: () => undefined,
      fly: async () => null,
      pinch: () => undefined,
      pinchMove: () => undefined,
      turnBy: () => undefined,
      turnTo: () => undefined,
    }
    bindNavigation(controls, target, { truckAction: TRUCK, noneAction: 0, wheelTarget: target, mapDrag })
    return { log, controls, target }
  }

  it('a second finger lets go of the pivot until every finger is up', () => {
    const { log, target } = pressed()
    target.fire('pointerdown', undefined, touch(1))
    target.fire('pointerdown', undefined, touch(2))
    target.fire('pointermove', undefined, touch(1))
    expect(log).toEqual(['orbit'])
    target.fire('pointerup', undefined, touch(2))
    target.fire('pointerdown', undefined, touch(3))
    expect(log).toEqual(['orbit'])
    target.fire('pointerup', undefined, touch(1))
    target.fire('pointerup', undefined, touch(3))
    target.fire('pointerdown', undefined, touch(4))
    expect(log).toEqual(['orbit', 'orbit'])
  })

  it('a finger moving over a panel is not the one that pressed', () => {
    const { log, target } = pressed()
    target.fire('pointerdown', undefined, touch(1))
    target.fire('pointermove', undefined, touch(2))
    expect(log).toEqual(['orbit'])
    target.fire('pointermove', undefined, touch(1))
    expect(log).toEqual(['orbit', 'move'])
  })

  it('a gizmo that takes the pointer stops the pan', () => {
    const { log, controls, target } = pressed()
    target.fire('pointerdown', undefined, { button: 2, buttons: 2 })
    controls.enabled = false
    target.fire('pointermove', undefined, { buttons: 2 })
    expect(log).toEqual(['pan'])
    expect(controls.mouseButtons.right).toBe(TRUCK)
  })
})

describe('a pan that something else interrupts', () => {
  /** A camera 100 m up, looking down at 45 degrees; the cursor turns the ray. */
  function flying(distance = 140, model = false, calm = false) {
    let next: ((now: number) => void) | null = null
    let frames = 0
    let clock = 0
    const d = Math.SQRT1_2
    const cam = { x: 0, y: 100, z: 0 }
    const view = { x: d, y: -d, z: 0 }
    let left = 0
    let slow: Promise<void> | null = null
    const turns: number[][] = []
    const ray = (x: number, y: number) => {
      const r = { x: d + y * 1e-3 * d, y: -d + y * 1e-3 * d, z: x * 1e-3 }
      const l = Math.hypot(r.x, r.y, r.z)
      return { x: r.x / l, y: r.y / l, z: r.z / l }
    }
    let poses = 0
    const tool = { free: true }
    let aim: { x: number; y: number; z: number } | null = null
    const at = () => ({ ...cam })
    const drag = createMapDrag({
      active: () => true,
      free: () => tool.free,
      middle: () => ({ x: 0, y: 0 }),
      leash: () => null,
      getPose: () => ({ position: at(), target: { x: cam.x + view.x * distance, y: cam.y + view.y * distance, z: cam.z } }),
      heldAt: at,
      gliding: () => left,
      rayDirection: ray,
      pick: async (x, y) => { await slow; return { point: rayToGround(cam, ray(x, y), 1e4, () => 0)!, model } },
      ground: (x, y) => ({ point: rayToGround(cam, ray(x, y), 1e4, () => 0)!, model: false }),
      overModel: () => model,
      groundAt: () => 0,
      model: () => null,
      keepsPivot: () => false,
      setPose: (p, t) => { Object.assign(cam, p); aim = t; poses++ },
      orbitBy: (x, y) => { turns.push([x, y]) },
      moving: () => undefined,
      reducedMotion: () => calm,
      polarLimits: () => ({ min: 0.01, max: Math.PI / 2 }),
      requestFrame: (cb) => { next = cb; return ++frames },
      cancelFrame: () => { next = null },
    })
    /** Run the frames asked for, 16 ms apart; how many there were. */
    const run = (max = 1000) => {
      let n = 0
      for (; next && n < max; n++) { const cb = next; next = null; cb((clock += 16)) }
      return n
    }
    return { cam, drag, run, tool, turns, view, late: () => { slow = new Promise(() => undefined) }, glide: (m: number) => { left = m }, poses: () => poses, target: () => aim }
  }

  it('goes on from where a wheel notch left the camera', async () => {
    const { cam, drag, glide } = flying()
    drag.press('pan', 0, 0)
    await Promise.resolve(); await Promise.resolve()
    drag.move(20, 0)
    expect(cam.z).toBeLessThan(0)
    // The notch: 60 m of glide, with the hand still moving.
    glide(40); cam.x += 20; cam.y -= 20
    const mid = { ...cam }
    drag.move(24, 0)
    expect(cam).toEqual(mid)
    glide(0); cam.x += 22; cam.y -= 22
    const there = { ...cam }
    drag.move(25, 0)
    expect(cam.y).toBeCloseTo(there.y)
    expect(Math.hypot(cam.x - there.x, cam.z - there.z)).toBeLessThan(1)
    drag.move(45, 0)
    expect(cam.z).toBeLessThan(there.z - 1)
  })

  describe('let go while moving', () => {
    /** Drag 100 px in 100 ms and let go `wait` ms after the last move. */
    async function flick(map: ReturnType<typeof flying>, wait = 5) {
      map.drag.press('grab', 0, 0)
      await Promise.resolve(); await Promise.resolve()
      for (let i = 1; i <= 10; i++) map.drag.move(i * 10, 0, i * 10)
      map.drag.release(100 + wait)
    }

    it('coasts to a stop in under a second, slowing down all the way', async () => {
      const map = flying()
      await flick(map)
      const steps: number[] = []
      let z = map.cam.z
      while (map.run(1)) { steps.push(z - map.cam.z); z = map.cam.z }
      expect(steps.length * 16).toBeGreaterThan(500)
      expect(steps.length * 16).toBeLessThan(1000)
      expect(steps.every((s, i) => s >= -1e-9 && (i < 2 || s <= steps[i - 1] + 1e-9))).toBe(true)
      expect(map.cam.y).toBe(100)
    })

    it('starts at the speed of the hand', () => {
      const eye = (x: number) => ({ x, y: 0, z: 0 })
      const samples = [0, 20, 40].map((t) => ({ t, x: t, y: 0, eye: eye(t / 10) }))
      expect(flickVelocity(samples, 45, 1e4)!.x).toBeCloseTo(100)
      expect(flickVelocity(samples, 45, 30)!.x).toBeCloseTo(30)
      // A device at seven frames a second pushes as well.
      expect(flickVelocity([0, 140].map((t) => ({ t, x: t, y: 0, eye: eye(t / 10) })), 150, 1e4)!.x).toBeCloseTo(100)
      expect(glideReach(1)).toBeCloseTo(0.001, 5)
      expect(glideReach(5000)).toBe(glideReach(800))
    })

    it('stays put after a still release, a slow one, or with reduced motion', async () => {
      const still = flying()
      await flick(still, 200)
      expect(still.run()).toBe(0)
      const calm = flying(140, false, true)
      await flick(calm)
      expect(calm.run()).toBe(0)
      const measuring = flying()
      measuring.tool.free = false
      await flick(measuring)
      expect(measuring.run()).toBe(0)
      const slow = [0, 50, 100].map((t) => ({ t, x: t / 20, y: 0, eye: { x: t, y: 0, z: 0 } }))
      expect(flickVelocity(slow, 100, 1e4)).toBeNull()
    })

    it('stops at once, and gives way to whoever else moves the camera', async () => {
      const map = flying()
      await flick(map)
      map.run(5)
      map.drag.stop()
      const there = { ...map.cam }
      expect(map.run()).toBe(0)
      expect(map.cam).toEqual(there)
      await flick(map)
      map.run(5)
      map.cam.x += 50
      const x = map.cam.x
      expect(map.run()).toBe(1)
      expect(map.cam.x).toBe(x)
    })
  })

  describe('a double-click', () => {
    it('flies half of the way, keeping the place under the cursor', async () => {
      const map = flying()
      const ray = { x: Math.SQRT1_2, y: -Math.SQRT1_2 }
      await map.drag.fly(0, 0)
      expect(map.run() * 16).toBeLessThan(1000)
      expect(map.cam.y).toBeCloseTo(50)
      expect(map.cam.x + ray.x * (50 / -ray.y)).toBeCloseTo(100)
      expect(map.target()!.y).toBeCloseTo(0)
    })
    it('leaves a model to its own double-click', async () => {
      const map = flying(140, true)
      expect((await map.drag.fly(0, 0))?.model).toBe(true)
      expect(map.run()).toBe(0)
    })
    it('is over as soon as the hand does anything, even before it began', async () => {
      const map = flying()
      const going = map.drag.fly(0, 0)
      map.drag.stop()
      await going
      expect(map.run()).toBe(0)
      await map.drag.fly(0, 0)
      map.run(10)
      map.drag.stop()
      const there = { ...map.cam }
      map.run()
      expect(map.cam).toEqual(there)
      expect(there.y).toBeGreaterThan(50)
    })
  })

  describe('two fingers', () => {
    it('spread, they halve the height and keep the heading; a twist turns', async () => {
      const map = flying()
      map.drag.pinch({ x: -100, y: 0 }, { x: 100, y: 0 })
      await Promise.resolve(); await Promise.resolve()
      map.drag.pinchMove({ x: -100, y: 0 }, { x: 125, y: 0 })
      const start = map.cam.y
      map.drag.pinchMove({ x: -200, y: 0 }, { x: 250, y: 0 })
      expect(map.cam.y).toBeCloseTo(start / 2)
      const t = map.target()!
      expect(Math.atan2(t.x - map.cam.x, t.z - map.cam.z)).toBeCloseTo(Math.PI / 2)
    })
    it('move the camera from real pointer events, the start kept apart from the moves', async () => {
      const map = flying()
      const target = makeTarget()
      const controls = { ...makeControls(), touches: { one: 11 as unknown, two: 12 as unknown, three: 13 as unknown } }
      bindNavigation(controls, target, { truckAction: TRUCK, noneAction: 0, wheelTarget: target, mapDrag: map.drag })
      const finger = (id: number, x: number) => ({ button: 0, buttons: 1, pointerType: 'touch', pointerId: id, clientX: x, clientY: 0 })
      target.fire('pointerdown', undefined, finger(1, -100))
      target.fire('pointerdown', undefined, finger(2, 100))
      await Promise.resolve(); await Promise.resolve()
      for (let x = 100; x <= 300; x += 10) { target.fire('pointermove', undefined, finger(1, -x)); target.fire('pointermove', undefined, finger(2, x)) }
      expect(map.cam.y).toBeLessThan(50)
    })
    it('up together, they tilt to the horizon and no further', async () => {
      const map = flying()
      map.drag.pinch({ x: -100, y: 0 }, { x: 100, y: 0 })
      await Promise.resolve(); await Promise.resolve()
      map.drag.pinchMove({ x: -100, y: -10 }, { x: 100, y: -10 })
      map.drag.pinchMove({ x: -100, y: -900 }, { x: 100, y: -900 })
      expect(map.cam.y).toBeGreaterThanOrEqual(1.59)
      expect(map.cam.y).toBeLessThan(5)
    })
  })

  it('Shift + arrows turn around the middle of the view and stop at the limits', () => {
    const { cam, drag, target } = flying()
    drag.turnBy(0, 0, true)
    const pivot = { ...target()! }
    const r = Math.hypot(cam.x - pivot.x, cam.y - pivot.y, cam.z - pivot.z)
    for (let i = 0; i < 40; i++) drag.turnBy(0.05, 0.05, false)
    expect(Math.hypot(cam.x - pivot.x, cam.y - pivot.y, cam.z - pivot.z)).toBeCloseTo(r)
    expect(cam.y).toBeGreaterThanOrEqual(1.59)
    for (let i = 0; i < 80; i++) drag.turnBy(0, -0.05, false)
    expect(Math.hypot(cam.x - pivot.x, cam.z - pivot.z)).toBeLessThan(r * 0.02)
  })

  it('the compass turns to north the short way and looks from above', () => {
    // North is -z here; the view looks east.
    const north = { x: 0, z: -1 }
    expect(headingOf(azimuthOfNorth(north), north)).toBeCloseTo(0)
    expect(headingOf(-Math.PI / 2, north)).toBeCloseTo(Math.PI / 2)
    // The map turned: north is where +x was.
    expect(headingOf(-Math.PI / 2, { x: 1, z: 0 })).toBeCloseTo(0)
    const { cam, drag, run, target } = flying()
    drag.turnBy(0, 0, true)
    const pivot = { ...target()! }
    drag.turnTo(azimuthOfNorth(north), null)
    expect(run() * 16).toBeLessThan(800)
    expect(cam.x).toBeCloseTo(pivot.x)
    expect(cam.z).toBeGreaterThan(pivot.z)
    expect(cam.y).toBeCloseTo(100)
  })

  it('adds up with the movement keys', async () => {
    const { cam, drag } = flying()
    drag.press('pan', 0, 0)
    await Promise.resolve(); await Promise.resolve()
    for (let i = 1; i <= 20; i++) { drag.move(i * 5, 0); cam.x += 3 }
    expect(cam.x).toBeGreaterThan(55)
    expect(cam.z).toBeLessThan(-10)
  })

  it('a grab holds the map, and gives the drag back when it starts on a model', async () => {
    const map = flying()
    let orbits = 0
    map.drag.press('grab', 0, 0, () => { orbits++ })
    map.drag.move(20, 0)
    await Promise.resolve(); await Promise.resolve()
    expect(map.cam.z).toBeLessThan(0)
    expect(orbits).toBe(0)
    const model = flying(140, true)
    expect(model.drag.press('grab', 0, 0, () => { orbits++ })).toBe(true)
    await Promise.resolve(); await Promise.resolve()
    expect(orbits).toBe(0)
    model.drag.move(20, 0)
    expect(orbits).toBe(1)
    expect(model.cam).toEqual({ x: 0, y: 100, z: 0 })
  })

  it('a turn goes around the ground in the middle of the view', async () => {
    const { cam, drag, target } = flying(20)
    let orbits = 0
    drag.press('turn', 300, 200, () => { orbits++ })
    await Promise.resolve(); await Promise.resolve()
    drag.move(310, 200)
    expect(orbits).toBe(1)
    expect(target()!.x).toBeCloseTo(100)
    expect(target()!.y).toBeCloseTo(0)
    expect(cam).toEqual({ x: 0, y: 100, z: 0 })
  })

  describe('a drag that is over before the pick answers', () => {
    function flick(map: ReturnType<typeof flying>, kind: 'grab' | 'turn') {
      map.late()
      map.drag.press(kind, 0, 0)
      for (let i = 1; i <= 5; i++) map.drag.move(i * 10, 0, i * 10)
      expect(map.cam.z).toBe(0)
      map.drag.release(55)
    }
    it('still moves the map, and lets it coast', () => {
      const map = flying()
      flick(map, 'grab')
      const there = map.cam.z
      expect(there).toBeLessThan(-5)
      expect(map.run()).toBeGreaterThan(20)
      expect(map.cam.z).toBeLessThan(there)
    })
    it('still turns the model, or the view', () => {
      const model = flying(140, true)
      flick(model, 'grab')
      expect(model.turns).toEqual([[50, 0]])
      const turn = flying()
      flick(turn, 'turn')
      expect(turn.turns).toEqual([[50, 0]])
      expect(turn.cam).toEqual({ x: 0, y: 100, z: 0 })
    })
    it('does nothing for a click or a drag cut short', () => {
      const map = flying()
      map.late()
      map.drag.press('grab', 0, 0)
      map.drag.move(1, 1, 5)
      map.drag.release(10)
      map.drag.press('grab', 0, 0)
      map.drag.move(30, 0, 5)
      map.drag.release()
      expect(map.poses()).toBe(0)
      expect(map.turns).toEqual([])
    })
  })

  describe('Shift + arrows with other keys', () => {
    /** The real keys on the real map, 60 frames a second. */
    function keys() {
      const map = flying()
      const target = makeTarget()
      const nav = bindWalkNavigation({
        getPosition: () => ({ ...map.cam }),
        getTarget: () => map.target() ?? { x: 100, y: 0, z: 0 },
        setLookAt: (x, y, z) => { Object.assign(map.cam, { x, y, z }); const t = map.target(); if (t) Object.assign(t, { x: x + aim.x, y: y + aim.y, z: z + aim.z }) },
        mouseButtons: { left: ORBIT },
      }, target, {
        noneAction: 0, speed: 20, requestFrame: () => 1, cancelFrame: () => undefined,
        turn: { free: () => true, by: (a, p, start) => { map.drag.turnBy(a, p, start); const t = map.target()!; Object.assign(aim, { x: t.x - map.cam.x, y: t.y - map.cam.y, z: t.z - map.cam.z }) } },
      })
      const aim = { x: 100, y: -100, z: 0 }
      nav.setAmbientMovement(true)
      const key = (type: string, code: string, shiftKey: boolean) => target.fire(type, undefined, { code, shiftKey, target: null, preventDefault: () => undefined })
      const canvas = { tagName: 'CANVAS' }
      const arrow = (type: string, shiftKey: boolean) => target.fire(type, undefined, { code: 'ArrowLeft', shiftKey, target: canvas, preventDefault: () => undefined })
      const run = (n: number) => { for (let i = 0; i < n; i++) nav.tick(1 / 60) }
      const pivot = () => { const t = map.target()!; return { x: t.x, z: t.z } }
      return { map, key, arrow, run, pivot }
    }
    const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)

    it('W goes on while the view turns', () => {
      const { key, arrow, run, pivot } = keys()
      key('keydown', 'KeyW', true)
      arrow('keydown', true)
      run(30)
      const from = pivot()
      run(60)
      // 64 m/s along a path that turns by one radian.
      expect(gap(pivot(), from)).toBeGreaterThan(50)
    })

    it('moves at once when Shift is let go before the arrow', () => {
      const { arrow, run, pivot } = keys()
      arrow('keydown', true)
      run(60)
      const from = pivot()
      arrow('keydown', false)
      run(18)
      expect(gap(pivot(), from)).toBeGreaterThan(3)
    })
  })

  it('lets a wheel notch arrive before it goes on turning', () => {
    const { cam, drag, glide, target } = flying()
    drag.turnBy(0.1, 0, true)
    glide(40)
    cam.x += 10
    const there = { ...cam }
    drag.turnBy(0.1, 0, false)
    expect(cam).toEqual(there)
    glide(0)
    drag.turnBy(0, 0, false)
    expect(cam.x).toBeCloseTo(there.x)
    expect(target()!.y).toBeCloseTo(0)
  })

  it('inside a 360 photo leaves every drag to the controls', () => {
    const map = flying(0.1)
    expect(map.drag.free()).toBe(false)
    for (const kind of ['grab', 'pan', 'turn'] as const) {
      expect(map.drag.press(kind, 0, 0)).toBe(false)
      map.drag.move(30, 0, 5)
      map.drag.release(10)
    }
    expect(map.run()).toBe(0)
    map.drag.turnTo(0, 0.01)
    map.run()
    expect(Math.hypot(map.cam.x, map.cam.y - 100, map.cam.z)).toBeLessThan(0.3)
  })

  it('leaves a pivot at arm\'s length for looking around', () => {
    const inPhoto = flying(0.1)
    inPhoto.drag.press('orbit', 0, 0)
    inPhoto.drag.move(10, 0)
    expect(inPhoto.poses()).toBe(0)
    const parked = flying(2)
    parked.drag.press('orbit', 0, 0)
    parked.drag.move(10, 0)
    expect(parked.poses()).toBe(1)
  })
})

describe('holding the ground', () => {
  const unit = (x: number, y: number, z: number) => { const l = Math.hypot(x, y, z); return { x: x / l, y: y / l, z: z / l } }
  const view = unit(1, -0.6, 0)

  it('keeps the grabbed point under the cursor and the height unchanged', () => {
    for (const h of [5, 60, 500, 3000]) {
      const eye = { x: 0, y: h, z: 0 }
      const from = unit(1, -0.7, 0.1)
      const point = rayToGround(eye, from, 30_000, () => 0)!
      const grab = grabAt(eye, from, { point, model: false }, h)
      const to = unit(1, -0.5, -0.2)
      const next = eyeForGrab(grab, eye, to, view)
      expect(next.y).toBe(h)
      const seen = rayToGround(next, to, 30_000, () => 0)!
      expect(Math.hypot(seen.x - point.x, seen.z - point.z)).toBeLessThan(h * 0.01)
    }
  })

  it('never bolts when dragged to the horizon or grabbed on it', () => {
    const eye = { x: 0, y: 1.7, z: 0 }
    const low = unit(1, -0.3, 0)
    const ground = grabAt(eye, low, { point: rayToGround(eye, low, 1e4, () => 0)!, model: false }, 1.7)
    expect(Math.abs(eyeForGrab(ground, eye, unit(1, 0.5, 0), view).x)).toBeLessThan(115)
    const sky = grabAt(eye, unit(1, 0.2, 0), null, 1.7)
    const pulled = eyeForGrab(sky, eye, unit(1, 0, 0), view)
    expect(pulled.x).toBeGreaterThan(0)
    expect(pulled.x).toBeLessThan(40)
  })

  it('fades at the horizon without a jump, faster than nothing and never back', () => {
    const g = 0.05
    expect(groundReach(10, 0.2, g)).toBe(50)
    let last = groundReach(10, 0.3, g)
    let step = 0
    for (let slope = 0.3; slope > -1; slope -= 1e-3) {
      const now = groundReach(10, slope, g)
      expect(now).toBeGreaterThanOrEqual(last)
      step = Math.max(step, now - last)
      last = now
    }
    // The fastest it ever goes is at the edge of the exact hold.
    expect(step).toBeLessThanOrEqual((10 / g ** 2) * 1e-3 * 1.05)
    expect(last).toBeLessThanOrEqual((2 * 10) / g)
  })

  it('from the street a building is held as a wall, from above by its roof', () => {
    const street = grabAt({ x: 0, y: 1.7, z: 0 }, unit(1, 0.1, 0), { point: { x: 40, y: 5.7, z: 0 }, model: false }, 1.7, 5.7)
    expect(street.kind).toBe('facade')
    const eye = { x: 0, y: 300, z: 0 }
    const ray = unit(1, -0.4, 0)
    const roof = grabAt(eye, ray, { point: { x: 700, y: 20, z: 0 }, model: false }, 300, 20)
    expect(roof.kind).toBe('ground')
    const to = unit(1, -0.6, 0.3)
    const next = eyeForGrab(roof, eye, to, view)
    const k = (next.y - 20) / -to.y
    expect(next.x + to.x * k).toBeCloseTo(700)
    expect(next.z + to.z * k).toBeCloseTo(0)
  })

  it('stays within reach of the project, sliding round the edge', () => {
    const o = { x: 0, y: 0, z: 0 }
    const near = { x: 5, y: 9, z: 0 }
    expect(tether(o, near, o, 10)).toBe(near)
    expect(tether({ x: 10, y: 5, z: 0 }, { x: 30, y: 5, z: 40 }, o, 10)).toEqual({ x: 6, y: 5, z: 8 })
    // Already outside: free to move, not to go on.
    expect(tether({ x: 20, y: 5, z: 0 }, { x: 0, y: 5, z: 30 }, o, 10)).toEqual({ x: 0, y: 5, z: 20 })
  })

  it('a turn does not go around the horizon', () => {
    expect(turnDistance(300, 100)).toBe(300)
    expect(turnDistance(20_000, 100)).toBe(800)
    expect(turnDistance(null, 1.7)).toBeCloseTo(13.6)
  })

  it('a facade follows the cursor up and down as well', () => {
    const eye = { x: 0, y: 20, z: 0 }
    const flat = unit(1, 0, 0)
    const grab = grabAt(eye, flat, { point: { x: 50, y: 20, z: 0 }, model: true }, 20)
    const next = eyeForGrab(grab, eye, unit(1, 0.1, 0), flat)
    expect(next.y).toBeCloseTo(15)
    expect(next.x).toBeCloseTo(0)
  })
})

describe('what an orbit turns around on the map', () => {
  it('replaces a pivot the wheel left at arm\'s length', () => {
    expect(orbitDistance({ now: 2, ground: 128, model: null, height: 64 })).toBe(128)
  })
  it('does not reach for the horizon', () => {
    expect(orbitDistance({ now: 9000, ground: 9000, model: null, height: 100 })).toBe(400)
  })
  it('turns around the model when the view crosses it', () => {
    expect(orbitDistance({ now: 2, ground: 400, model: { entry: 90, middle: 150 }, height: 50 })).toBe(150)
  })
  it('leaves a pivot that is already about right', () => {
    expect(orbitDistance({ now: 100, ground: 128, model: null, height: 64 })).toBe(100)
  })
})

describe('an orbit on a hillside', () => {
  const hill = (x: number) => Math.max(0, x * 0.3)
  it('stops at the ground instead of inside it', () => {
    const polar = clearPolar({ x: 0, y: 0, z: 0 }, 150, Math.PI / 2, 1.5, hill)!
    expect(polar).toBeLessThan(1.5)
    expect(150 * Math.cos(polar)).toBeGreaterThanOrEqual(hill(150 * Math.sin(polar)) + 1.59)
    expect(150 * Math.cos(polar)).toBeLessThan(hill(150 * Math.sin(polar)) + 3)
  })
  it('leaves a clear angle alone, and gives up when there is none', () => {
    expect(clearPolar({ x: 0, y: 0, z: 0 }, 150, -Math.PI / 2, 1.5, hill)).toBe(1.5)
    expect(clearPolar({ x: 0, y: 0, z: 0 }, 150, 0, 1.5, () => 500)).toBeNull()
  })
})

describe('bindNavigation', () => {
  it('gives the scene a pan, which right-drag could not because the context menu owns it', () => {
    const { controls } = bind()
    expect(controls.mouseButtons.middle).toBe(TRUCK)
  })

  it('keeps zooming past the approach floor instead of stopping dead', () => {
    const { controls } = bind()
    expect(controls.infinityDolly).toBe(true)
    expect(controls.dollyToCursor).toBe(true)
  })

  it('uses responsive motion timings instead of a long camera tail', () => {
    const { controls } = bind()
    expect(controls.dollySpeed).toBe(2)
    expect(controls.truckSpeed).toBe(2)
    expect(controls.smoothTime).toBeLessThan(0.2)
    expect(controls.draggingSmoothTime).toBeLessThan(controls.smoothTime)
    expect(controls.restThreshold).toBe(0.01)
  })

  it('backs out faster and accelerates a sustained wheel gesture', () => {
    const { controls, target } = bind()

    target.fire('wheel', undefined, { deltaY: 100, timeStamp: 1_000 })
    const firstOut = controls.dollySpeed
    expect(firstOut).toBe(2.6)

    target.fire('wheel', undefined, { deltaY: 100, timeStamp: 1_080 })
    expect(controls.dollySpeed).toBeGreaterThan(firstOut)

    // However long the gesture runs, it plateaus rather than running away. The
    // ceiling itself is a tuning value and is deliberately not pinned here —
    // raising it is a legitimate change and should not fail the build.
    let t = 1_080
    for (let i = 0; i < 40; i++) target.fire('wheel', undefined, { deltaY: 100, timeStamp: (t += 80) })
    const plateau = controls.dollySpeed
    target.fire('wheel', undefined, { deltaY: 100, timeStamp: (t += 80) })
    expect(controls.dollySpeed).toBe(plateau)
    expect(plateau).toBeGreaterThan(firstOut)

    target.fire('wheel', undefined, { deltaY: -100, timeStamp: t + 400 })
    expect(controls.dollySpeed).toBe(2)
  })

  it('resets wheel acceleration before a pointer/pinch gesture', () => {
    const { controls, target } = bind()
    target.fire('wheel', undefined, { deltaY: 100, timeStamp: 1_000 })
    expect(controls.dollySpeed).toBeGreaterThan(2)
    target.fire('pointerdown')
    expect(controls.dollySpeed).toBe(2)
  })

  it('pans on Shift+drag and hands the button back on release', () => {
    const { controls, target } = bind()

    target.fire('keydown', 'Shift')
    expect(controls.mouseButtons.left).toBe(TRUCK)

    target.fire('keyup', 'Shift')
    expect(controls.mouseButtons.left).toBe(ORBIT)
  })

  it('survives the auto-repeat that would otherwise make the pan permanent', () => {
    const { controls, target } = bind()

    // Holding Shift repeats keydown. Re-capturing on each one would save TRUCK
    // as the action to restore, and left-drag would pan for the rest of the
    // session with nothing to undo it.
    target.fire('keydown', 'Shift')
    target.fire('keydown', 'Shift')
    target.fire('keydown', 'Shift')
    target.fire('keyup', 'Shift')

    expect(controls.mouseButtons.left).toBe(ORBIT)
  })

  it('un-sticks the button when the window loses focus mid-drag', () => {
    const { controls, target } = bind()

    // Alt-tab away while panning: the keyup lands in another window.
    target.fire('keydown', 'Shift')
    target.fire('blur')
    expect(controls.mouseButtons.left).toBe(ORBIT)

    // ...and the keyup that arrives later must not undo the recovery.
    target.fire('keyup', 'Shift')
    expect(controls.mouseButtons.left).toBe(ORBIT)
  })

  it('ignores keys that are not Shift', () => {
    const { controls, target } = bind()

    target.fire('keydown', 'Control')
    target.fire('keydown', 'a')
    expect(controls.mouseButtons.left).toBe(ORBIT)
  })

  it('removes its listeners, which the inline version never did', () => {
    const { target, teardown } = bind()
    expect(target.count()).toBeGreaterThan(0)

    teardown()
    expect(target.count()).toBe(0)
  })

  it('does not leave a disposed viewer stuck on pan', () => {
    const { controls, target, teardown } = bind()

    target.fire('keydown', 'Shift')
    teardown()

    expect(controls.mouseButtons.left).toBe(ORBIT)
  })

  it('leaves a torn-down binding deaf to later keys', () => {
    const { controls, target, teardown } = bind()
    teardown()

    target.fire('keydown', 'Shift')
    expect(controls.mouseButtons.left).toBe(ORBIT)
  })
})

describe('right button: drag pans, click still opens the menu', () => {
  /**
   * A right press that moves `dx` pixels, then releases.
   * Returns what the app would actually see: whether the platform's own menu
   * event was let through, and whether a menu was raised on the canvas.
   */
  function rightPress(target: ReturnType<typeof makeTarget>, dx: number) {
    let nativeAllowed = true
    let raised = 0
    const canvas = {
      dispatchEvent: (ev: Event) => { if (ev.type === 'contextmenu') raised++; return true },
    }

    target.fire('pointerdown', undefined, { button: 2, clientX: 100, clientY: 100, target: canvas })
    target.fire('pointermove', undefined, { button: 2, clientX: 100 + dx, clientY: 100, target: canvas })
    // The platform raises its menu event: on Windows/Linux at release, on macOS
    // at press. Either way it must not reach the app.
    target.fire('contextmenu', undefined, {
      preventDefault: () => { nativeAllowed = false },
      stopPropagation: () => {},
      stopImmediatePropagation: () => {},
    })
    target.fire('pointerup', undefined, { button: 2, clientX: 100 + dx, clientY: 100, target: canvas })
    return { nativeAllowed, raised }
  }

  it('binds the right button to pan, which is what people reach for', () => {
    // Pan used to live on the middle button and a Shift override only. Anyone
    // on a trackpad or a Magic Mouse had no pan at all, so the scene turned
    // around one fixed point and read as "locked onto the model".
    const { controls } = bind()
    expect(controls.mouseButtons.right).toBe(TRUCK)
  })

  it("never lets the platform's own menu event through", () => {
    // Suppressing only "after a drag" is not portable: macOS fires contextmenu
    // on mouse DOWN, before any movement exists to judge, so a menu would pop
    // up at the start of every pan.
    const target = makeTarget()
    bind(makeControls(), target)
    expect(rightPress(target, 40).nativeAllowed).toBe(false)
    expect(rightPress(target, 1).nativeAllowed).toBe(false)
  })

  it('raises the menu itself when the press was a CLICK', () => {
    const target = makeTarget()
    bind(makeControls(), target)
    expect(rightPress(target, 2).raised).toBe(1)
  })

  it('raises no menu when the press was a DRAG', () => {
    const target = makeTarget()
    bind(makeControls(), target)
    expect(rightPress(target, 40).raised).toBe(0)
  })

  it('does not let one drag suppress the NEXT click menu', () => {
    const target = makeTarget()
    bind(makeControls(), target)
    expect(rightPress(target, 40).raised).toBe(0)
    expect(rightPress(target, 1).raised).toBe(1)
  })

  it('ignores movement from other buttons', () => {
    const target = makeTarget()
    bind(makeControls(), target)
    target.fire('pointermove', undefined, { button: 0, clientX: 900, clientY: 900 })
    expect(rightPress(target, 1).raised).toBe(1)
  })

  it('removes its pointer listeners on teardown', () => {
    const target = makeTarget()
    const { teardown } = bind(makeControls(), target)
    expect(target.count()).toBeGreaterThan(0)
    teardown()
    expect(target.count()).toBe(0)
  })
})

describe('zooming out must not lose the model', () => {
  it('lets the target run ahead going IN, and pins it going OUT', () => {
    // infinityDolly cuts both ways: past maxDistance it drags the orbit target
    // outward as well, so a sustained scroll-out walks the whole rig into empty
    // space. Measured on a 118 m model, thirty wheel clicks ended 3 900 km away
    // with nothing on screen. In: unbounded. Out: bounded.
    const { controls, target } = bind()

    target.fire('wheel', undefined, { deltaY: -100, timeStamp: 1_000 })
    expect(controls.infinityDolly).toBe(true)

    target.fire('wheel', undefined, { deltaY: 100, timeStamp: 1_400 })
    expect(controls.infinityDolly).toBe(false)

    target.fire('wheel', undefined, { deltaY: -100, timeStamp: 1_800 })
    expect(controls.infinityDolly).toBe(true)
  })

  it('re-arms the inward behaviour for a pinch', () => {
    const { controls, target } = bind()
    target.fire('wheel', undefined, { deltaY: 100, timeStamp: 1_000 })
    expect(controls.infinityDolly).toBe(false)
    target.fire('pointerdown', undefined, { button: 0 })
    expect(controls.infinityDolly).toBe(true)
  })
})


describe('classifyWheel', () => {
  it('a mouse notch dollies', () => {
    expect(classifyWheel({ deltaY: 100, deltaMode: 0, ctrlKey: false })).toEqual({ kind: 'dolly' })
  })
  it('a small touchpad two-finger scroll dollies', () => {
    expect(classifyWheel({ deltaY: -3, deltaMode: 0, ctrlKey: false })).toEqual({ kind: 'dolly' })
  })
  it('a purely horizontal scroll does nothing', () => {
    expect(classifyWheel({ deltaY: 0, deltaMode: 0, ctrlKey: false })).toEqual({ kind: 'none' })
  })
  it('a pinch (ctrlKey) is turned into a scaled dolly, never a field-of-view zoom', () => {
    expect(classifyWheel({ deltaY: -2, deltaMode: 0, ctrlKey: true })).toEqual({ kind: 'pinch', deltaY: -2 * PINCH_DELTA_SCALE })
  })
  it('Ctrl + a line-mode wheel keeps its delta', () => {
    expect(classifyWheel({ deltaY: 3, deltaMode: 1, ctrlKey: true })).toEqual({ kind: 'pinch', deltaY: 3 })
  })
})

describe('the wheel as travel', () => {
  function wheelWith(enabled: boolean, takes: boolean) {
    const controls = { ...makeControls(), enabled }
    const target = makeTarget()
    let asked = 0
    let stopped = false
    bindNavigation(controls, target, {
      truckAction: TRUCK, wheelTarget: target,
      traveller: { wheel: () => { asked++; return takes }, dispose: () => {} },
    })
    target.fire('wheel', undefined, {
      deltaX: 0, deltaY: -100, deltaMode: 0, timeStamp: 1_000,
      preventDefault: () => {}, stopImmediatePropagation: () => { stopped = true },
    })
    return { asked, stopped }
  }
  it('keeps the event from the zoom when it travelled', () => {
    expect(wheelWith(true, true)).toEqual({ asked: 1, stopped: true })
  })
  it('leaves a plan or elevation to the zoom', () => {
    expect(wheelWith(true, false)).toEqual({ asked: 1, stopped: false })
  })
  it('stands down while a gizmo or a grip has the controls off', () => {
    expect(wheelWith(false, true)).toEqual({ asked: 0, stopped: false })
  })
})

describe('the ground in front of a section', () => {
  // The ground is kept north of z = -48.8 and cut away south of it.
  const cuts = [{ point: { x: 0, y: 0, z: -48.8 }, normal: { x: 0, y: 0, z: 1 } }]

  it('is not there: the camera goes down as far as the models do', () => {
    expect(openGround(1.2, -14, -64, cuts, -17.5)).toBe(-17.5)
    expect(openGround(1.2, -14, -30, cuts, -17.5)).toBe(1.2)
    expect(openGround(1.2, -14, -64, [], -17.5)).toBe(1.2)
  })

  it('stays where the models stand on it, and under a level cut above it', () => {
    expect(openGround(1.2, -14, -64, cuts, 3)).toBe(1.2)
    expect(openGround(1.2, 0, 0, [{ point: { x: 0, y: 4, z: 0 }, normal: { x: 0, y: -1, z: 0 } }], -17.5)).toBe(1.2)
  })
})
