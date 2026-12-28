/**
 * Dragging on the map: the geometry of taking hold of the ground, of choosing
 * what an orbit turns around, and of the floor nobody goes through.
 *
 * A left-drag holds what it started on, as in Google Earth: a ray through the
 * cursor meets a level plane at the grabbed height, and the camera moves by the
 * difference (EnvironmentControls in 3DTilesRendererJS, pan3D in Cesium). Both
 * stop the ray dead at a shallow angle, so the hand meets a wall there; here the
 * reach goes on past it, ever more slowly. A turn goes around what the middle of
 * the view shows. Let go while moving and the map coasts to a stop.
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
/** A pivot nearer than this is there to look around from (a 360 photo has it at
 * 10 cm), and the camera stays where it is. */
export const LOOK_AROUND_M = 0.2
/** So nothing else may leave the pivot nearer than this. */
export const NEAR_PIVOT_M = 0.5
/** Pointer travel that turns a press into a drag. */
const DRAG_PX = 3
/** A drag waits this long to learn what it took hold of. */
const PICK_WAIT_MS = 90
/** Longer where the answer decides between moving the map and turning the model. */
const GRAB_WAIT_MS = 250

const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })
const dot = (a: Vec, b: Vec): number => a.x * b.x + a.y * b.y + a.z * b.z
const length = (a: Vec): number => Math.hypot(a.x, a.y, a.z)

/** How long the map takes to come to a stop after it is let go. */
const GLIDE_MS = 800
/** Only the end of a drag says how fast the hand was going. */
const FLICK_MS = 100
/** On a slow device two moves are further apart than that, and still a push. */
const SLOW_FLICK_MS = 250
/** A hand that has been still this long lets go of a map at rest. */
const STILL_MS = 80
/** Slower than this, in pixels a second, is putting the map down, not a push. */
const PUSH_PX = 100
/** A stalled page goes on from where it was instead of jumping ahead. */
const MAX_FRAME_MS = 100

/** One moment of a drag: where the pointer and the camera were. */
export interface DragSample { t: number; x: number; y: number; eye: Vec }

/**
 * Velocity of the camera, per second, when the hand lets go at `t`; null when it
 * was still. No faster than `max`: near the horizon a pixel is a hundred metres.
 */
export function flickVelocity(samples: readonly DragSample[], t: number, max: number): Vec | null {
  const last = samples[samples.length - 1]
  if (!last || t - last.t > STILL_MS) return null
  let first = samples.find((s) => last.t - s.t <= FLICK_MS)!
  const previous = samples[samples.length - 2]
  if (first === last && previous && last.t - previous.t <= SLOW_FLICK_MS) first = previous
  const dt = (last.t - first.t) / 1000
  // Two events in one millisecond are not a speed.
  if (dt < 0.015 || Math.hypot(last.x - first.x, last.y - first.y) / dt < PUSH_PX) return null
  const d = sub(last.eye, first.eye)
  const speed = length(d) / dt
  if (speed < 1e-6) return null
  const k = Math.min(1, max / speed) / dt
  return { x: d.x * k, y: d.y * k, z: d.z * k }
}

/** Seconds' worth of the first speed covered after `ms`: it starts at that
 * speed, slows down evenly and stops dead on GLIDE_MS. */
export function glideReach(ms: number): number {
  const left = 1 - Math.min(1, Math.max(0, ms / GLIDE_MS))
  return (GLIDE_MS / 3000) * (1 - left ** 3)
}

/** A double-click goes half of the way there. */
const FLY_SHARE = 0.5
const FLY_MS = 700

/** Slow to start and slow to arrive, from 0 to 1. */
export const ease = (k: number): number => {
  const t = Math.min(1, Math.max(0, k))
  return t * t * (3 - 2 * t)
}

const TURN_MS = 700
/** Seen from above, the map is at least this far down: a plan of one paving stone is none. */
const ABOVE_M = 60

/** Which way the view looks, in radians clockwise from `north` (its scene direction). */
export const headingOf = (azimuth: number, north: { x: number; z: number }): number => wrapAngle(azimuthOfNorth(north) - azimuth)
/** The azimuth of a view that looks north. */
export const azimuthOfNorth = (north: { x: number; z: number }): number => Math.atan2(-north.x, -north.z)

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

// ── Two fingers ─────────────────────────────────────────────────────────────

type Px = { x: number; y: number }

/** Two fingers as one hand: its middle, how far apart they are and which way they lie. */
export interface Fingers { x: number; y: number; spread: number; angle: number }

export const fingersAt = (a: Px, b: Px): Fingers => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
  spread: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
  angle: Math.atan2(b.y - a.y, b.x - a.x),
})

/** An angle from -PI to PI: the short way round. */
export const wrapAngle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a))

/** Travel that tells a tilt from a pinch. */
const DECIDE_PX = 8
/** One finger that has gone this far alone, with the other still, is a pinch. */
const ALONE_PX = 24
/** Fingers never spread along a perfect line: this much of a twist, along its arc, is not one. */
const TWIST_PX = 8
/** A pivot nearer than this is the ground in front of someone standing on it. */
export const AT_YOUR_FEET_M = 15
/** Radians of tilt per pixel: a third of a phone goes from above to the horizon. */
const TILT_PER_PX = 0.006
/** From nearer than this a pinch goes on through a roof or a wall, like the wheel. */
const THROUGH_M = 5

/**
 * What two fingers are doing, from how far each has gone since both were down:
 * up or down side by side tilts, anything else is a pinch. Null: too soon to say.
 */
export function twoFingerMode(a: Px, b: Px): 'tilt' | 'pinch' | null {
  const da = Math.hypot(a.x, a.y)
  const db = Math.hypot(b.x, b.y)
  if (Math.max(da, db) < DECIDE_PX) return null
  if (Math.min(da, db) < DECIDE_PX / 2) return Math.max(da, db) < ALONE_PX ? null : 'pinch'
  const upright = (d: Px): boolean => Math.abs(d.y) > Math.abs(d.x) * 1.7
  const together = Math.min(da, db) > Math.max(da, db) * 0.4
  return upright(a) && upright(b) && a.y * b.y > 0 && together ? 'tilt' : 'pinch'
}

/** `v` turned around the vertical by `angle`, the way the azimuth grows. */
export function turned(v: Vec, angle: number): Vec {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return { x: v.x * c + v.z * s, y: v.y, z: v.z * c - v.x * s }
}

/** Unit vector from a pivot to a camera at these angles, as camera-controls has them. */
export const outwards = (azimuth: number, polar: number): Vec => ({
  x: Math.sin(polar) * Math.sin(azimuth), y: Math.cos(polar), z: Math.sin(polar) * Math.cos(azimuth),
})

/**
 * Where the camera stands so that `point` is under the middle of two fingers that
 * are now `scale` times as far apart as when it stood at `eye`. The ground is
 * approached by height, so that moving both fingers slides it level; `floor` is
 * the lowest it may stand, and from there it goes on along the street.
 */
export function eyeForPinch(kind: 'ground' | 'facade', point: Vec, eye: Vec, ray: Vec, scale: number, floor: number): Vec {
  if (kind === 'ground') {
    const wanted = (eye.y - point.y) / scale
    const h = Math.max(floor - point.y, wanted)
    const at = onPlane({ x: 0, y: h, z: 0 }, ray, 0, grazingAt(h))
    const k = Math.min(1, wanted / h)
    return { x: point.x - at.x * k, y: point.y + h, z: point.z - at.z * k }
  }
  const from = length(sub(point, eye))
  const left = from - (1 - 1 / scale) * Math.max(from, THROUGH_M)
  return { x: point.x - ray.x * left, y: point.y - ray.y * left, z: point.z - ray.z * left }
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
  Math.max(NEAR_PIVOT_M, Math.min(seen ?? Infinity, Math.max(12, height * 8)))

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

/** A section plane: what lies behind it, against its normal, is not drawn. */
export interface Cut { point: Vec; normal: Vec }

/**
 * The lowest a camera may stand at a point of the ground. Where a section has cut
 * the ground away there is none: one goes down in front of the cut, as far as the
 * models do, to look at it straight.
 */
export function openGround(ground: number, x: number, z: number, cuts: ReadonlyArray<Cut>, modelsBottom: number): number {
  const gone = cuts.some((c) => (x - c.point.x) * c.normal.x + (ground - c.point.y) * c.normal.y + (z - c.point.z) * c.normal.z < 0)
  return gone && modelsBottom < ground ? modelsBottom : ground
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
  /** Turn the camera as an orbit would for this much of a drag, in pixels. */
  orbitBy(dx: number, dy: number): void
  /** Tell the rest of the viewer the camera moves, when no pointer says so. */
  moving(): void
  reducedMotion(): boolean
  /** Straight from above, and as near to the horizon as an orbit may look. */
  polarLimits(): { min: number; max: number }
  requestFrame(cb: (now: number) => void): number
  cancelFrame(id: number): void
}

/**
 * grab: hold the map, or orbit when it starts on a model or the sky.
 * turn: around the middle of the view. pan: hold whatever it is. orbit: the
 * controls turn, around a pivot that makes sense.
 */
export type DragKind = 'grab' | 'turn' | 'pan' | 'orbit'

export interface MapDrag {
  /** True where a plain drag belongs to the map: no walk, tool, gizmo or 360 photo has it. */
  free(): boolean
  /**
   * A press that may become a drag. True when the controls must keep still;
   * `orbit` is called if it turns out to be theirs after all.
   */
  press(kind: DragKind, clientX: number, clientY: number, orbit?: () => void): boolean
  /** `at` is when the hand moved, from the event: a busy page hears it late. */
  move(clientX: number, clientY: number, at?: number): void
  /** With `at`, the hand let go then and the map may coast; without, it was cut short. */
  release(at?: number): void
  /** Two fingers are down: pinch, twist and slide, or tilt. */
  pinch(a: Px, b: Px): void
  pinchMove(a: Px, b: Px): void
  /**
   * A double-click: fly half of the way to what is there, looking the same way,
   * so that it stays under the cursor. On a model nothing moves and the answer
   * is what was hit.
   */
  fly(clientX: number, clientY: number): Promise<TravelHit | null>
  /**
   * Turn and tilt around the middle of the view, by these radians. `start` for
   * the first of a run: the ones that follow go around the same point.
   */
  turnBy(azimuth: number, polar: number, start: boolean): void
  /**
   * Turn, or tilt, around the middle of the view in a short eased move. Null
   * leaves that angle as it is.
   */
  turnTo(azimuth: number | null, polar: number | null): void
  /** Any press, wheel or key: whatever moves by itself stops where it is. */
  stop(): void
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
  let samples: DragSample[] = []
  /** Where the hand has been while the pick was still out. */
  let early: { t: number; x: number; y: number }[] = []
  /** What to take for granted when the pick is late. */
  let guess: () => TravelHit | null = () => null
  /** The frame asked for by a camera that moves by itself. */
  let frame = 0
  /** Two fingers, from where they came down. `go` moves the camera, once it is clear what they do. */
  let pair: { a: Px; b: Px; now: [Px, Px]; go: ((f: Fingers) => void) | null } | null = null
  /** Counts what the hand does, so that a late answer does not move the camera. */
  let inputs = 0

  const look = (): { position: Vec; view: Vec; distance: number } => {
    const { position, target } = host.getPose()
    const d = sub(target, position)
    const distance = length(d) || 1
    return { position, view: { x: d.x / distance, y: d.y / distance, z: d.z / distance }, distance }
  }
  const ahead = (p: Vec, view: Vec, d: number): Vec => ({ x: p.x + view.x * d, y: p.y + view.y * d, z: p.z + view.z * d })
  /** Inside a 360 photo: the map behind it is not what the hand is on. */
  const lookingAround = (): boolean => look().distance < LOOK_AROUND_M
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
    const aboveGround = eye.y >= (host.groundAt(eye.x, eye.z) ?? eye.y)
    // Uphill the ground lifts the camera (the shared floor): keep that lift, and
    // the hold with it, since from higher up the same ray reaches further.
    if (aboveGround) {
      for (let i = 0; i < 3; i++) {
        const ground = host.groundAt(next.x, next.z)
        const y = Math.max(eye.y, (ground ?? -Infinity) + FLOOR_M)
        if (grab.kind !== 'ground' || Math.abs(y - next.y) < 0.01) break
        next = eyeForGrab(grab, { ...eye, y }, ray, view)
      }
    }
    place(next, view, distance, aboveGround)
    held.at = host.heldAt()
  }

  /** Stand at `p`: over the ground, if we were, and within reach of the project. */
  function place(p: Vec, view: Vec, distance: number, aboveGround: boolean): void {
    let next = p
    const leash = host.leash()
    if (leash) next = tether(host.heldAt(), next, leash.centre, leash.max)
    const ground = aboveGround ? host.groundAt(next.x, next.z) : null
    if (ground !== null) next = { ...next, y: Math.max(next.y, ground + FLOOR_M) }
    host.setPose(next, ahead(next, view, distance))
  }

  function stop(): void {
    inputs++
    if (frame) host.cancelFrame(frame)
    frame = 0
  }

  /**
   * Move the camera by itself for `ms`, and then ask for no more frames, so the
   * renderer can sleep. It gives way to anything else that moves the camera.
   */
  function animate(ms: number, pose: (ms: number) => { eye: Vec; view: Vec; distance: number }): void {
    stop()
    const from = host.heldAt()
    const aboveGround = from.y >= (host.groundAt(from.x, from.z) ?? from.y)
    const show = (t: number): void => {
      const { eye, view, distance } = pose(t)
      place(eye, view, distance, aboveGround)
      host.moving()
    }
    if (host.reducedMotion()) { show(ms); return }
    let elapsed = 0
    let before: number | null = null
    let at = from
    const step = (now: number): void => {
      frame = 0
      if (length(sub(host.heldAt(), at)) > Math.max(0.02, heightAt(at) * 0.01)) return
      elapsed += before === null ? 16 : Math.min(MAX_FRAME_MS, Math.max(0, now - before))
      before = now
      show(Math.min(ms, elapsed))
      at = host.heldAt()
      if (elapsed < ms) frame = host.requestFrame(step)
    }
    frame = host.requestFrame(step)
  }

  /** The camera as the controls have it, and the angles it looks from. */
  function stance(): { eye: Vec; view: Vec; distance: number; azimuth: number; polar: number } {
    const { view, distance } = look()
    return { eye: host.heldAt(), view, distance, azimuth: Math.atan2(-view.x, -view.z), polar: Math.acos(Math.max(-1, Math.min(1, -view.y))) }
  }

  /** Look at `pivot` from these angles, no lower than the ground allows. */
  function standAround(pivot: Vec, radius: number, azimuth: number, polar: number): { eye: Vec; view: Vec; distance: number } {
    const { min, max } = host.polarLimits()
    const wanted = Math.min(max, Math.max(min, polar))
    const clear = Math.max(min, clearPolar(pivot, radius, azimuth, wanted, host.groundAt) ?? wanted)
    // Down in the street there is no lower to go: the eyes are raised instead.
    const back = outwards(azimuth, radius < AT_YOUR_FEET_M ? wanted : clear)
    return { eye: ahead(pivot, outwards(azimuth, clear), radius), view: { x: -back.x, y: -back.y, z: -back.z }, distance: radius }
  }

  /** How far ahead the middle of the view meets something, as far as a turn may reach. */
  function middleDistance(eye: Vec, view: Vec, distance: number): number {
    if (distance < LOOK_AROUND_M || host.keepsPivot(eye, eye)) return distance
    const at = host.middle()
    const ground = host.ground(at.x, at.y)
    const model = host.model(eye, view)
    let seen = ground && dot(sub(ground.point, eye), view)
    if (model && model.entry < (seen ?? Infinity)) seen = model.middle
    return turnDistance(seen !== null && seen > 0 ? seen : null, heightAt(eye))
  }

  let turning: { pivot: Vec; radius: number; azimuth: number; polar: number; aboveGround: boolean; at: Vec } | null = null
  function turnBy(azimuth: number, polar: number, start: boolean): void {
    if (!host.active()) return
    // A wheel notch goes first: the turn takes over where it arrives.
    if (host.gliding() > Math.max(0.02, heightAt(host.heldAt()) * 0.01)) { turning = null; return }
    if (start || !turning) {
      const s = stance()
      const radius = middleDistance(s.eye, s.view, s.distance)
      turning = {
        pivot: ahead(s.eye, s.view, radius), radius, azimuth: s.azimuth, polar: s.polar,
        aboveGround: s.eye.y >= (host.groundAt(s.eye.x, s.eye.z) ?? s.eye.y), at: s.eye,
      }
    }
    const t = turning
    // The movement keys have carried the camera on: the pivot goes with it.
    const gone = sub(host.heldAt(), t.at)
    t.pivot = { x: t.pivot.x + gone.x, y: t.pivot.y + gone.y, z: t.pivot.z + gone.z }
    const { min, max } = host.polarLimits()
    t.azimuth += azimuth
    t.polar = Math.min(max, Math.max(min, t.polar + polar))
    const to = standAround(t.pivot, t.radius, t.azimuth, t.polar)
    place(to.eye, to.view, to.distance, t.aboveGround)
    t.at = host.heldAt()
  }

  function turnTo(azimuth: number | null, polar: number | null): void {
    if (!host.active()) return
    const s = stance()
    const radius = middleDistance(s.eye, s.view, s.distance)
    const pivot = ahead(s.eye, s.view, radius)
    const turn = azimuth === null ? 0 : wrapAngle(azimuth - s.azimuth)
    const tilt = polar === null ? 0 : polar - s.polar
    const away = tilt < 0 && radius >= LOOK_AROUND_M ? Math.max(radius, ABOVE_M) : radius
    animate(TURN_MS, (ms) => {
      const k = ease(ms / TURN_MS)
      return standAround(pivot, radius + (away - radius) * k, s.azimuth + turn * k, s.polar + tilt * k)
    })
  }

  /** Two fingers up or down: tilt around the middle of the view. */
  function startTilt(from: Fingers): (f: Fingers) => void {
    const s = stance()
    const radius = middleDistance(s.eye, s.view, s.distance)
    const pivot = ahead(s.eye, s.view, radius)
    return (f) => {
      const to = standAround(pivot, radius, s.azimuth, s.polar + (from.y - f.y) * TILT_PER_PX)
      place(to.eye, to.view, to.distance, true)
    }
  }

  /** Two fingers any other way: what was between them stays there. */
  function startPinch(from: Fingers, seen: TravelHit | null): (f: Fingers) => void {
    const s = stance()
    const height = heightAt(s.eye)
    const aboveGround = s.eye.y >= (host.groundAt(s.eye.x, s.eye.z) ?? s.eye.y)
    const ray = host.rayDirection(from.x, from.y)
    const raised = raisedAt(seen)
    let grab = grabAt(s.eye, ray, seen, height, raised)
    // A roof just below is gone through, not landed on.
    if (seen && grab.kind === 'ground' && raised > RAISED_M && s.eye.y - seen.point.y < THROUGH_M) grab = { kind: 'facade', point: seen.point }
    const kind = grab.kind === 'ground' ? 'ground' : 'facade'
    const point = grab.kind === 'slide' ? ahead(s.eye, ray, grab.depth) : grab.point
    const leash = host.leash()
    let twist = 0
    let twisting = false
    let angle = from.angle
    return (f) => {
      twist += wrapAngle(f.angle - angle)
      angle = f.angle
      if (!twisting && Math.abs(twist) * f.spread / 2 > TWIST_PX) { twisting = true; twist = 0 }
      const turn = twisting ? twist : 0
      // The picture may be a frame behind: turn its ray to where the view will be.
      const drawn = stance()
      const now = turned(host.rayDirection(f.x, f.y), s.azimuth + turn - drawn.azimuth)
      const here = host.heldAt()
      const floor = (host.groundAt(here.x, here.z) ?? -Infinity) + FLOOR_M
      const eye = eyeForPinch(kind, point, s.eye, now, f.spread / from.spread, aboveGround ? floor : -Infinity)
      // The sky has nothing to climb to.
      if (grab.kind === 'slide') eye.y = s.eye.y
      if (leash) eye.y = Math.min(eye.y, Math.max(s.eye.y, leash.centre.y + leash.max))
      const view = turned(s.view, turn)
      place(eye, view, Math.max(NEAR_PIVOT_M, dot(sub(point, eye), view)), aboveGround)
    }
  }

  function pinch(a: Px, b: Px): void {
    stop()
    release()
    if (!host.active()) return
    hit = undefined
    pair = { a, b, now: [a, b], go: null }
    const mine = press
    const f = fingersAt(a, b)
    const settle = (h: TravelHit | null): void => {
      if (mine !== press || hit !== undefined) return
      hit = h
      if (pair) pinchMove(...pair.now)
    }
    const guess = (): void => settle(host.ground(f.x, f.y))
    timer = setTimeout(guess, PICK_WAIT_MS)
    host.pick(f.x, f.y).then(settle, guess)
  }

  function pinchMove(a: Px, b: Px): void {
    if (!pair) return
    pair.now = [a, b]
    const f = fingersAt(a, b)
    if (!pair.go) {
      const mode = twoFingerMode({ x: a.x - pair.a.x, y: a.y - pair.a.y }, { x: b.x - pair.b.x, y: b.y - pair.b.y })
      if (!mode || hit === undefined) return
      // Off from where the fingers are now, so that deciding is not a jump.
      if (mode === 'tilt') pair.go = startTilt(f)
      else pair.go = startPinch(f, hit && { ...hit, point: beside(hit, f) })
    }
    pair.go(f)
  }

  /** What was hit between the fingers, moved to where they have gone meanwhile. */
  function beside(h: TravelHit, f: Fingers): Vec {
    const eye = host.heldAt()
    const { view } = look()
    const ray = host.rayDirection(f.x, f.y)
    if (!h.model && raisedAt(h) < RAISED_M) return rayToGround(eye, ray, 30_000, host.groundAt) ?? h.point
    return ahead(eye, ray, dot(sub(h.point, eye), view) / Math.max(0.05, dot(ray, view)))
  }

  async function fly(x: number, y: number): Promise<TravelHit | null> {
    stop()
    const mine = inputs
    const hit = await host.pick(x, y)
    if (hit?.model || !hit || mine !== inputs) return mine === inputs ? hit : null
    const { position: from, view } = look()
    const to = sub(hit.point, from)
    const depth = dot(to, view)
    animate(FLY_MS, (ms) => {
      const k = FLY_SHARE * ease(ms / FLY_MS)
      return { eye: ahead(from, to, k), view, distance: Math.max(NEAR_PIVOT_M, depth * (1 - k)) }
    })
    return null
  }

  /** The hand let go of the map at `t`: it goes on for a moment. */
  function coast(t: number): void {
    // With a tool in hand the view must stay where it was put.
    if (!held || waiting || !host.free() || host.reducedMotion()) return
    const { view, distance } = held
    const from = host.heldAt()
    const v = flickVelocity(samples, t, reachAt(heightAt(from)))
    if (!v) return
    animate(GLIDE_MS, (ms) => {
      const s = glideReach(ms)
      return { eye: { x: from.x + v.x * s, y: from.y + v.y * s, z: from.z + v.z * s }, view, distance }
    })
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
    if (d !== distance) host.setPose(position, ahead(position, view, Math.max(NEAR_PIVOT_M, d)))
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

  /**
   * A short drag is over before the pick has answered. Go by the guess, and move
   * as far as the hand did: a flick must not be lost on a slow device.
   */
  function settleLate(): void {
    if (hit !== undefined || kind === null || kind === 'orbit' || last === start) return
    hit = guess()
    if (kind === 'pan' || (hit && !hit.model && kind === 'grab')) {
      const moves = early
      for (const m of moves) {
        last = { x: m.x, y: m.y }
        pan(start)
        if (held && !waiting) samples.push({ ...m, eye: host.heldAt() })
      }
      return
    }
    if (kind === 'turn') seatTurn()
    else seat()
    host.orbitBy(last.x - start.x, last.y - start.y)
  }

  function release(at?: number): void {
    if (at !== undefined) { settleLate(); coast(at) }
    samples = []
    early = []
    pair = null
    kind = null
    handOver = undefined
    held = null
    waiting = false
    press++
    if (timer) clearTimeout(timer)
    timer = null
  }

  return {
    free: () => host.active() && host.free() && !lookingAround(),
    press(next, x, y, orbit) {
      stop()
      release()
      if (!host.active() || lookingAround()) return false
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
      guess = () => (kind === 'grab' && host.overModel() ? null : host.ground(at.x, at.y))
      const settleByGuess = (): void => { if (mine === press) settle(guess()) }
      timer = setTimeout(settleByGuess, kind === 'grab' ? GRAB_WAIT_MS : PICK_WAIT_MS)
      host.pick(at.x, at.y).then(settle, settleByGuess)
      return true
    },
    move(x, y, at = 0) {
      if (!kind) return
      if (last === start && Math.hypot(x - start.x, y - start.y) < DRAG_PX) return
      const from = last
      last = { x, y }
      if (hit === undefined) early.push({ t: at, x, y })
      begin(from)
      if (held && !waiting) {
        samples = samples.filter((s) => at - s.t <= SLOW_FLICK_MS)
        samples.push({ t: at, x, y, eye: host.heldAt() })
      }
    },
    release,
    pinch,
    pinchMove,
    fly,
    turnBy,
    turnTo,
    stop,
  }
}
