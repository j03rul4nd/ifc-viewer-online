// ─── under-pose ───────────────────────────────────────────────────────────────
// Where to look from under the street, and how to get there. PURE, scene metres, y up.

export interface P { x: number; y: number; z: number }
export interface Pose { eye: P; aim: P }

const mix = (a: number, b: number, k: number): number => a + (b - a) * k
export const ease = (k: number): number => { const t = Math.max(0, Math.min(1, k)); return t * t * t * (t * (t * 6 - 15) + 10) }

/**
 * Beside a station and a little over its platforms, under the street whenever there
 * is room for it, on the side the camera already is: going down does not turn anybody round.
 */
export function stationPose(o: { at: P; streetY: number; along: { x: number; z: number }; halfLengthM: number; from: P; /** The floor over the platforms, metres above them. */ ceilingM?: number }): Pose {
  const reach = Math.max(44, Math.min(82, o.halfLengthM * 1.05)), l = Math.hypot(o.along.x, o.along.z) || 1, ux = o.along.x / l, uz = o.along.z / l
  let best = { x: ux, z: uz }, d = -Infinity
  for (const u of [1, -1]) for (const v of [1, -1]) {
    // A third off the platforms: their length is seen, and so is how they lie side by side.
    const x = u * ux * 0.8 - v * uz * 0.6, z = u * uz * 0.8 + v * ux * 0.6
    const near = x * (o.from.x - o.at.x) + z * (o.from.z - o.at.z)
    if (near > d) { d = near; best = { x, z } }
  }
  const room = o.streetY - o.at.y, high = Math.max(3.5, Math.min(15, room - 3.5))
  // In a shallow station that is inside the hall over the platforms, looking through its floor: stay under it.
  const c = o.ceilingM, up = c !== undefined && c > 3.4 && high > c - 1.4 && high < c + 4 ? Math.max(2.4, c - 1.4) : high
  const aim = { x: o.at.x + best.x * reach * 0.16, y: o.at.y + 1.6, z: o.at.z + best.z * reach * 0.16 }
  return { eye: { x: o.at.x + best.x * reach, y: o.at.y + up, z: o.at.z + best.z * reach }, aim }
}

/** Beside a train, from its front quarter. */
export function trainPose(o: { at: P; ahead: { x: number; z: number }; from: P }): Pose {
  const l = Math.hypot(o.ahead.x, o.ahead.z) || 1, ux = o.ahead.x / l, uz = o.ahead.z / l
  const side = (o.from.x - o.at.x) * -uz + (o.from.z - o.at.z) * ux < 0 ? -1 : 1
  return { eye: { x: o.at.x + ux * 46 - uz * side * 17, y: o.at.y + 9, z: o.at.z + uz * 46 + ux * side * 17 }, aim: { x: o.at.x + ux * 4, y: o.at.y + 1.5, z: o.at.z + uz * 4 } }
}

/**
 * One smooth move. The eye goes round its aim rather than through it, and the
 * height is taken a little later than the way: one arrives over the place first,
 * then sinks into it (and leaves the other way round).
 */
export function between(a: Pose, b: Pose, k: number): Pose {
  const flat = ease(k), down = b.eye.y < a.eye.y, tall = ease(down ? Math.max(0, (k - 0.12) / 0.88) : Math.min(1, k / 0.88))
  const aim = { x: mix(a.aim.x, b.aim.x, flat), y: mix(a.aim.y, b.aim.y, tall), z: mix(a.aim.z, b.aim.z, flat) }
  const pa = Math.atan2(a.eye.z - a.aim.z, a.eye.x - a.aim.x), pb = Math.atan2(b.eye.z - b.aim.z, b.eye.x - b.aim.x)
  let turn = pb - pa
  while (turn > Math.PI) turn -= 2 * Math.PI
  while (turn < -Math.PI) turn += 2 * Math.PI
  const ra = Math.hypot(a.eye.x - a.aim.x, a.eye.z - a.aim.z), rb = Math.hypot(b.eye.x - b.aim.x, b.eye.z - b.aim.z), r = mix(ra, rb, flat), t = pa + turn * flat
  return { aim, eye: { x: aim.x + Math.cos(t) * r, y: mix(a.eye.y, b.eye.y, tall), z: aim.z + Math.sin(t) * r } }
}

export interface Label { id: string; x: number; y: number; w: number; h: number; rank: number }
/** Which labels are written: the first in rank wins, and nothing is written over anything else. */
export function roomFor(labels: ReadonlyArray<Label>): Set<string> {
  const kept: Label[] = []
  for (const l of [...labels].sort((a, b) => a.rank - b.rank)) if (!kept.some((k) => Math.abs(k.x - l.x) * 2 < k.w + l.w && Math.abs(k.y - l.y) * 2 < k.h + l.h)) kept.push(l)
  return new Set(kept.map((l) => l.id))
}
