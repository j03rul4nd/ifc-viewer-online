/**
 * Dragging on the map: the geometry of taking hold of the ground, of choosing
 * what an orbit turns around, and of the floor nobody goes through.
 *
 * A left-drag holds what it started on, as in Google Earth: a ray through the
 * cursor meets a level plane at the grabbed height, and the camera moves by the
 * difference (EnvironmentControls in 3DTilesRendererJS, pan3D in Cesium). Both
 * stop the ray dead at a shallow angle, so the hand meets a wall there; here the
 * reach goes on past it, ever more slowly. A turn goes around what the middle of
 * the view shows.
 *
 * camera-controls measures all three from its orbit target. On a model that is
 * the building you are looking at. On a map it is wherever the last wheel left
 * it, so the same drag could cross the district or not move at all, and a low
 * orbit on a hillside ended inside the hill.
 */

import { rayToGround, reachAt, type TravelHit, type Vec } from './camera-travel'

/** Closest any gesture leaves the camera to the map's ground. */
export const FLOOR_M = 1.6

/**
 * Lowest slope at which the ground is still held exactly: 2 degrees in the
 * street, 6 from high up, where the same slope would be kilometres a pixel.
 */
const GRAZING = [0.03, 0.1] as const
/** A building this much above its street is held as a building. */
const RAISED_M = 2
/** Down to this slope a building seen from above slides like the ground. */
const ROOFS = 0.2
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
/** Longer where the answer decides between moving the map and turning the model. */
const GRAB_WAIT_MS = 250

const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })
const dot = (a: Vec, b: Vec): number => a.x * b.x + a.y * b.y + a.z * b.z
const length = (a: Vec): number => Math.hypot(a.x, a.y, a.z)

/** What a pan holds on to, decided when it starts. */
export type Grab =
  /** A point of the ground: it stays under the cursor and the height is kept.
   * `point` is on a level plane; beyond `grazing` it is where the reach ends. */
  | { kind: 'ground'; point: Vec; grazing: number }
  /** A point of a facade: it stays under the cursor, up and down included. */
  | { kind: 'facade'; point: Vec }
  /** Near the horizon or on the sky: slide, at the pace of this depth. */
  | { kind: 'slide'; ray: Vec; depth: number }

/**
 * How far away, along the ground, a hand at height `h` over the plane reaches
 * with a ray that goes down `slope` per metre. Exact down to `grazing`; from
 * there it goes on at the same rate and fades out, at twice that distance, so
 * the horizon is neither a jump nor a wall.
 */
export function groundReach(h: number, slope: number, grazing: number): number {
  if (slope >= grazing) return h / slope
  return (h / grazing) * (2 - Math.exp((slope - grazing) / grazing))
}

const grazingAt = (h: number): number => Math.min(GRAZING[1], Math.max(GRAZING[0], h / 1000))

/** Where a ray's hold on the plane at `y` is, a ray straight down included. */
function onPlane(eye: Vec, ray: Vec, y: number, grazing: number): Vec {
  const flat = Math.hypot(ray.x, ray.z)
  if (flat < 1e-6) return { x: eye.x, y, z: eye.z }
  const reach = groundReach(eye.y - y, -ray.y / flat, grazing) / flat
  return { x: eye.x + ray.x * reach, y, z: eye.z + ray.z * reach }
}

/** Hold the level plane at `y`, from where the camera is. */
function grabPlane(eye: Vec, ray: Vec, y: number): Grab {
  const grazing = grazingAt(eye.y - y)
  return { kind: 'ground', point: onPlane(eye, ray, y, grazing), grazing }
}

/** `raised`: how far the hit is above the street, for a building of the map. */
export function grabAt(eye: Vec, ray: Vec, hit: TravelHit | null, height: number, raised = 0): Grab {
  const down = -ray.y
  if (hit?.model && down < FROM_ABOVE) return { kind: 'facade', point: hit.point }
  if (hit) {
    // From the street a wall, or a hillside, is in front and not below: there
    // is no level plane to slide it on, so it is held up and down as well.
    const inFront = raised > RAISED_M && down < ROOFS && height < raised * 2
    if (inFront || hit.point.y > eye.y - 0.5) return { kind: 'facade', point: hit.point }
    return grabPlane(eye, ray, hit.point.y)
  }
  return { kind: 'slide', ray, depth: reachAt(height) }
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
    const now = onPlane(eye, ray, grab.point.y, grab.grazing)
    return { x: eye.x + grab.point.x - now.x, y: eye.y, z: eye.z + grab.point.z - now.z }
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
 * No further than `max` from `centre`, along the ground: past that a move slides
 * round the edge. Whoever is already outside may stay there, but not go on.
 */
export function tether(from: Vec, to: Vec, centre: Vec, max: number): Vec {
  const far = Math.hypot(to.x - centre.x, to.z - centre.z)
  const limit = Math.max(max, Math.hypot(from.x - centre.x, from.z - centre.z))
  if (far <= limit) return to
  const k = limit / far
  return { x: centre.x + (to.x - centre.x) * k, y: to.y, z: centre.z + (to.z - centre.z) * k }
}

/** Furthest a turn's pivot may be: the reach of the hand, and never at your nose. */
export const turnDistance = (seen: number | null, height: number): number =>
  Math.min(seen ?? Infinity, Math.max(12, height * 8))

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
  free(): boolean
  /** Pose of the camera as drawn now, not where a glide will end. */
  getPose(): { position: Vec; target: Vec }
  /** Where the controls have the camera, what was set since the last frame included. */
  heldAt(): Vec
  /** Metres a glide still has to go. */
  gliding(): number
  rayDirection(clientX: number, clientY: number): Vec
  /** What the picture shows there: a model, a building of the map or its ground. */
  pick(clientX: number, clientY: number): Promise<TravelHit | null>
  /** Client-space point the camera looks at (a side panel shifts it). */
  middle(): { x: number; y: number }
  /** What to stay near, and how far from it one may go. */
  leash(): { centre: Vec; max: number } | null
  /** The ground under a client-space point, without asking the models. */
  ground(clientX: number, clientY: number): TravelHit | null
  /** The last hover was on a model: the best guess while a pick is late. */
  overModel(): boolean
  groundAt(x: number, z: number): number | null
  /** Where a ray crosses what is loaded: into its box, and level with its middle. */
  model(position: Vec, view: Vec): { entry: number; middle: number } | null
  /** True where the pivot was put on purpose, or a drag should look around. */
  keepsPivot(position: Vec, target: Vec): boolean
  /** Set the pose at once, ending any glide. */
  setPose(position: Vec, target: Vec): void
}

/**
 * grab: hold the map, or orbit when it starts on a model or the sky.
 * turn: around the middle of the view. pan: hold whatever it is. orbit: the
 * controls turn, around a pivot that makes sense.
 */
export type DragKind = 'grab' | 'turn' | 'pan' | 'orbit'

export interface MapDrag {
  /** True where a plain drag belongs to the map: no walk, tool or gizmo has it. */
  free(): boolean
  /**
   * A press that may become a drag. True when the controls must keep still;
   * `orbit` is called if it turns out to be theirs after all.
   */
  press(kind: DragKind, clientX: number, clientY: number, orbit?: () => void): boolean
  move(clientX: number, clientY: number): void
  release(): void
}

export function createMapDrag(host: MapDragHost): MapDrag {
  let kind: DragKind | null = null
  let handOver: (() => void) | undefined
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
  const raisedAt = (h: TravelHit | null): number =>
    (!h || h.model ? 0 : h.point.y - (host.groundAt(h.point.x, h.point.z) ?? h.point.y))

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
    } else if (grab.kind === 'ground' && eye.y - grab.point.y > 0.5) {
      // The same roof or street, at its own height.
      next = grabPlane(eye, ray, grab.point.y)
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
      held = { grab: grabAt(position, ray, hit, heightAt(position), raisedAt(hit)), eye: position, view, distance, at: position }
    }
    const { grab, eye, view, distance } = held
    const ray = host.rayDirection(last.x, last.y)
    let next = eyeForGrab(grab, eye, ray, view)
    // Uphill the ground lifts the camera (the shared floor): keep that lift, and
    // the hold with it, since from higher up the same ray reaches further.
    if (eye.y >= (host.groundAt(eye.x, eye.z) ?? eye.y)) {
      for (let i = 0; i < 3; i++) {
        const ground = host.groundAt(next.x, next.z)
        const y = Math.max(eye.y, (ground ?? -Infinity) + FLOOR_M)
        if (grab.kind !== 'ground' || Math.abs(y - next.y) < 0.01) break
        next = eyeForGrab(grab, { ...eye, y }, ray, view)
      }
      const ground = host.groundAt(next.x, next.z)
      if (ground !== null) next.y = Math.max(next.y, ground + FLOOR_M)
    }
    const leash = host.leash()
    if (leash) next = tether(host.heldAt(), next, leash.centre, leash.max)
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

  /** Put the pivot on what the middle of the view shows; indoors, leave it. */
  function seatTurn(): void {
    const { position, view, distance } = look()
    if (host.keepsPivot(position, position) || distance < LOOK_AROUND_M) return
    const seen = hit ? dot(sub(hit.point, position), view) : null
    // Set even when it is there already: what was still gliding stops here.
    host.setPose(position, ahead(position, view, turnDistance(seen !== null && seen > 0 ? seen : null, heightAt(position))))
  }

  /** The press has moved and what it took hold of is known. */
  function begin(from: { x: number; y: number }): void {
    if (kind === 'grab' && hit && !hit.model) kind = 'pan'
    if (kind === 'pan') { pan(from); return }
    if (hit === undefined && kind !== 'orbit') return
    if (kind === 'turn') seatTurn()
    else seat()
    const orbit = handOver
    release()
    orbit?.()
  }

  function rayDepth(position: Vec, view: Vec): number | null {
    const point = rayToGround(position, view, 30_000, host.groundAt)
    return point && dot(sub(point, position), view)
  }

  function release(): void {
    kind = null
    handOver = undefined
    held = null
    waiting = false
    press++
    if (timer) clearTimeout(timer)
    timer = null
  }

  return {
    free: () => host.active() && host.free(),
    press(next, x, y, orbit) {
      release()
      if (!host.active()) return false
      kind = next
      handOver = orbit
      start = last = { x, y }
      hit = undefined
      if (kind === 'orbit') return false
      const mine = press
      const at = kind === 'turn' ? host.middle() : start
      const settle = (h: TravelHit | null): void => {
        if (mine !== press || hit !== undefined) return
        hit = h
        if (last !== start) begin(start)
      }
      const guess = (): void => settle(kind === 'grab' && host.overModel() ? null : host.ground(at.x, at.y))
      timer = setTimeout(guess, kind === 'grab' ? GRAB_WAIT_MS : PICK_WAIT_MS)
      host.pick(at.x, at.y).then(settle, guess)
      return true
    },
    move(x, y) {
      if (!kind) return
      if (last === start && Math.hypot(x - start.x, y - start.y) < DRAG_PX) return
      const from = last
      last = { x, y }
      begin(from)
    },
    release,
  }
}
