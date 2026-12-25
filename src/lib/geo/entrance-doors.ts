// ─── entrance-doors ───────────────────────────────────────────────────────────
// WHERE THE DOOR OF A STATION IS IN THE BUILDING IT IS MAPPED IN.
//
// A mapper puts the node of an exit where they stood: inside the lobby, on the
// wall, sometimes at the head of the stairs at the back. The door is where the
// path from there meets the street, and that is looked for in this order:
//
//   path    a mapped path that starts at the mouth leaves the building here
//   stairs  the mapped stairs cross the wall here
//   wall    the nearest wall with open air before it (an estimate, and said so)
//
// A wall with another building behind it is a party wall: nobody walks out of it.
//
// Pure: plan metres, no scene.

export type V = { x: number; y: number }

export interface Door {
  /** On the wall, in the middle of the doorway. */
  at: V
  /** Outward normal of the wall, radians. */
  out: number
  /** Wall left and right of `at` before a corner, metres, looking out. */
  left: number
  right: number
  evidence: 'path' | 'stairs' | 'wall'
}

export function inRing(p: V, ring: ReadonlyArray<V>): boolean {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j]
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}

const segDist = (p: V, a: V, b: V): { d: number; t: number } => {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
  return { d: Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t), t }
}

/** Distance from a point to the outline of a ring. */
export function ringDist(p: V, ring: ReadonlyArray<V>): number {
  let d = Infinity
  for (let i = 0; i < ring.length; i++) d = Math.min(d, segDist(p, ring[i], ring[(i + 1) % ring.length]).d)
  return d
}

const covered = (p: V, rings: ReadonlyArray<ReadonlyArray<V>>): boolean => rings.some((r) => inRing(p, r))

/** A doorway in edge `i` of a ring near distance `s` along it, clear of its corners. */
function doorIn(ring: ReadonlyArray<V>, i: number, s: number, evidence: Door['evidence']): Door | null {
  const a = ring[i], b = ring[(i + 1) % ring.length], len = Math.hypot(b.x - a.x, b.y - a.y)
  if (len < 1.5) return null
  const dx = (b.x - a.x) / len, dy = (b.y - a.y) / len, m = Math.min(0.95, len / 2)
  const u = Math.max(m, Math.min(len - m, s)), at = { x: a.x + dx * u, y: a.y + dy * u }
  const side = inRing({ x: at.x - dy * 0.2, y: at.y + dx * 0.2 }, ring) ? -1 : 1
  const out = Math.atan2(dx * side, -dy * side)
  // Looking out along the normal, the wall's own direction is on the right when side is +1.
  return { at, out, left: side > 0 ? u : len - u, right: side > 0 ? len - u : u, evidence }
}

/** First place where a line steps out of every building, walked from its start. */
function leaves(line: ReadonlyArray<V>, rings: ReadonlyArray<ReadonlyArray<V>>, evidence: Door['evidence']): { door: Door; walked: number } | null {
  let walked = 0
  for (let k = 1; k < line.length; k++) {
    const p = line[k - 1], q = line[k], dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy)
    if (l < 1e-6) continue
    const cuts: Array<{ t: number; ring: ReadonlyArray<V>; i: number; s: number }> = []
    for (const ring of rings) for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], ex = b.x - a.x, ey = b.y - a.y
      const den = dx * ey - dy * ex
      if (Math.abs(den) < 1e-9) continue
      const t = ((a.x - p.x) * ey - (a.y - p.y) * ex) / den, u = ((a.x - p.x) * dy - (a.y - p.y) * dx) / den
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) cuts.push({ t, ring, i, s: u * Math.hypot(ex, ey) })
    }
    cuts.sort((a, b) => a.t - b.t)
    for (const c of cuts) {
      const beyond = { x: p.x + dx * c.t + (dx / l) * 0.25, y: p.y + dy * c.t + (dy / l) * 0.25 }
      if (covered(beyond, rings)) continue
      const door = doorIn(c.ring, c.i, c.s, evidence)
      if (door && clearOutside(door, rings)) return { door, walked: walked + l * c.t }
    }
    walked += l
  }
  return null
}

const clearOutside = (d: Door, rings: ReadonlyArray<ReadonlyArray<V>>): boolean =>
  [0.4, 1.3].every((r) => !covered({ x: d.at.x + Math.cos(d.out) * r, y: d.at.y + Math.sin(d.out) * r }, rings))

export interface DoorQuery {
  /** The mapped point: inside a building or on its outline. */
  from: V
  /** Mapped paths that lead away from it on the surface. */
  approaches: ReadonlyArray<ReadonlyArray<V>>
  /** Which way the stairs behind the door go down, when they are mapped. */
  down?: V
  buildings: ReadonlyArray<ReadonlyArray<V>>
  /** Where people walk outside: the wall that faces it is the likelier one. */
  street?: (p: V) => number
  reach: number
}

/** On the outline: this near to it, metres. */
export const ON_WALL_M = 0.6

export function findDoor(q: DoorQuery): Door | null {
  const { from, buildings: rings } = q
  const on = rings.filter((r) => ringDist(from, r) < ON_WALL_M)
  if (on.length > 0) {
    // On the wall itself: the only question is which of the walls that meet
    // here, and paths and stairs both say it.
    let best: { door: Door; score: number } | null = null
    for (const ring of on) for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], h = segDist(from, a, b)
      if (h.d > ON_WALL_M) continue
      const door = doorIn(ring, i, h.t * Math.hypot(b.x - a.x, b.y - a.y), 'wall')
      if (!door || !clearOutside(door, rings)) continue
      const nx = Math.cos(door.out), ny = Math.sin(door.out)
      let score = -h.d - Math.hypot(door.at.x - from.x, door.at.y - from.y) * 0.3
      let said = false
      for (const line of q.approaches) {
        const p = line.find((v) => Math.hypot(v.x - from.x, v.y - from.y) > 1.2)
        if (!p) continue
        const l = Math.hypot(p.x - from.x, p.y - from.y)
        score += (((p.x - from.x) * nx + (p.y - from.y) * ny) / l) / q.approaches.length; said = true
      }
      if (q.down) { const l = Math.hypot(q.down.x, q.down.y) || 1; score -= 1.4 * (q.down.x * nx + q.down.y * ny) / l; said = true }
      if (said) door.evidence = q.down ? 'stairs' : 'path'
      if (!best || score > best.score) best = { door, score }
    }
    if (best) return best.door
  }
  let best: { door: Door; walked: number } | null = null
  for (const line of q.approaches) {
    const got = leaves(line, rings, 'path')
    if (got && (!best || got.walked < best.walked)) best = got
  }
  if (best && best.walked < 30) return best.door
  if (q.down) {
    // Out along the stairs, away from their foot.
    const l = Math.hypot(q.down.x, q.down.y) || 1
    const got = leaves([from, { x: from.x - (q.down.x / l) * q.reach, y: from.y - (q.down.y / l) * q.reach }], rings, 'stairs')
    if (got && got.walked < q.reach) return got.door
  }
  let near: { door: Door; cost: number } | null = null
  for (const ring of rings) for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], h = segDist(from, a, b)
    if (h.d > q.reach || (near && h.d >= near.cost)) continue
    const door = doorIn(ring, i, h.t * Math.hypot(b.x - a.x, b.y - a.y), 'wall')
    if (!door || !clearOutside(door, rings)) continue
    const out = { x: door.at.x + Math.cos(door.out) * 1.5, y: door.at.y + Math.sin(door.out) * 1.5 }
    const cost = Math.hypot(door.at.x - from.x, door.at.y - from.y) + 0.35 * Math.min(12, q.street?.(out) ?? 0)
    if (!near || cost < near.cost) near = { door, cost }
  }
  return near?.door ?? null
}

/** The box round a small building: centre, heading of its long side, sizes. Null when it is no box. */
export function boxOf(ring: ReadonlyArray<V>): { at: V; yaw: number; l: number; w: number } | null {
  let best: { at: V; yaw: number; l: number; w: number } | null = null
  let area = 0
  for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; area += a.x * b.y - b.x * a.y }
  area = Math.abs(area) / 2
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], yaw = Math.atan2(b.y - a.y, b.x - a.x), c = Math.cos(yaw), s = Math.sin(yaw)
    if (Math.hypot(b.x - a.x, b.y - a.y) < 0.8) continue
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const p of ring) { const u = p.x * c + p.y * s, v = -p.x * s + p.y * c; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v) }
    const l = x1 - x0, w = y1 - y0
    if (best && l * w >= best.l * best.w) continue
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
    best = { at: { x: cx * c - cy * s, y: cx * s + cy * c }, yaw: l >= w ? yaw : yaw + Math.PI / 2, l: Math.max(l, w), w: Math.min(l, w) }
  }
  return best && area > best.l * best.w * 0.72 ? best : null
}
