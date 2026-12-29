// ─── Render governor ──────────────────────────────────────────────────────────
// Spends the device's CPU and GPU where the user can see it. Two pure pieces the
// viewer drives once per animation frame; docs/DEVICE_PERFORMANCE.md has the
// reasons and the measurements.
//
//   FrameGate           draw only when the picture can have changed. The engine
//                       redraws every tick, so a phone lying on a table drew the
//                       same building 60 times a second until it got hot and iOS
//                       slowed the chip down.
//   ResolutionGovernor  fewer pixels while the camera moves on a screen this GPU
//                       cannot fill in time, all of them again when it stops. It
//                       checks that each step HELPED: a scene limited by the CPU,
//                       or a browser capped at 30 fps (iPhone Low Power Mode),
//                       gains nothing from a blurrier picture, so it is undone.

/** Full rate for this long after anything that may change the picture. */
export const ACTIVE_MS = 600
/** Safety net for a change nobody announced: how often an idle scene is redrawn. */
export const HEARTBEAT_MS = 250
/** …and once nothing at all has happened for LONG_IDLE_MS. */
export const LONG_HEARTBEAT_MS = 1000
export const LONG_IDLE_MS = 5000

/**
 * How often a group at the root of the scene must be drawn when nothing is known
 * to change. Kept in `userData.redrawEveryMs`, asked every tick: 0 = every tick.
 * It is also the longest that a change the group did not announce stays unseen.
 */
export type RedrawEvery = () => number

/** Water and trees seen from far move less than a pixel in this time. */
export const AMBIENT_REDRAW_MS = 1000 / 30
/**
 * A map where nothing moves. Under the 50 ms the map calls slow (createFrameWatch):
 * a device that needs longer still draws on every tick, so it is measured as before.
 */
export const QUIET_REDRAW_MS = 45
/** A tick may come a little early; without this a 33 ms wait becomes 50. */
const TICK_SLACK_MS = 6

/**
 * How long a scene may wait for its next drawing: the shortest wait any of its
 * groups asks for, or 0 when one says nothing (it may animate by itself).
 * `still` knows the ones that announce every change; Infinity when all do.
 */
export function redrawInterval<T extends { userData: Record<string, unknown> }>(
  groups: readonly T[], still: (group: T) => boolean,
): number {
  let every = Infinity
  for (const g of groups) {
    if (still(g)) continue
    const ask = g.userData.redrawEveryMs as RedrawEvery | undefined
    if (!ask) return 0
    every = Math.min(every, ask())
  }
  return every
}

export class FrameGate {
  private activeUntil: number
  private lastRender = -Infinity
  private lastChange: number
  /** Woken, and not one drawing since: a slow frame may outlast the whole wake. */
  private owed = false
  private untold = false
  /** The drawing now let through is the first since something changed. */
  news = false

  constructor(now = 0) {
    this.activeUntil = now + ACTIVE_MS
    this.lastChange = now
  }

  /** Something may have changed (input, a load, a repaint, a resize). `news` false: draw, but the picture is the same. */
  wake(now: number, forMs = ACTIVE_MS, news = true): void {
    this.owed = true
    if (news) this.untold = true
    this.activeUntil = Math.max(this.activeUntil, now + forMs)
    this.lastChange = Math.max(this.lastChange, now)
  }

  /** The user is here (a pointer passing over), and nothing has changed yet. */
  notice(now: number): void { this.lastChange = Math.max(this.lastChange, now) }

  /** Time since anything last changed. */
  idleFor(now: number): number { return now - this.lastChange }

  /**
   * `changed`: the camera moved, a draw was requested, or the scene animates by itself.
   * `everyMs`: the longest wait the scene allows (redrawInterval).
   */
  shouldRender(now: number, changed: boolean, everyMs = Infinity): boolean {
    if (changed) this.lastChange = now
    const beat = Math.min(now - this.lastChange > LONG_IDLE_MS ? LONG_HEARTBEAT_MS : HEARTBEAT_MS, everyMs - TICK_SLACK_MS)
    if (!changed && !this.owed && now >= this.activeUntil && now - this.lastRender < beat) return false
    this.lastRender = now
    this.news = this.untold
    this.owed = false
    this.untold = false
    return true
  }
}

/** Fractions of the normal pixel ratio, best first (model-viewer uses the same idea). */
const STEPS = [1, 0.85, 0.7, 0.6, 0.5] as const
/** Frames judged together. Long enough to ignore one hitch, short enough to react in ~¼ s. */
export const WINDOW_FRAMES = 12
/** Slower than ~42 fps is worth trading pixels for. */
export const SLOW_FRAME_MS = 24
/** What a jump down aims for, assuming the cost follows the pixel count. */
const TARGET_FRAME_MS = 17
/** Fast enough to try sharper pixels again (a 60 Hz screen never reports less than 16.7). */
export const FAST_FRAME_MS = 18.5
/** A step must win at least this share of the frame, or pixels were not the problem. */
const WORTH_IT = 0.92
const RETRY_DOWN_MS = 20_000
const RETRY_UP_MS = 8_000
const MAX_BACKOFF = 8

function median(a: number[]): number {
  const s = [...a].sort((x, y) => x - y)
  return s[s.length >> 1]
}

export class ResolutionGovernor {
  private readonly steps: readonly number[]
  private level = 0
  private window: number[] = []
  /** Median before the last step down, until the step has been judged. */
  private before: number | null = null
  private from = 0
  private noDownUntil = -Infinity
  private noUpUntil = -Infinity
  private downBackoff = 1
  private upBackoff = 1
  /** The last step was a try upwards: failing it lengthens the wait for the next. */
  private triedUp = false

  constructor(minScale: number) {
    this.steps = STEPS.filter((s) => s >= minScale - 1e-6)
  }

  /** The scale for a moving camera. At rest the viewer always draws at 1. */
  get scale(): number { return this.steps[this.level] }

  /** The camera stopped: a half-filled window would mix two gestures. */
  pause(): void { this.window = [] }

  /** One frame of a moving camera; `dt` is the time since the previous one. */
  frame(now: number, dt: number): number {
    // A hidden tab or a long stall (a file being read) is not a frame rate.
    if (!(dt > 0) || dt > 400) return this.scale
    this.window.push(dt)
    if (this.window.length < WINDOW_FRAMES) return this.scale
    const ms = median(this.window)
    this.window = []

    if (this.before !== null) {
      const helped = ms <= this.before * WORTH_IT
      this.before = null
      if (!helped) {
        this.level = this.from
        this.noDownUntil = now + RETRY_DOWN_MS * this.downBackoff
        this.downBackoff = Math.min(MAX_BACKOFF, this.downBackoff * 2)
        return this.scale
      }
      this.downBackoff = 1
    }

    if (ms > SLOW_FRAME_MS) {
      if (this.level < this.steps.length - 1 && now >= this.noDownUntil) {
        // Coming straight back from a try upwards needs no proof: it was fast there.
        if (this.triedUp) {
          this.upBackoff = Math.min(MAX_BACKOFF, this.upBackoff * 2)
          this.triedUp = false
          this.level++
        } else {
          // One jump to where the pixels should fit: small steps are lost in the
          // noise, and at 10 fps each one takes over a second to judge.
          const fits = this.scale * Math.sqrt(TARGET_FRAME_MS / ms)
          const next = this.steps.findIndex((s, i) => i > this.level && s <= fits)
          this.from = this.level
          this.before = ms
          this.level = next < 0 ? this.steps.length - 1 : next
        }
        this.noUpUntil = now + RETRY_UP_MS * this.upBackoff
      }
    } else if (ms < FAST_FRAME_MS && this.level > 0) {
      this.triedUp = false
      if (now >= this.noUpUntil) {
        this.level--
        this.triedUp = true
        this.noUpUntil = now + RETRY_UP_MS * this.upBackoff
      }
    }
    return this.scale
  }
}

/** A little over 1920 × 1080. */
const SMALL_SCREEN_PIXELS = 2.5e6

/**
 * Whether drawing fewer pixels can pay for resizing the canvas. Not on an
 * ordinary 1x screen: an integrated GPU fills 1080p in 2 to 6 ms, so slow frames
 * there have another cause, and the resize was the longest stop of a drag.
 * Ambient occlusion makes every pixel dear, whatever the screen.
 */
export function fewerPixelsCanHelp(pixels: number, density: number, effects: boolean): boolean {
  return effects || density >= 1.5 || pixels > SMALL_SCREEN_PIXELS
}

/** A move this long (walking, a turntable) takes a new scale without waiting for its end. */
export const LONG_MOVE_MS = 6_000

/**
 * When the governor's scale reaches the canvas. Resizing the canvas makes the
 * page stop while it happens: about 50 ms at the start of a drag, up to 760 ms in
 * the middle of one (integrated GPU, map on). So a gesture keeps the scale it
 * started with, and what it teaches is for the next one.
 */
export class GestureScale {
  private applied = 1
  private startedAt = 0

  constructor(private readonly governor: ResolutionGovernor) {}

  /** The camera starts to move: the scale of this gesture. */
  start(now: number): number {
    this.startedAt = now
    this.applied = this.governor.scale
    return this.applied
  }

  /** One frame of the gesture; `dt` is the time since the previous one. */
  frame(now: number, dt: number): number {
    // While a new scale waits, frames say nothing about it: judging it by them
    // would undo it as useless.
    if (this.governor.scale === this.applied) this.governor.frame(now, dt)
    if (this.governor.scale !== this.applied && now - this.startedAt > LONG_MOVE_MS) {
      this.startedAt = now
      this.applied = this.governor.scale
    }
    return this.applied
  }

  /** The camera stopped. */
  pause(): void { this.governor.pause() }
}
