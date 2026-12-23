/**
 * Look around without moving: the eye stays where it is and only the head turns.
 *
 * Every other drag in the scene moves the camera (an orbit goes around the
 * model, a pan slides past it), so seeing what is behind you meant walking
 * around it. SketchUp calls this Look Around, Revit's wheel calls it Look,
 * Blender and the game engines have it in their fly mode, and Google Earth Pro
 * has it on Ctrl + drag, which is the gesture used here (camera-nav).
 *
 * This is the state only: a drag, a half turn and a mode for hands that cannot
 * hold Ctrl (a phone, one finger on a touchpad). The viewer moves the camera.
 */

/** Radians a pixel, as in walk mode: a half turn in one hand's width of table. */
export const LOOK_PER_PX = 0.0032
/** Never quite straight up or down: there a view has no heading to keep. */
export const LOOK_POLE = 0.02
const HALF_TURN_MS = 450

export interface LookHost {
  /** The camera is in perspective and nobody else has it. */
  free(): boolean
  /** Stop whatever is gliding, and say where the view is looking from there. */
  begin(): { azimuth: number; polar: number }
  /** Turn the view to these angles about the eye, wherever the eye is by now. */
  aim(azimuth: number, polar: number): void
  /** The hand let go: seat the orbit's pivot on what is in view now. */
  settle(): void
  /** The mode is about to start: leave any other that has the left button. */
  engage(): void
  reducedMotion(): boolean
  requestFrame(cb: (now: number) => void): number
  cancelFrame(id: number): void
}

export interface LookAround {
  free(): boolean
  /** The mode: a plain drag looks around, with no key held. */
  isOn(): boolean
  setOn(on: boolean): void
  onChange(cb: (on: boolean) => void): () => void
  press(x: number, y: number): void
  move(x: number, y: number): void
  release(): void
  /** Turn to see what is behind; again, and the view is back. */
  turnAround(): void
  stop(): void
}

const clampPolar = (p: number): number => Math.min(Math.PI - LOOK_POLE, Math.max(LOOK_POLE, p))
const ease = (k: number): number => k * k * (3 - 2 * k)

export function createLookAround(host: LookHost): LookAround {
  let on = false
  let drag: { x: number; y: number; azimuth: number; polar: number; moved: boolean } | null = null
  let frame = 0
  const subscribers = new Set<(on: boolean) => void>()

  const stop = (): void => {
    if (frame) host.cancelFrame(frame)
    frame = 0
  }

  const release = (): void => {
    const moved = drag?.moved
    drag = null
    if (moved) host.settle()
  }

  return {
    free: () => host.free(),
    isOn: () => on,
    setOn(next) {
      if (next === on) return
      if (next) host.engage()
      on = next
      for (const cb of subscribers) cb(on)
    },
    onChange(cb) {
      subscribers.add(cb)
      return () => { subscribers.delete(cb) }
    },
    press(x, y) {
      stop()
      drag = { x, y, azimuth: 0, polar: 0, moved: false }
    },
    move(x, y) {
      if (!drag) return
      if (!drag.moved) {
        // A click is not a look: nothing is stopped or seated for it.
        if (x === drag.x && y === drag.y) return
        Object.assign(drag, host.begin(), { moved: true })
      }
      // The hand points where to look: right is right, up is up.
      drag.azimuth -= (x - drag.x) * LOOK_PER_PX
      drag.polar = clampPolar(drag.polar - (y - drag.y) * LOOK_PER_PX)
      drag.x = x
      drag.y = y
      host.aim(drag.azimuth, drag.polar)
    },
    release,
    turnAround() {
      if (!host.free()) return
      stop()
      drag = null
      const from = host.begin()
      const polar = clampPolar(from.polar)
      if (host.reducedMotion()) {
        host.aim(from.azimuth + Math.PI, polar)
        host.settle()
        return
      }
      let start: number | null = null
      const step = (now: number): void => {
        frame = 0
        // Walking, a preset's plan or a tool took the camera meanwhile.
        if (!host.free()) return
        start ??= now
        const k = Math.min(1, (now - start) / HALF_TURN_MS)
        host.aim(from.azimuth + Math.PI * ease(k), polar)
        if (k < 1) frame = host.requestFrame(step)
        else host.settle()
      }
      frame = host.requestFrame(step)
    },
    stop,
  }
}
