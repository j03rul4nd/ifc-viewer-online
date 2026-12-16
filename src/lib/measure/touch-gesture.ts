// ─── touch-gesture ────────────────────────────────────────────────────────────
// What a finger on the canvas means. The mouse rule (released within 300 ms and
// 5 px) threw away most real taps: a finger rests longer than a click and its
// contact point rolls as it lifts, so on a phone measuring "did nothing".
//
//   TAP    down and up without leaving the slop. No time limit of its own.
//   HOLD   still for HOLD_MS while `canHold()`: the finger now AIMS. The camera
//          stands down, every move re-aims, and lifting places the point.
//   DRAG   left the slop before the hold: the camera's, never a point.
//   MULTI  a second finger at any moment: pinch or pan, never a point.
//
// No DOM in here: the viewer feeds it pointer events, the tests feed it numbers.

/** Travel a tap may have, in CSS px. Android's own slop is 8 dp; a thumb reaching across needs more. */
export const TOUCH_SLOP_PX = 12
/** Below the 520 ms long-press menu (camera-nav), above a deliberate tap. */
export const HOLD_MS = 280

export interface TouchPoint { pointerId: number; clientX: number; clientY: number }

export interface TouchGestureDeps {
  /** Whether holding means aiming right now (a measuring tool is armed). */
  canHold(): boolean
  onAimStart(at: TouchPoint): void
  onAimMove(at: TouchPoint): void
  /** The aim is over, placed or not; runs before `up` returns. */
  onAimEnd(): void
}

export interface TouchGesture {
  down(e: TouchPoint): void
  move(e: TouchPoint): void
  /** What the finger that just lifted did. 'aim' = place where it was aiming. */
  up(e: TouchPoint): 'tap' | 'aim' | null
  cancel(e: TouchPoint): void
  /** Something else took this touch (a grip): it places nothing more until every finger is up. */
  spend(): void
  /** A finger is on the canvas. */
  isDown(): boolean
  dispose(): void
}

export function createTouchGesture(deps: TouchGestureDeps): TouchGesture {
  const fingers = new Set<number>()
  let start: TouchPoint | null = null
  let last: TouchPoint | null = null
  let state: 'idle' | 'pressed' | 'aiming' | 'spent' = 'idle'
  let timer: ReturnType<typeof setTimeout> | null = null

  const clearTimer = (): void => { if (timer !== null) { clearTimeout(timer); timer = null } }

  /** This touch can no longer place anything, until every finger is up. */
  function spend(): void {
    clearTimer()
    const wasAiming = state === 'aiming'
    state = 'spent'
    if (wasAiming) deps.onAimEnd()
  }

  function lift(id: number): void {
    fingers.delete(id)
    if (fingers.size === 0) { clearTimer(); state = 'idle'; start = last = null }
  }

  return {
    down(e) {
      fingers.add(e.pointerId)
      if (fingers.size > 1) { spend(); return }
      start = last = { pointerId: e.pointerId, clientX: e.clientX, clientY: e.clientY }
      state = 'pressed'
      clearTimer()
      timer = setTimeout(() => {
        timer = null
        if (state !== 'pressed' || !last || !deps.canHold()) return
        state = 'aiming'
        deps.onAimStart(last)
      }, HOLD_MS)
    },
    move(e) {
      if (!start || e.pointerId !== start.pointerId) return
      last = { pointerId: e.pointerId, clientX: e.clientX, clientY: e.clientY }
      if (state === 'aiming') deps.onAimMove(last)
      else if (state === 'pressed' && Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > TOUCH_SLOP_PX) spend()
    },
    up(e) {
      if (!fingers.has(e.pointerId)) return null // pressed elsewhere (a grip, the panel)
      const was = state
      if (was === 'aiming') { state = 'spent'; deps.onAimEnd() }
      const far = !start || Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > TOUCH_SLOP_PX
      lift(e.pointerId)
      return was === 'aiming' ? 'aim' : was === 'pressed' && !far ? 'tap' : null
    },
    cancel(e) {
      if (!fingers.has(e.pointerId)) return
      spend()
      lift(e.pointerId)
    },
    spend,
    isDown: () => fingers.size > 0,
    dispose() { clearTimer(); fingers.clear(); state = 'idle'; start = last = null },
  }
}
