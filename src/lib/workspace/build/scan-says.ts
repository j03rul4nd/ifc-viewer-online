// A scan against what the plan of the works says of its day. Only walls and
// columns of the floor it is laid on: that is what a cut of a scan shows. One that
// is not in it was not there only if the floor was seen where it should be; if
// not, nobody knows. Pure. docs/JOB_IN_TIME.md, "The scan against the plan".

import type { Plan } from '../../evidence/plan'
import { against, Points, wallsOf } from '../../evidence/scan-against'
import type { Scanned } from '../../evidence/scan-between'

/** As between two scans: the floor seen this near of the line, along this much of it. */
const FLOOR_M = 0.3, ENOUGH = 0.5, STEP = 0.1
/** Of what stands on its line: so much of it is it, and with less than so little there is nothing. Between the two, nobody knows. */
const THERE_M = 0.08, SOME = 0.4, LITTLE = 0.1
/** GlobalIds. `early`: they stand, and by the plan it was not their turn yet. */
export interface ScanSays { shown: string[]; absent: string[]; unknown: string[]; early: string[]; /** Of this floor and with no day: they are not asked for. */ undated: number }

/** `stands`: by the plan of the works, on the day of the scan; null, it does not say. `scanned`: in metres of the plan, less its origin. */
export function scanSays(plan: Pick<Plan, 'lines' | 'of' | 'elements'>, scanned: Scanned, stands: (guid: string) => boolean | null): ScanSays {
  const seen = new Set(against(plan, scanned.walls).map((x) => x.g)), out: ScanSays = { shown: [], absent: [], unknown: [], early: [], undated: 0 }, ground = new Points(scanned.ground, 0.25), walls = new Points(scanned.walls), lines = new Map<string, number[]>()
  for (let i = 0; i < plan.of.length; i++) { const g = plan.elements[plan.of[i]]?.g; if (!g) continue; const l = lines.get(g); if (l) l.push(i * 4); else lines.set(g, [i * 4]) }
  const by = (p: Points, r: number, x: number, y: number): boolean => { let is = false; p.near(x, y, r, (u, v) => { if (!is && Math.hypot(u - x, v - y) < r) is = true }); return is }
  /** On the line of another one: what stands there may be that one, and says nothing of this. */
  const shared = (g: string, x: number, y: number): boolean => { for (const [o, l] of lines) if (o !== g) for (const i of l) { const [x1, y1, x2, y2] = [0, 1, 2, 3].map((k) => plan.lines[i + k]), dx = x2 - x1, dy = y2 - y1, u = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(x1 + u * dx - x, y1 + u * dy - y) < THERE_M) return true } return false }
  /** How much of its line has something of the scan: of what stands, and of the floor. */
  const along = (g: string): { all: number; own: number; wall: number; floor: number } => {
    let all = 0, own = 0, wall = 0, floor = 0
    for (const i of lines.get(g) ?? []) { const [x1, y1, x2, y2] = [0, 1, 2, 3].map((k) => plan.lines[i + k]), l = Math.hypot(x2 - x1, y2 - y1), parts = Math.max(1, Math.round(l / STEP)); for (let k = 0; k <= parts; k++) { const x = x1 + ((x2 - x1) * k) / parts, y = y1 + ((y2 - y1) * k) / parts; all++; if (shared(g, x, y)) continue; own++; if (by(walls, THERE_M, x, y)) wall++; if (by(ground, FLOOR_M, x, y)) floor++ } }
    return { all, own, wall, floor }
  }
  // A thin column has no face long enough to be measured, and it is seen all the same.
  const how = (g: string): 'shown' | 'absent' | 'unknown' => { if (seen.has(g)) return 'shown'; const a = along(g); return a.own < a.all * ENOUGH ? 'unknown' : a.wall >= a.own * SOME ? 'shown' : a.wall < a.own * LITTLE && a.floor >= a.own * ENOUGH ? 'absent' : 'unknown' }
  for (const g of wallsOf(plan)) {
    const s = stands(g)
    if (s === null) out.undated++
    else if (!s) { if (how(g) === 'shown') out.early.push(g) }
    else out[how(g)].push(g)
  }
  return out
}
