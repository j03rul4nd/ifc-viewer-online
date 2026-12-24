// ─── Which walls a photo sees ────────────────────────────────────────────────
// Pure. Rays over the plan, inside the field of the photo: each one stops at
// the first line it meets, and it goes through glass. "It is seen" is only said
// of a photo that somebody put on the plan, and only of what is still inside the
// field, with nothing before it, after moving the photo by all it may be off.

import type { Plan } from './plan'
import type { PlanPoint } from './types'

/** Farther than this nobody sees how a wall was built. */
export const FAR_M = 30
/** Without a direction, what is said is only that it was taken next to it. */
export const NEAR_M = 8
/** Rays that have to meet it, of one each degree or closer. */
const ENOUGH = 3
/** You see through it, and it is seen too. A door is not one: nobody knows if it was open. */
const GLASS = /^IFCWINDOW/

export interface Eye {
  at: PlanPoint
  /** Clockwise from the y of the project; null when nobody knows where it looked. */
  deg: number | null
  /** Degrees across. */
  field: number
  margin: { metres: number | null; degrees: number | null }
  byHand: boolean
}
export type Sight = 'seen' | 'towards' | 'near'

const RAD = Math.PI / 180

/** Of each element met, the metres to its nearest point met. */
function look(plan: Plan, x: number, y: number, deg: number, field: number, near: Uint32Array): Map<number, number> {
  const n = Math.max(8, Math.ceil(field)), hits = new Map<number, { n: number; d: number }>(), L = plan.lines
  for (let r = 0; r <= n; r++) {
    const a = (deg - field / 2 + (field * r) / n) * RAD, dx = Math.sin(a), dy = Math.cos(a), met: Array<[number, number]> = []
    let stop = FAR_M
    for (const i of near) {
      const ax = L[i * 4] - x, ay = L[i * 4 + 1] - y, ex = L[i * 4 + 2] - L[i * 4], ey = L[i * 4 + 3] - L[i * 4 + 1], den = dx * ey - dy * ex
      if (Math.abs(den) < 1e-9) continue
      const t = (ax * ey - ay * ex) / den, u = (ax * dy - ay * dx) / den
      if (t < 0.05 || t > stop || u < -1e-6 || u > 1 + 1e-6) continue
      met.push([t, plan.of[i]])
      if (!GLASS.test(plan.elements[plan.of[i]].c)) stop = t
    }
    const seen = new Set<number>()
    // What is as close as the one that stops the ray is a face of the same corner.
    for (const [t, e] of met) if (t <= stop + 0.002 && !seen.has(e)) { seen.add(e); const h = hits.get(e); if (h) { h.n++; h.d = Math.min(h.d, t) } else hits.set(e, { n: 1, d: t }) }
  }
  return new Map([...hits].filter(([, h]) => h.n >= ENOUGH).map(([e, h]) => [e, h.d]))
}

const toSegment = (x: number, y: number, x1: number, y1: number, x2: number, y2: number): number => {
  const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / l)) : 0
  return Math.hypot(x - x1 - t * dx, y - y1 - t * dy)
}

/** By GlobalId, what can be said of each element of the plan and the metres to it. */
export function sightOf(plan: Plan, eye: Eye): Map<string, { sight: Sight; metres: number }> {
  const out = new Map<string, { sight: Sight; metres: number }>()
  if (plan.cut === null) return out
  const x = eye.at.x - plan.origin[0], y = eye.at.y - plan.origin[1], L = plan.lines, reach = eye.deg === null ? NEAR_M : FAR_M + (eye.margin.metres ?? 0) * 1.5
  const near = Uint32Array.from({ length: plan.of.length }, (_, i) => i).filter((i) => toSegment(x, y, L[i * 4], L[i * 4 + 1], L[i * 4 + 2], L[i * 4 + 3]) <= reach)
  const put = (e: number, sight: Sight, metres: number): void => { const g = plan.elements[e].g, was = g && out.get(g); if (g && (!was || metres < was.metres)) out.set(g, { sight, metres }) }
  if (eye.deg === null) {
    for (const i of near) put(plan.of[i], 'near', toSegment(x, y, L[i * 4], L[i * 4 + 1], L[i * 4 + 2], L[i * 4 + 3]))
    return out
  }
  const own = look(plan, x, y, eye.deg, eye.field, near)
  let sure: Set<number> | null = null
  if (eye.byHand && eye.margin.metres !== null && eye.margin.degrees !== null) {
    sure = new Set(own.keys())
    const m = eye.margin.metres
    for (const [dx, dy] of [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]]) for (const d of [-eye.margin.degrees, 0, eye.margin.degrees]) {
      if (!sure.size) break
      if (!dx && !dy && !d) continue
      const got = look(plan, x + dx, y + dy, eye.deg + d, eye.field, near)
      for (const e of sure) if (!got.has(e)) sure.delete(e)
    }
  }
  for (const [e, metres] of own) put(e, sure?.has(e) ? 'seen' : 'towards', metres)
  return out
}
