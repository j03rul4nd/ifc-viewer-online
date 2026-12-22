/**
 * The wheel TRAVELS: it carries the camera towards what is under the cursor,
 * like holding W, instead of zooming on a fixed point.
 *
 * ── Why not the dolly camera-controls ships ──────────────────────────────────
 * That dolly closes a FRACTION of the gap to the orbit target on each notch. The
 * target is a point nobody can see, usually the middle of the model, so the
 * wheel slows to centimetres in mid-air and reads as "I hit the zoom limit".
 * Architects who move with the mouse alone had no way past it.
 *
 * So the step is measured against the SURFACE under the cursor, with a floor in
 * metres. Far away it covers ground, near a wall it is gentle, and it never
 * reaches zero: keep scrolling and you go through the wall into the next room.
 *
 * The orbit target rides ahead, no further than the surface you approached, so
 * a drag after travelling turns around what is in front of you.
 */

export interface Vec { x: number; y: number; z: number }

export interface TravelHost {
  /** False on a plan or elevation: with no depth, the wheel stays a zoom. */
  canTravel(): boolean
  /** End pose of the camera (where a transition in flight will land). */
  getPose(): { position: Vec; target: Vec }
  /** Unit direction from the camera through a client-space point. */
  rayDirection(clientX: number, clientY: number): Vec
  /** The surface under a client-space point, or null. */
  pick(clientX: number, clientY: number): Promise<Vec | null>
  /** Distance to pace by when nothing is under the cursor. */
  openDepth(position: Vec, direction: Vec): number
  /** Diagonal of what is loaded, in metres. */
  sceneSize(): number
  /** Distance to the middle of what is loaded. */
  sceneDistance(position: Vec): number
  maxDistance(): number
  /** Move camera and target; the target sits `distance` ahead of the camera. */
  moveTo(target: Vec, distance: number): void
}

/** Share of the depth one notch covers, at rest and in a sustained gesture. */
const IN_SHARE = [0.18, 0.32] as const
/** Backing out covers more: it undoes the approach, which is geometric. */
const OUT_SHARE = [0.24, 0.48] as const
/** Metres one notch always covers, at rest and in a sustained gesture. */
const FLOOR_M = [0.4, 1.2] as const
/** A single step never spends more of the open depth than this. */
const MAX_SHARE = 0.8
/** Closest the orbit target is parked, so a drag indoors looks around. */
const NEAR_ORBIT_M = 2

/** Wheel silence that ends a gesture: the next notch picks again first. */
const GESTURE_GAP_MS = 250
/** Cursor travel that makes the picked surface stale. */
const CURSOR_SLACK_PX = 24
/** Between picks inside one gesture; slower scenes are asked less often. */
const REPICK_MS = 120
/** The first notch waits this long for its pick, then moves anyway. */
const FIRST_PICK_MS = 70

const mix = (pair: readonly [number, number], t: number): number =>
  pair[0] + (pair[1] - pair[0]) * Math.min(1, Math.max(0, t))
const dot = (a: Vec, b: Vec): number => a.x * b.x + a.y * b.y + a.z * b.z

/**
 * A wheel event as notches of forward (+ is into the scene) and sideways
 * (+ is right) travel. A touchpad sends many small pixel deltas and gets a
 * proportional share. Only the dominant axis counts: a vertical two-finger
 * scroll always leaks a little sideways.
 */
export function wheelNotches(e: { deltaX?: number; deltaY: number; deltaMode: number; shiftKey?: boolean }):
  { forward: number; side: number } {
  const unit = e.deltaMode === 0 ? 100 : e.deltaMode === 1 ? 3 : 1
  const toNotches = (d: number): number => Math.max(-1.5, Math.min(1.5, d / unit)) || 0
  let dx = e.deltaX ?? 0
  let dy = e.deltaY
  // Shift+wheel is the sideways wheel. Some browsers swap the axes themselves.
  if (e.shiftKey && dx === 0) { dx = dy; dy = 0 }
  return Math.abs(dx) > Math.abs(dy)
    ? { forward: 0, side: toNotches(dx) }
    : { forward: -toNotches(dy) || 0, side: 0 }
}

/** Metres `notches` of forward travel cover with a surface `depth` away. */
export function travelStep(notches: number, depth: number, burst: number, sceneSize: number): number {
  if (!notches) return 0
  // Half a metre per notch is right in a building and flies past a chair.
  const floor = mix(FLOOR_M, burst) * Math.min(1, Math.max(0.002, sceneSize / 15))
  const share = mix(notches > 0 ? IN_SHARE : OUT_SHARE, burst)
  const step = Math.abs(notches) * Math.max(floor, Math.max(0, depth) * share)
  if (notches < 0) return -step
  return Math.min(step, Math.max(floor * Math.abs(notches), depth * MAX_SHARE))
}

export interface Traveller {
  /** Travel for one wheel event. False leaves the event to the normal zoom. */
  wheel(e: WheelEvent, burst: number): boolean
  dispose(): void
}

export function createTraveller(
  host: TravelHost,
  now: () => number = () => performance.now(),
): Traveller {
  let surface: Vec | null = null
  let ready = false
  let lastAt = Number.NEGATIVE_INFINITY
  let anchorX = 0
  let anchorY = 0
  let pickedAt = Number.NEGATIVE_INFINITY
  let pickCost = 0
  let picking = false
  let gesture = 0
  let timer: ReturnType<typeof setTimeout> | null = null
  let owed = { forward: 0, side: 0, burst: 0, x: 0, y: 0 }

  function apply(forward: number, side: number, burst: number, clientX: number, clientY: number): void {
    const { position, target } = host.getPose()
    const ax = { x: target.x - position.x, y: target.y - position.y, z: target.z - position.z }
    const distance = Math.hypot(ax.x, ax.y, ax.z)
    if (!(distance > 0)) return
    const view = { x: ax.x / distance, y: ax.y / distance, z: ax.z / distance }
    const ray = host.rayDirection(clientX, clientY)
    const size = host.sceneSize()

    // Behind the camera means we have gone through it: pace by the floor until
    // the next pick says what comes after.
    const depth = surface
      ? Math.max(0, dot({ x: surface.x - position.x, y: surface.y - position.y, z: surface.z - position.z }, ray))
      : host.openDepth(position, ray)

    let move: Vec
    let nextDistance = distance
    if (side) {
      const flat = Math.hypot(view.x, view.z)
      if (flat < 1e-6) return
      const step = Math.sign(side) * travelStep(Math.abs(side), depth, burst, size)
      move = { x: (-view.z / flat) * step, y: 0, z: (view.x / flat) * step }
    } else {
      const step = travelStep(forward, depth, burst, size)
      move = { x: ray.x * step, y: ray.y * step, z: ray.z * step }
      const cos = dot(ray, view)
      nextDistance = distance - step * cos
      const left = (depth - step) * cos
      if (step > 0 && surface && left > 0) nextDistance = Math.min(nextDistance, left)
      nextDistance = Math.max(nextDistance, Math.min(distance, NEAR_ORBIT_M, size * 0.05))
      nextDistance = Math.min(nextDistance, host.maxDistance())
    }

    const next = { x: position.x + move.x, y: position.y + move.y, z: position.z + move.z }
    // The one limit left: never further from the scene than "lost in space".
    const away = host.sceneDistance(next)
    if (away > host.maxDistance() && away > host.sceneDistance(position)) return

    host.moveTo({
      x: next.x + view.x * nextDistance,
      y: next.y + view.y * nextDistance,
      z: next.z + view.z * nextDistance,
    }, nextDistance)
  }

  function flush(): void {
    if (timer) { clearTimeout(timer); timer = null }
    ready = true
    const o = owed
    owed = { ...o, forward: 0, side: 0 }
    if (o.forward) apply(o.forward, 0, o.burst, o.x, o.y)
    if (o.side) apply(0, o.side, o.burst, o.x, o.y)
  }

  function requestPick(x: number, y: number): void {
    if (picking) return
    picking = true
    const mine = gesture
    const started = now()
    const settle = (hit: Vec | null): void => {
      picking = false
      pickedAt = now()
      pickCost = pickedAt - started
      if (mine !== gesture) {
        // The cursor went elsewhere meanwhile: that answer is for another ray.
        if (!ready && timer) requestPick(owed.x, owed.y)
        return
      }
      surface = hit
      if (!ready) flush()
    }
    host.pick(x, y).then(settle, () => settle(null))
  }

  return {
    wheel(e, burst) {
      if (!host.canTravel()) return false
      const { forward, side } = wheelNotches(e)
      if (!forward && !side) return false
      const t = now()
      const stale = t - lastAt > GESTURE_GAP_MS
        || Math.hypot(e.clientX - anchorX, e.clientY - anchorY) > CURSOR_SLACK_PX
      lastAt = t
      if (stale) {
        gesture++
        anchorX = e.clientX
        anchorY = e.clientY
        surface = null
        ready = false
        if (timer) clearTimeout(timer)
        timer = setTimeout(flush, FIRST_PICK_MS)
      }
      if (!ready) {
        owed = {
          forward: owed.forward + forward, side: owed.side + side,
          burst, x: e.clientX, y: e.clientY,
        }
        requestPick(e.clientX, e.clientY)
        return true
      }
      apply(forward, side, burst, e.clientX, e.clientY)
      if (t - pickedAt > Math.max(REPICK_MS, pickCost * 4)) requestPick(e.clientX, e.clientY)
      return true
    },
    dispose() {
      gesture++
      if (timer) clearTimeout(timer)
      timer = null
      owed = { ...owed, forward: 0, side: 0 }
    },
  }
}
