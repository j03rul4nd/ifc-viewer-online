import { afterEach, describe, expect, it } from 'vitest'
import { createLookAround, LOOK_PER_PX, LOOK_POLE, type LookAround, type LookHost } from './camera-look'
import type { MapDrag } from './camera-map'
import { bindNavigation, type NavigableControls, type NavKeyTarget } from './camera-nav'
import { NAV_RULES, NAV_STYLES, navJob, type NavStyle } from './nav-style'

function rig(over: Partial<LookHost> = {}) {
  const view = { azimuth: 1, polar: 1.2 }
  const log: string[] = []
  let next: ((t: number) => void) | null = null
  const host: LookHost = {
    free: () => true,
    begin: () => { log.push('begin'); return { ...view } },
    aim: (azimuth, polar) => { Object.assign(view, { azimuth, polar }) },
    settle: () => { log.push('settle') },
    engage: () => { log.push('engage') },
    reducedMotion: () => false,
    requestFrame: (cb) => { next = cb; return 1 },
    cancelFrame: () => { next = null },
    ...over,
  }
  const frame = (t: number): void => { const f = next; next = null; f?.(t) }
  return { look: createLookAround(host), view, log, frame, waiting: () => next !== null }
}

describe('looking around in place', () => {
  it('turns right with the hand going right, and up with it going up', () => {
    const { look, view } = rig()
    look.press(100, 100)
    look.move(200, 60)
    expect(view.azimuth).toBeCloseTo(1 - 100 * LOOK_PER_PX)
    expect(view.polar).toBeCloseTo(1.2 + 40 * LOOK_PER_PX)
  })

  it('stops short of straight up and down, and comes back at once', () => {
    const { look, view } = rig()
    look.press(0, 0)
    look.move(0, -5000)
    expect(view.polar).toBeCloseTo(Math.PI - LOOK_POLE)
    look.move(0, -4900)
    expect(view.polar).toBeCloseTo(Math.PI - LOOK_POLE - 100 * LOOK_PER_PX)
  })

  it('leaves the camera alone for a click', () => {
    const { look, log } = rig()
    look.press(5, 5)
    look.move(5, 5)
    look.release()
    expect(log).toEqual([])
  })

  it('looks behind and back', () => {
    const { look, view, frame, log, waiting } = rig()
    look.turnAround()
    for (let t = 0; t <= 500; t += 50) frame(t)
    expect(view.azimuth).toBeCloseTo(1 + Math.PI)
    expect(view.polar).toBeCloseTo(1.2)
    expect(waiting()).toBe(false)
    expect(log).toEqual(['begin', 'settle'])
  })

  it('does not animate for whoever asked for less motion', () => {
    const { look, view, waiting } = rig({ reducedMotion: () => true })
    look.turnAround()
    expect(view.azimuth).toBeCloseTo(1 + Math.PI)
    expect(waiting()).toBe(false)
  })

  it('stands down when something else has the camera', () => {
    const { look, log } = rig({ free: () => false })
    look.turnAround()
    expect(log).toEqual([])
  })

  it('tells its button, once per change', () => {
    const { look, log } = rig()
    const seen: boolean[] = []
    const off = look.onChange((on) => seen.push(on))
    look.setOn(true); look.setOn(true); look.setOn(false)
    off()
    look.setOn(true)
    expect(seen).toEqual([true, false])
    expect(log).toEqual(['engage', 'engage'])
  })
})

const NONE = 0, ORBIT = 1, TRUCK = 2, DOLLY = 3, PINCH = 9

function hands({ style = 'default' as NavStyle, free = true, onMap = false, map = true } = {}) {
  const listeners = new Map<string, Set<(e: Event) => void>>()
  const target: NavKeyTarget = {
    addEventListener: (t, l) => { if (!listeners.has(t)) listeners.set(t, new Set()); listeners.get(t)!.add(l) },
    removeEventListener: (t, l) => { listeners.get(t)?.delete(l) },
  }
  const fire = (type: string, e: Record<string, unknown> = {}): void => {
    for (const l of listeners.get(type) ?? []) l({ type, buttons: 1, clientX: 0, clientY: 0, pointerId: 1, pointerType: 'mouse', ...e } as unknown as Event)
  }
  const controls: NavigableControls<number> = {
    dollyToCursor: false, dollySpeed: 1, truckSpeed: 1, smoothTime: 0, draggingSmoothTime: 0, restThreshold: 0, infinityDolly: false,
    mouseButtons: { left: ORBIT, middle: 0, right: 0 }, touches: { one: ORBIT, two: PINCH, three: TRUCK },
  }
  const log: string[] = []
  let on = false
  const look: LookAround = {
    free: () => free, isOn: () => on, setOn: (v) => { on = v }, onChange: () => () => undefined,
    press: () => { log.push('look') }, move: () => { log.push('turn head') }, release: () => { log.push('done') },
    turnAround: () => undefined, stop: () => undefined,
  }
  const mapDrag = {
    free: () => onMap, press: (k: string) => { log.push(k); return onMap }, move: () => { log.push('move') }, release: () => undefined,
    stop: () => undefined, pinch: () => { log.push('pinch') }, pinchMove: () => undefined,
  } as unknown as MapDrag
  bindNavigation(controls, target, {
    truckAction: TRUCK, noneAction: NONE, rotateAction: ORBIT, zoomAction: DOLLY, wheelTarget: target,
    look, style: () => style, ...(map ? { mapDrag } : {}),
  })
  return { fire, controls, log, look }
}

describe('the hand that looks around', () => {
  it.each([{ ctrlKey: true }, { metaKey: true }])('%o + left turns the head and gives the button back', (mod) => {
    for (const onMap of [false, true]) {
      const { fire, controls, log } = hands({ onMap })
      fire('pointerdown', { button: 0, ...mod })
      expect(controls.mouseButtons.left).toBe(NONE)
      fire('pointermove', { clientX: 9 })
      fire('pointerup', { button: 0 })
      expect(log).toEqual(['look', 'turn head', 'done'])
      expect(controls.mouseButtons.left).toBe(ORBIT)
    }
  })

  it('in its mode needs no key, and Shift still pans', () => {
    const { fire, controls, log, look } = hands()
    look.setOn(true)
    fire('pointerdown', { button: 0 })
    fire('pointerup', { button: 0 })
    expect(log).toEqual(['look', 'done'])
    fire('pointerdown', { button: 0, shiftKey: true })
    expect(controls.mouseButtons.left).toBe(TRUCK)
  })

  it('leaves the button alone while something else has the camera', () => {
    const { fire, controls, log } = hands({ free: false })
    fire('pointerdown', { button: 0, ctrlKey: true })
    expect(log).toEqual(['orbit'])
    expect(controls.mouseButtons.left).toBe(ORBIT)
  })

  it('one finger looks, two pinch, and all is given back', () => {
    const { fire, controls, log, look } = hands()
    look.setOn(true)
    const finger = (id: number) => ({ button: 0, pointerType: 'touch', pointerId: id, isPrimary: id === 1 })
    fire('pointerdown', finger(1))
    fire('pointermove', { ...finger(1), clientX: 9 })
    expect(controls.touches).toEqual({ one: NONE, two: NONE, three: NONE })
    fire('pointerdown', finger(2))
    expect(log).toEqual(['look', 'turn head', 'done'])
    expect(controls.touches).toEqual({ one: NONE, two: PINCH, three: TRUCK })
    fire('pointerup', finger(1))
    fire('pointerup', finger(2))
    expect(controls.touches).toEqual({ one: ORBIT, two: PINCH, three: TRUCK })
  })

  it('on the map a second finger pinches the map', () => {
    const { fire, log, look } = hands({ onMap: true })
    look.setOn(true)
    fire('pointerdown', { button: 0, pointerType: 'touch', pointerId: 1, isPrimary: true })
    fire('pointerdown', { button: 0, pointerType: 'touch', pointerId: 2, isPrimary: false })
    expect(log).toEqual(['look', 'done', 'pinch'])
  })
})

describe('mouse styles', () => {
  const action = { orbit: ORBIT, pan: TRUCK, zoom: DOLLY, look: NONE }
  const cases = NAV_STYLES.flatMap((style) => NAV_RULES[style].map((rule) => ({ style, ...rule })))

  it.each(cases)('$style: $mods $button does $job, and the button is given back', ({ style, job, button, mods }) => {
    for (const map of [true, false]) {
      const { fire, controls } = hands({ style, map })
      const e = { button: button === 'middle' ? 1 : 2, shiftKey: mods.includes('Shift'), ctrlKey: mods.includes('Ctrl'), altKey: mods.includes('Alt') }
      fire('pointerdown', e)
      expect(controls.mouseButtons[button]).toBe(action[job])
      fire('pointerup', e)
      expect(controls.mouseButtons[button]).toBe(TRUCK)
    }
  })

  it('on the map an orbit turns it and a pan holds it', () => {
    const { fire, log } = hands({ style: 'revit', onMap: true })
    fire('pointerdown', { button: 1 }); fire('pointerup', { button: 1 })
    fire('pointerdown', { button: 1, shiftKey: true })
    expect(log).toEqual(['pan', 'turn'])
  })

  it('never change the left button, and other keys fall through', () => {
    for (const style of NAV_STYLES) expect(navJob(style, 'left', { shiftKey: true })).toBeNull()
    expect(navJob('blender', 'middle', { altKey: true })).toBeNull()
    expect(navJob('blender', 'middle', { metaKey: true })).toBe('zoom')
  })
})

describe('the saved style', () => {
  afterEach(() => { Reflect.deleteProperty(globalThis, 'localStorage') })
  it('is read back, and an unknown one is the default', async () => {
    const { vi } = await import('vitest')
    for (const [saved, want] of [['revit', 'revit'], ['maya', 'default']]) {
      vi.resetModules()
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => saved, setItem: () => undefined } })
      expect((await import('./nav-style')).getNavStyle()).toBe(want)
    }
  })
})
