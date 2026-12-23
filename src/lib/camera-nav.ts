/**
 * Mouse navigation bindings for the 3D scene.
 *
 * This lives outside `viewer.ts` because the interesting part is not the
 * three.js work — it is a small state machine over the left mouse button that
 * can get stuck, and a set of window listeners that have to come back off
 * again. Neither is reachable in a test while it sits inside viewer setup, and
 * the failure mode of both is silent: a viewer that pans when you meant to
 * orbit, or a dozen dead listeners holding dead controls after a few reloads.
 *
 * ── Why any of this is needed ────────────────────────────────────────────────
 * camera-controls maps right-drag to TRUCK (pan) by default, and this viewer
 * takes right-click for the element context menu — so the truck never got a
 * chance and THE SCENE HAD NO PAN AT ALL. That leaves left-drag to orbit and
 * the wheel to dolly, which makes the orbit target the only thing deciding
 * what you can look at, and the only thing that moved the target was framing an
 * element (which also flies you to it). With several models loaded that reads
 * as "I cannot get away from the one I focused", because you could not.
 */

import type { DragKind, MapDrag } from './camera-map'
import type { LookAround } from './camera-look'
import { navJob, type NavStyle } from './nav-style'
import { wheelNotches, type Traveller } from './camera-travel'

/** The slice of camera-controls this module touches. */
export interface NavigableControls<A> {
  dollyToCursor: boolean
  dollySpeed: number
  truckSpeed: number
  smoothTime: number
  draggingSmoothTime: number
  restThreshold: number
  infinityDolly: boolean
  mouseButtons: { left: A; middle: A; right: A }
  /** What one, two and three fingers do. */
  touches?: { one: unknown; two: unknown; three: unknown }
  /** Off while a gizmo, a grip or a touch aim owns the pointer. */
  enabled?: boolean
}

type Listener = (event: Event) => void

/** The slice of `window` this module listens on. */
export interface NavKeyTarget {
  addEventListener(type: string, listener: Listener, options?: boolean | AddEventListenerOptions): void
  removeEventListener(type: string, listener: Listener, options?: boolean | EventListenerOptions): void
}

/** A capture listener is used so the speed is selected before camera-controls
 * consumes the same wheel event on the canvas. */
export interface NavWheelTarget {
  addEventListener(type: string, listener: Listener, options?: boolean | AddEventListenerOptions): void
  removeEventListener(type: string, listener: Listener, options?: boolean | EventListenerOptions): void
}

export interface NavOptions<A> {
  /** camera-controls' ACTION.TRUCK, i.e. pan. */
  truckAction: A
  /** Base wheel speed while approaching the cursor. */
  dollySpeed?: number
  /** Extra leverage when backing away from a close inspection. */
  outwardDollySpeed?: number
  /** Ceiling reached by a sustained wheel/trackpad gesture. */
  burstDollySpeed?: number
  /** DOM element that camera-controls listens to for wheel input. */
  wheelTarget?: NavWheelTarget
  /** Turns the wheel into travel (camera-travel). Without it, or where it
   * declines (plans, elevations), the wheel is camera-controls' zoom. */
  traveller?: Traveller
  /** Pans, and seats the orbit's pivot, while the map is on (camera-map). */
  mapDrag?: MapDrag
  /** Turns the view about the eye: Ctrl + left-drag, or any drag in its mode. */
  look?: LookAround
  /** Which program's mouse buttons to follow; read at every press. */
  style?: () => NavStyle
  /** camera-controls' ACTION.DOLLY, for the styles that zoom with a drag. */
  zoomAction?: A
  /** camera-controls' ACTION.NONE: a button whose drag `mapDrag` moves. */
  noneAction?: A
  /** camera-controls' ACTION.ROTATE; the left button's own when left out. */
  rotateAction?: A
  /** Shorter values make camera motion settle sooner. */
  smoothTime?: number
  draggingSmoothTime?: number
  restThreshold?: number
  /** Building-scale pans should not require repeated long drags. */
  truckSpeed?: number
  /**
   * Pixels of right-button movement that turn a click into a drag.
   *
   * Right-DRAG pans and right-CLICK opens the element menu, which is what every
   * BIM viewer does and what stops the two competing for the same button. The
   * threshold is what separates them: a mouse always shifts a pixel or two
   * between press and release, so zero would eat every context menu.
   */
  rightDragThresholdPx?: number
}

const WHEEL_BURST_WINDOW_MS = 160
/** A touchpad swipe keeps its axis until the wheel has been quiet this long. */
const WHEEL_AXIS_MS = 250
/**
 * How fast a sustained gesture reaches full speed. Raised from 0.22: crossing a
 * site meant a dozen unhurried wheel clicks before the ramp bit, which is the
 * span over which people give up and decide the zoom is slow.
 */
const WHEEL_BURST_STEP = 0.34

/**
 * Marks a wheel event this module re-raised from a trackpad pinch, so other
 * capture listeners (the viewer's Ctrl-to-zoom embed gate) let it through.
 */
export const PINCH_DOLLY_MARK = '__ifcPinchDolly'

/**
 * A pinch arrives as small pixel deltas; a full pinch sums to well under one
 * wheel notch. Scaled so a deliberate pinch moves about as far as a scroll.
 */
export const PINCH_DELTA_SCALE = 4

/**
 * What a wheel event should do to the camera.
 *
 * camera-controls maps a Ctrl+wheel to ACTION.ZOOM, and a trackpad PINCH
 * arrives as exactly that (the browser sets ctrlKey). On a perspective camera
 * ZOOM changes the field of view, not the position: the view widens and
 * narrows, which reads as the angle changing while the camera stays put. So a
 * pinch is re-raised as a plain wheel, which the controls DOLLY. A two-finger
 * scroll (deltaMode 0, small deltaY, often some deltaX) is a plain wheel
 * already and dollies as it is.
 */
export function classifyWheel(e: { deltaY: number; deltaMode: number; ctrlKey: boolean }):
  { kind: 'none' } | { kind: 'dolly' } | { kind: 'pinch'; deltaY: number } {
  if (!e.deltaY) return { kind: 'none' }
  if (!e.ctrlKey) return { kind: 'dolly' }
  return { kind: 'pinch', deltaY: e.deltaMode === 0 ? e.deltaY * PINCH_DELTA_SCALE : e.deltaY }
}

/** Call it to unbind. */
export interface NavBinding {
  (): void
  /**
   * Let go of whatever is held or moving, and put every button and finger back
   * to its own job. For whoever is about to take the buttons over: what a drag
   * lends them in the meantime is not theirs to remember.
   */
  cancel(): void
}

/**
 * Wire up panning, cursor-directed zoom and the Shift override.
 *
 * @returns a teardown that removes every listener AND restores the left button,
 *   so a viewer disposed mid-Shift does not hand its successor a stuck state.
 */
export function bindNavigation<A>(
  controls: NavigableControls<A>,
  keyTarget: NavKeyTarget,
  {
    truckAction,
    dollySpeed = 2,
    outwardDollySpeed = 2.6,
    burstDollySpeed = 5,
    wheelTarget,
    traveller,
    mapDrag,
    look,
    style = () => 'default',
    zoomAction,
    noneAction,
    rotateAction = controls.mouseButtons.left,
    smoothTime = 0.12,
    draggingSmoothTime = 0.065,
    restThreshold = 0.01,
    truckSpeed = 2,
    rightDragThresholdPx = 4,
  }: NavOptions<A>,
): NavBinding {
  controls.dollyToCursor = true
  controls.dollySpeed = dollySpeed
  controls.truckSpeed = truckSpeed
  controls.smoothTime = smoothTime
  controls.draggingSmoothTime = draggingSmoothTime
  controls.restThreshold = restThreshold

  // Without this a dolly that reaches minDistance stops dead: the cursor is
  // over something ten metres further in and the wheel simply does nothing.
  // `infinityDolly` pushes the target ahead instead, so zooming in keeps going
  // for as long as you keep turning the wheel.
  //
  // It is turned OFF while zooming out, in the wheel handler below. The flag
  // cuts both ways: past maxDistance it drags the orbit target outward too, so
  // a sustained scroll-out walks the whole camera rig into empty space. Measured
  // on a 118 m model, thirty wheel clicks ended 3 900 km away with nothing on
  // screen and no way back but "reset view". Going in should be unbounded;
  // coming out should stop where the model is still in front of you.
  controls.infinityDolly = true

  // The CAD convention, and the one binding that was free here.
  controls.mouseButtons.middle = truckAction

  // RIGHT-DRAG PANS TOO — the binding people actually reach for.
  //
  // camera-controls maps right to truck by default and this viewer took the
  // button for its context menu, so pan was left on the middle button and a
  // Shift override. Plenty of people have neither: a trackpad, a Magic Mouse,
  // or simply the habit every other BIM tool has taught them. They orbit, find
  // the scene turning around one fixed point, and conclude the camera is stuck
  // on the model — because for them it is.
  //
  // Both can have the button: a drag pans, a click still opens the menu. The
  // contextmenu event is suppressed below when the press turned out to be a
  // drag, which is the same rule a text editor uses for click-versus-select.
  controls.mouseButtons.right = truckAction

  // Shift+left-drag also pans, for anyone without a middle button (laptops,
  // most mice under a trackpad driver, anyone on a Magic Mouse).
  //
  // `restore` doubles as the "is the override active" flag. It must only be
  // captured on the FIRST keydown: holding Shift auto-repeats keydown, and
  // re-capturing would save TRUCK as the thing to restore — leaving the viewer
  // permanently panning on left-drag with no way back.
  let restore: A | null = null

  /** Fingers on the canvas, and where they are. */
  const touches = new Map<number, Readonly<{ x: number; y: number }>>()

  // On the map a pan takes hold of the ground itself. camera-controls still
  // sees the press (the render governor lives off its events), with an action
  // that moves nothing.
  let pressed: 'left' | 'middle' | 'right' | null = null
  let pressedId: number | undefined
  let muted: A | null = null
  /** The press turns the head instead of moving anything. */
  let looking = false
  const startLook = (e: PointerEvent): void => {
    pressedId = e.pointerId
    looking = true
    look?.press(e.clientX, e.clientY)
  }
  /** `at`: when the button came up, for a map that was let go while moving. */
  const endDrag = (at?: number): void => {
    if (pressed && muted !== null) controls.mouseButtons[pressed] = muted
    pressed = null
    muted = null
    if (looking) { looking = false; look?.release() }
    mapDrag?.release(at)
  }
  // Over the map the fingers are ours, as the buttons are: one holds the map, two
  // pinch, twist and tilt. camera-controls gets them back once all are up.
  let fingerActions: { one: unknown; two: unknown; three: unknown } | null = null
  const muteFingers = (): void => {
    if (fingerActions || !controls.touches || noneAction === undefined) return
    fingerActions = { ...controls.touches }
    Object.assign(controls.touches, { one: noneAction, two: noneAction, three: noneAction })
  }
  const freeFingers = (): void => {
    if (fingerActions && controls.touches) Object.assign(controls.touches, fingerActions)
    fingerActions = null
  }
  let pinching = false
  /** A finger more or less over the map. False: it is not ours. */
  const fingersChanged = (e: PointerEvent): boolean => {
    if (!mapDrag || !controls.touches || (!fingerActions && !mapDrag.free())) return false
    const down = [...touches]
    // Two that become one: it goes on holding whatever it is on.
    const after = pinching
    endDrag()
    pinching = false
    if (down.length === 1) {
      const [[id, p]] = down
      pressed = 'left'
      pressedId = id
      const orbit = (): void => { if (fingerActions) Object.assign(controls.touches!, { one: fingerActions.one }) }
      if (mapDrag.press(after ? 'pan' : 'grab', p.x, p.y, orbit)) muteFingers()
    } else {
      muteFingers()
      if (controls.touches) controls.touches.one = noneAction
      pinching = down.length === 2
      if (pinching) mapDrag.pinch(down[0][1], down[1][1])
    }
    return e.pointerType === 'touch'
  }
  const onDragUp = (event: Event): void => {
    const e = event as PointerEvent
    if (e.pointerType !== 'touch') { endDrag(e.timeStamp); return }
    if (!touches.delete(e.pointerId)) return
    if (touches.size > 0 && fingerActions) fingersChanged(e)
    else if (touches.size === 0 || e.pointerId === pressedId) endDrag(pinching ? undefined : e.timeStamp)
    if (touches.size === 0) { pinching = false; freeFingers() }
  }
  const onDragCancel = (event: Event): void => {
    touches.delete((event as PointerEvent).pointerId)
    endDrag()
    pinching = false
    if (touches.size === 0) freeFingers()
  }
  /** A press anywhere, a wheel or a key: the hand takes the camera back. */
  const stopMoving = (): void => mapDrag?.stop()
  const onPressAnywhere = (): void => { stopMoving(); look?.stop() }
  const startDrag = (event: Event): void => {
    const e = event as PointerEvent
    endDrag()
    if (controls.enabled === false || e.button === undefined) return
    if (e.pointerType === 'touch' && look?.isOn() && look.free() && controls.touches && noneAction !== undefined) {
      if (touches.size === 1) {
        muteFingers()
        pressed = 'left'
        startLook(e)
        return
      }
      // A second finger is a pinch as always; the one left after it does nothing.
      if (fingerActions && !mapDrag?.free()) {
        Object.assign(controls.touches, { two: fingerActions.two, three: fingerActions.three })
        return
      }
    }
    if (e.shiftKey && mapDrag) engage()
    if (e.pointerType === 'touch' && fingersChanged(e)) return
    // Without the map, a second finger is camera-controls' pinch, and moving the
    // pivot under it throws the camera sideways. Nothing until all have been up.
    if (e.pointerType === 'touch' && [...touches.keys()].some((id) => id !== e.pointerId)) return
    const button = e.pointerType === 'touch' ? 'left' : (['left', 'middle', 'right'] as const)[e.button]
    if (!button) return
    const action = controls.mouseButtons[button]
    // Walking, the left button looks around and is not ours.
    if (action === noneAction) return
    const mouse = e.pointerType !== 'touch'
    const job = mouse ? navJob(style(), button, e) : null
    if (mouse && noneAction !== undefined && look?.free() && (job === 'look'
      || (button === 'left' && !e.shiftKey && (e.ctrlKey || e.metaKey || look.isOn())))) {
      pressed = button
      muted = action
      controls.mouseButtons[button] = noneAction
      startLook(e)
      return
    }
    const styled = job === 'orbit' ? rotateAction : job === 'pan' ? truckAction : job === 'zoom' ? zoomAction : undefined
    if (!mapDrag && styled === undefined) return
    pressed = button
    pressedId = e.pointerId
    if (styled !== undefined) {
      muted = action
      controls.mouseButtons[button] = styled
      if (job === 'zoom' || !mapDrag) return
    }
    if (!mapDrag) return
    const pans = (styled ?? action) === truckAction && mouse
    // Over the map the left button moves it and the others turn, as in Google
    // Earth. Without a map, or with a tool in hand, the buttons keep their jobs.
    let kind: DragKind = pans ? 'pan' : 'orbit'
    if (mouse && !(pans && (button === 'left' || job)) && mapDrag.free()) {
      kind = button === 'left' && !e.ctrlKey ? 'grab' : 'turn'
    }
    const orbit = (): void => { controls.mouseButtons[button] = rotateAction }
    if (mapDrag.press(kind, e.clientX, e.clientY, orbit) && noneAction !== undefined) {
      muted = action
      controls.mouseButtons[button] = noneAction
    }
  }
  const onDragMove = (event: Event): void => {
    const e = event as PointerEvent
    const finger = touches.has(e.pointerId)
    if (finger) touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (finger && pinching) {
      if (controls.enabled === false) { endDrag(); pinching = false; return }
      const [a, b] = [...touches.values()]
      mapDrag?.pinchMove(a, b)
      return
    }
    // Another finger may be moving over a panel.
    if (!pressed || e.pointerId !== pressedId) return
    // A release over another window is never seen, and a gizmo pressed under
    // the cursor takes the pointer after us.
    if (e.buttons === 0 || controls.enabled === false) endDrag()
    else if (looking) look?.move(e.clientX, e.clientY)
    else mapDrag?.move(e.clientX, e.clientY, e.timeStamp)
  }

  const engage = (): void => {
    // In mid-drag the button is muted, and that is not what to restore: the key
    // repeats, and takes effect at the next press.
    if (restore !== null || (pressed === 'left' && muted !== null)) return
    restore = controls.mouseButtons.left
    controls.mouseButtons.left = truckAction
  }

  const release = (): void => {
    if (restore === null) return
    if (pressed === 'left') endDrag()
    controls.mouseButtons.left = restore
    restore = null
  }

  const onKey = (event: Event): void => {
    if (event.type === 'keydown') stopMoving()
    if ((event as KeyboardEvent).key !== 'Shift') return
    if (event.type === 'keydown') engage()
    else release()
  }

  // A window that loses focus mid-drag never sees the keyup — alt-tab away
  // while panning and the left button would stay stuck on pan forever.
  const onBlur = (): void => { release(); endDrag(); pinching = false; freeFingers() }
  const cancel = (): void => { onBlur(); stopMoving() }

  // camera-controls uses a multiplicative dolly. That is ideal across scans of
  // wildly different scale, but a low constant speed makes backing out from a
  // close inspection feel much slower in world metres than approaching it.
  // Select the speed in capture phase, preserving camera-controls' own wheel
  // normalisation and dolly-to-cursor implementation.
  let lastWheelAt = Number.NEGATIVE_INFINITY
  let lastWheelDirection = 0
  let lastWheelAxis: 'forward' | 'side' | undefined
  let burst = 0
  const onWheel = (event: Event): void => {
    stopMoving()
    const wheel = event as WheelEvent
    const kind = classifyWheel(wheel)
    if (kind.kind === 'pinch' && typeof WheelEvent !== 'undefined' && event.target) {
      // Re-raise as a plain wheel so camera-controls dollies instead of
      // narrowing the field of view (see classifyWheel).
      event.preventDefault()
      event.stopImmediatePropagation()
      const again = new WheelEvent('wheel', {
        bubbles: true, cancelable: true, composed: true,
        clientX: wheel.clientX, clientY: wheel.clientY, screenX: wheel.screenX, screenY: wheel.screenY,
        deltaX: 0, deltaY: kind.deltaY, deltaZ: 0, deltaMode: wheel.deltaMode,
        shiftKey: wheel.shiftKey, altKey: wheel.altKey, ctrlKey: false, metaKey: false,
      })
      ;(again as unknown as Record<string, boolean>)[PINCH_DOLLY_MARK] = true
      event.target.dispatchEvent(again)
      return
    }
    const now = Number.isFinite(event.timeStamp) ? event.timeStamp : performance.now()
    const notches = wheelNotches(wheel, now - lastWheelAt <= WHEEL_AXIS_MS ? lastWheelAxis : undefined)
    const direction = Math.sign(notches.side || -notches.forward)
    if (direction === 0) return
    lastWheelAxis = notches.side ? 'side' : 'forward'

    if (direction === lastWheelDirection && now - lastWheelAt <= WHEEL_BURST_WINDOW_MS) {
      // By notches, not events: a touchpad sends dozens of tiny ones.
      burst = Math.min(1, burst + WHEEL_BURST_STEP * Math.min(1, Math.abs(notches.side || notches.forward)))
    } else {
      burst = 0
    }
    lastWheelAt = now
    lastWheelDirection = direction

    if (controls.enabled !== false && traveller?.wheel(wheel, burst, notches)) {
      event.preventDefault()
      event.stopImmediatePropagation()
      return
    }

    // deltaY > 0 is backing away. Let the target run ahead only on the way IN.
    controls.infinityDolly = direction < 0

    const directionalBase = direction > 0 ? outwardDollySpeed : dollySpeed
    controls.dollySpeed = Math.min(
      burstDollySpeed,
      directionalBase + (burstDollySpeed - directionalBase) * burst,
    )
  }

  // A pinch gesture does not emit wheel events on every platform. Do not let a
  // previous accelerated wheel-out speed leak into the next touch gesture.
  const onPointerDown = (event: Event): void => {
    const e = event as PointerEvent
    if (e.pointerType === 'touch') {
      // The first finger down is alone: one whose release was never seen is not there.
      if (e.isPrimary) touches.clear()
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
    }
    startDrag(event)
    controls.dollySpeed = dollySpeed
    // A pinch may dolly in; leave the inward behaviour armed for it.
    controls.infinityDolly = true
  }

  // ── Right-drag pan vs right-click menu ──────────────────────────────────────
  // Tracked on the WINDOW in capture phase so the decision is made before the
  // canvas' own contextmenu listener runs, whatever order the two were bound
  // in. A drag that leaves the canvas still resolves, and a press that never
  // moves still gets its menu.
  let rightPress: { x: number; y: number } | null = null
  let rightDragged = false

  const onRightDown = (event: Event): void => {
    const e = event as PointerEvent
    if (e.button !== 2) return
    rightPress = { x: e.clientX, y: e.clientY }
    rightDragged = false
  }

  const onRightMove = (event: Event): void => {
    if (!rightPress || rightDragged) return
    const e = event as PointerEvent
    if (Math.hypot(e.clientX - rightPress.x, e.clientY - rightPress.y) > rightDragThresholdPx) {
      rightDragged = true
    }
  }

  // Marks the menu event WE raise, so our own capture listener lets it through.
  let synthetic = false

  /**
   * Swallow the platform's menu event entirely, and raise our own on release.
   *
   * Suppressing only "after a drag" is not portable: Windows and Linux fire
   * contextmenu on mouse UP, where the drag is already known, but macOS fires it
   * on mouse DOWN — before the user has moved a pixel. A menu would pop up at
   * the start of every pan there, which is worse than having no pan.
   *
   * So the native event never gets through, and a right press that turns out to
   * be a CLICK re-raises it on release. The viewer's own contextmenu handler
   * needs no knowledge of any of this.
   */
  const onContextMenu = (event: Event): void => {
    if (synthetic) return
    event.preventDefault()
    event.stopPropagation()
    ;(event as Event & { stopImmediatePropagation?: () => void }).stopImmediatePropagation?.()
  }

  const onRightUp = (event: Event): void => {
    const e = event as PointerEvent
    if (e.button !== 2) return
    const wasClick = rightPress !== null && !rightDragged
    rightPress = null
    rightDragged = false
    if (!wasClick) return

    const target = e.target as (EventTarget & { dispatchEvent?: (ev: Event) => boolean }) | null
    if (!target?.dispatchEvent || typeof MouseEvent === 'undefined') return
    synthetic = true
    try {
      target.dispatchEvent(new MouseEvent('contextmenu', {
        bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY, button: 2,
      }))
    } finally {
      synthetic = false
    }
  }

  // ── Touch long-press → the same menu ───────────────────────────────────────
  // Touch has no right button, and iOS Safari never fires contextmenu, so the
  // element menu (frame, isolate, hide, reveal…) had no way in on a phone. A
  // still finger held for LONG_PRESS_MS raises the very event a right-click
  // does, so the viewer needs no second path. A second finger (pinch) or any
  // travel past the drag threshold cancels it: that is an orbit, not a press.
  const LONG_PRESS_MS = 520
  let press: { id: number; x: number; y: number; target: EventTarget | null; timer: ReturnType<typeof setTimeout> } | null = null
  const cancelPress = (): void => { if (press) { clearTimeout(press.timer); press = null } }

  const onTouchDown = (event: Event): void => {
    const e = event as PointerEvent
    if (e.pointerType !== 'touch') return
    cancelPress()
    if (touches.size !== 1) return
    const target = e.target
    const x = e.clientX, y = e.clientY
    press = {
      id: e.pointerId, x, y, target,
      timer: setTimeout(() => {
        press = null
        const t = target as (EventTarget & { dispatchEvent?: (ev: Event) => boolean }) | null
        if (!t?.dispatchEvent || typeof MouseEvent === 'undefined') return
        try { (navigator as Navigator & { vibrate?: (ms: number) => boolean }).vibrate?.(12) } catch { /* unsupported */ }
        synthetic = true
        try {
          t.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 2 }))
        } finally {
          synthetic = false
        }
      }, LONG_PRESS_MS),
    }
  }
  const onTouchMove = (event: Event): void => {
    const e = event as PointerEvent
    if (!press || e.pointerId !== press.id) return
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > Math.max(8, rightDragThresholdPx)) cancelPress()
  }
  const onTouchEnd = (event: Event): void => {
    const e = event as PointerEvent
    if (press && e.pointerId === press.id) cancelPress()
  }

  wheelTarget?.addEventListener('pointerdown', onTouchDown)
  wheelTarget?.addEventListener('pointermove', onTouchMove)
  wheelTarget?.addEventListener('pointerup', onTouchEnd)
  wheelTarget?.addEventListener('pointercancel', onTouchEnd)

  keyTarget.addEventListener('keydown', onKey)
  keyTarget.addEventListener('keyup', onKey)
  keyTarget.addEventListener('blur', onBlur)
  // Capture: the pivot is seated before camera-controls turns around it.
  keyTarget.addEventListener('pointermove', onDragMove, true)
  keyTarget.addEventListener('pointerup', onDragUp, true)
  keyTarget.addEventListener('pointercancel', onDragCancel, true)
  keyTarget.addEventListener('pointerdown', onPressAnywhere, true)
  keyTarget.addEventListener('pointerdown', onRightDown)
  keyTarget.addEventListener('pointermove', onRightMove)
  keyTarget.addEventListener('pointerup', onRightUp)
  // Capture, so this runs before the canvas' own contextmenu handler no matter
  // which was bound first.
  keyTarget.addEventListener('contextmenu', onContextMenu, true)
  wheelTarget?.addEventListener('wheel', onWheel, true)
  wheelTarget?.addEventListener('pointerdown', onPointerDown, true)

  const unbind = (): void => {
    keyTarget.removeEventListener('keydown', onKey)
    keyTarget.removeEventListener('keyup', onKey)
    keyTarget.removeEventListener('blur', onBlur)
    keyTarget.removeEventListener('pointermove', onDragMove, true)
    keyTarget.removeEventListener('pointerup', onDragUp, true)
    keyTarget.removeEventListener('pointercancel', onDragCancel, true)
    keyTarget.removeEventListener('pointerdown', onPressAnywhere, true)
    endDrag()
    freeFingers()
    onPressAnywhere()
    keyTarget.removeEventListener('pointerdown', onRightDown)
    keyTarget.removeEventListener('pointermove', onRightMove)
    keyTarget.removeEventListener('pointerup', onRightUp)
    keyTarget.removeEventListener('contextmenu', onContextMenu, true)
    wheelTarget?.removeEventListener('wheel', onWheel, true)
    wheelTarget?.removeEventListener('pointerdown', onPointerDown, true)
    wheelTarget?.removeEventListener('pointerdown', onTouchDown)
    wheelTarget?.removeEventListener('pointermove', onTouchMove)
    wheelTarget?.removeEventListener('pointerup', onTouchEnd)
    wheelTarget?.removeEventListener('pointercancel', onTouchEnd)
    cancelPress()
    traveller?.dispose()
    release()
  }
  return Object.assign(unbind, { cancel })
}
