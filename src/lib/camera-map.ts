/**
 * Dragging on the map: the geometry of taking hold of the ground, of choosing
 * what an orbit turns around, and of the floor nobody goes through.
 *
 * camera-controls measures all three from its orbit target. On a model that is
 * the building you are looking at. On a map it is wherever the last wheel left
 * it, so the same drag could cross the district or not move at all, and a low
 * orbit on a hillside ended inside the hill.
 */

import { rayToGround, reachAt, type TravelHit, type Vec } from './camera-travel'

/** Closest any gesture leaves the camera to the map's ground. */
export const FLOOR_M = 1.6

/** Lowest angle at which the ground is still held exactly: about 6 degrees. */
const GRAZING = 0.1
/** A model seen from above this angle slides like the ground it stands on. */
const FROM_ABOVE = 0.5
/** An orbit pivot this close to the right depth is left alone. */
const PIVOT_SLACK = 1.6
/** A pivot at arm's length is there to look around from (a 360 photo). */
const LOOK_AROUND_M = 0.5
/** Pointer travel that turns a press into a drag. */
const DRAG_PX = 3
/** A drag waits this long to learn what it took hold of. */
const PICK_WAIT_MS = 90

const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })
const dot = (a: Vec, b: Vec): number => a.x * b.x + a.y * b.y + a.z * b.z
const length = (a: Vec): number => Math.hypot(a.x, a.y, a.z)

/** What a pan holds on to, decided when it starts. */
export type Grab =
  /** A point of the ground: it stays under the cursor and the height is kept. */
  | { kind: 'ground'; point: Vec }
  /** A point of a facade: it stays under the cursor, up and down included. */
  | { kind: 'facade'; point: Vec }
  /** Near the horizon or on the sky: slide, at the pace of this depth. */
  | { kind: 'slide'; ray: Vec; depth: number }

export function grabAt(eye: Vec, ray: Vec, hit: TravelHit | null, height: number): Grab {
  const down = -ray.y
  if (hit?.model && down < FROM_ABOVE) return { kind: 'facade', point: hit.point }
  if (hit && down > GRAZING && eye.y > hit.point.y) return { kind: 'ground', point: hit.point }
  const depth = hit ? length(sub(hit.point, eye)) : Infinity
  return { kind: 'slide', ray, depth: Math.min(depth, reachAt(height)) }
}

/**
 * Where the camera stands so that what was grabbed is under the cursor.
 * `eye` is where it stood when the drag began; the view does not turn.
 */
export function eyeForGrab(grab: Grab, eye: Vec, ray: Vec, view: Vec): Vec {
  if (grab.kind === 'facade') {
    const s = dot(sub(grab.point, eye), view) / Math.max(0.05, dot(ray, view))
    return { x: grab.point.x - ray.x * s, y: grab.point.y - ray.y * s, z: grab.point.z - ray.z * s }
  }
  if (grab.kind === 'ground') {
    // Dragged up to the horizon the ground would be infinitely far: hold there.
    const flat = Math.hypot(ray.x, ray.z)
    const slope = Math.max(-ray.y / Math.max(flat, 1e-6), GRAZING)
    const s = flat < 1e-6 ? 0 : (eye.y - grab.point.y) / slope / flat
    return { x: grab.point.x - ray.x * s, y: eye.y, z: grab.point.z - ray.z * s }
  }
  // Sideways as the cursor moves; up and down the screen is away and back.
  const flat = Math.hypot(view.x, view.z) || 1
  const f = { x: view.x / flat, z: view.z / flat }
  const at = (r: Vec): { side: number; up: number } => {
    const along = Math.max(0.05, dot(r, view))
    return { side: (r.z * f.x - r.x * f.z) / along, up: r.y / along }
  }
  const a = at(grab.ray)
  const b = at(ray)
  const side = (a.side - b.side) * grab.depth
  const forward = (a.up - b.up) * grab.depth * 2
  return { x: eye.x - f.z * side + f.x * forward, y: eye.y, z: eye.z + f.x * side + f.z * forward }
}

/**
 * How far ahead an orbit should turn: the ground at the middle of the view, or
 * the model if the view crosses it first. `now` is kept when it is already
 * about right, so that aiming at something on purpose is never undone.
 */
export function orbitDistance(o: {
  now: number
  ground: number | null
  model: { entry: number; middle: number } | null
  height: number
}): number {
  const ground = Math.min(o.ground ?? Infinity, Math.max(12, o.height * 4))
  const wanted = o.model && o.model.entry < (o.ground ?? Infinity) ? o.model.middle : ground
  return o.now > wanted / PIVOT_SLACK && o.now < wanted * PIVOT_SLACK ? o.now : wanted
}

/**
 * The polar angle nearest to `polar` at which a camera going round `target`
 * clears the ground, or null when no angle does.
 */
export function clearPolar(
  target: Vec, radius: number, azimuth: number, polar: number,
  groundAt: (x: number, z: number) => number | null,
): number | null {
  const clears = (phi: number): boolean => {
    const flat = radius * Math.sin(phi)
    const g = groundAt(target.x + flat * Math.sin(azimuth), target.z + flat * Math.cos(azimuth))
    return g === null || target.y + radius * Math.cos(phi) >= g + FLOOR_M
  }
  const STEP = 0.05
  let bad = polar
  let good = polar
  while (!clears(good)) {
    if (good <= 0) return null
    bad = good
    good = Math.max(0, good - STEP)
  }
  for (let i = 0; i < 8 && bad > good; i++) {
    const mid = (good + bad) / 2
    if (clears(mid)) good = mid
    else bad = mid
  }
  return good
}

export interface MapDragHost {
  /** On the map, above ground, in perspective. */
  active(): boolean
  /** Pose of the camera as drawn now, not where a glide will end. */
  getPose(): { position: Vec; target: Vec }
  /** Where the controls have the camera, what was set since the last frame included. */
  heldAt(): Vec
  /** Metres a glide still has to go. */
  gliding(): number
  rayDirection(clientX: number, clientY: number): Vec
  pick(clientX: number, clientY: number): Promise<TravelHit | null>
  /** The ground under a client-space point, without asking the models. */
  ground(clientX: number, clientY: number): TravelHit | null
  groundAt(x: number, z: number): number | null
  /** Where a ray crosses what is loaded: into its box, and level with its middle. */
  model(position: Vec, view: Vec): { entry: number; middle: number } | null
  /** True where the pivot was put on purpose, or a drag should look around. */
  keepsPivot(position: Vec, target: Vec): boolean
  /** Set the pose at once, ending any glide. */
  setPose(position: Vec, target: Vec): void
}

export interface MapDrag {
  /** A press that may become a drag. True when this module will do the moving. */
  press(kind: 'pan' | 'orbit', clientX: number, clientY: number): boolean
  move(clientX: number, clientY: number): void
  release(): void
}

export function createMapDrag(host: MapDragHost): MapDrag {
  let kind: 'pan' | 'orbit' | null = null
  let press = 0
  let start = { x: 0, y: 0 }
  let last = { x: 0, y: 0 }
  let timer: ReturnType<typeof setTimeout> | null = null
  /** Undefined until the pick answers. */
  let hit: TravelHit | null | undefined
  let held: { grab: Grab; eye: Vec; view: Vec; distance: number; at: Vec } | null = null
  /** The wheel took the camera away in mid-pan: hold on again when it arrives. */
  let waiting = false

  const look = (): { position: Vec; view: Vec; distance: number } => {
    const { position, target } = host.getPose()
    const d = sub(target, position)
    const distance = length(d) || 1
    return { position, view: { x: d.x / distance, y: d.y / distance, z: d.z / distance }, distance }
  }
  const ahead = (p: Vec, view: Vec, d: number): Vec => ({ x: p.x + view.x * d, y: p.y + view.y * d, z: p.z + view.z * d })
  const heightAt = (p: Vec): number => Math.max(0, p.y - (host.groundAt(p.x, p.z) ?? p.y))

  /** The same drag from where the wheel or the keys have put the camera. */
  function holdAgain(from: { x: number; y: number }): void {
    if (!held) return
    const { view, distance, grab } = held
    const eye = host.heldAt()
    const ray = host.rayDirection(from.x, from.y)
    const point = rayToGround(eye, ray, 30_000, host.groundAt)
    let next = grabAt(eye, ray, point && { point, model: false }, heightAt(eye))
    if (grab.kind === 'facade') {
      const s = dot(sub(grab.point, eye), view) / Math.max(0.05, dot(ray, view))
      if (s > 0) next = { kind: 'facade', point: ahead(eye, ray, s) }
    }
    held = { grab: next, eye, view, distance, at: eye }
  }

  function pan(from: { x: number; y: number }): void {
    if (held) {
      const eye = host.heldAt()
      const slack = Math.max(0.02, heightAt(eye) * 0.01)
      if (host.gliding() > slack) { waiting = true; return }
      if (waiting || length(sub(eye, held.at)) > slack) holdAgain(from)
      waiting = false
    }
    if (!held) {
      if (hit === undefined) return
      const { position, view, distance } = look()
      // What the cursor was on when the button went down, seen from here.
      const ray = host.rayDirection(start.x, start.y)
      held = { grab: grabAt(position, ray, hit, heightAt(position)), eye: position, view, distance, at: position }
    }
    const { grab, eye, view, distance } = held
    const next = eyeForGrab(grab, eye, host.rayDirection(last.x, last.y), view)
    // Uphill the ground lifts the camera (the shared floor): keep that lift.
    const ground = host.groundAt(next.x, next.z)
    if (ground !== null && eye.y >= (host.groundAt(eye.x, eye.z) ?? eye.y)) next.y = Math.max(next.y, ground + FLOOR_M)
    host.setPose(next, ahead(next, view, distance))
    held.at = host.heldAt()
  }

  /** Slide the pivot along the line of sight: nothing on screen moves. */
  function seat(): void {
    const { position, target } = host.getPose()
    if (host.keepsPivot(position, target)) return
    const { view, distance } = look()
    if (distance < LOOK_AROUND_M) return
    const height = heightAt(position)
    // A pivot on the ground is a good one, from a hillside too, where the line
    // of sight grazes the slope long before it.
    const under = host.groundAt(target.x, target.z)
    if (under !== null && Math.abs(target.y - under) < Math.max(3, distance * 0.15)
      && distance < Math.max(400, reachAt(height))) return
    const d = orbitDistance({ now: distance, ground: rayDepth(position, view), model: host.model(position, view), height })
    if (d !== distance) host.setPose(position, ahead(position, view, d))
  }

  function rayDepth(position: Vec, view: Vec): number | null {
    const point = rayToGround(position, view, 30_000, host.groundAt)
    return point && dot(sub(point, position), view)
  }

  function release(): void {
    kind = null
    held = null
    waiting = false
    press++
    if (timer) clearTimeout(timer)
    timer = null
  }

  return {
    press(next, x, y) {
      release()
      if (!host.active()) return false
      kind = next
      start = last = { x, y }
      hit = undefined
      if (kind === 'orbit') return false
      const mine = press
      const settle = (h: TravelHit | null): void => {
        if (mine !== press || hit !== undefined) return
        hit = h
        if (last !== start) pan(start)
      }
      timer = setTimeout(() => settle(host.ground(start.x, start.y)), PICK_WAIT_MS)
      host.pick(x, y).then(settle, () => settle(host.ground(start.x, start.y)))
      return true
    },
    move(x, y) {
      if (!kind) return
      if (last === start && Math.hypot(x - start.x, y - start.y) < DRAG_PX) return
      const from = last
      last = { x, y }
      if (kind === 'pan') { pan(from); return }
      seat()
      release()
    },
    release,
  }
}
