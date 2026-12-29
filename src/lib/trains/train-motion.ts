// ─── train-motion ─────────────────────────────────────────────────────────────
// From "at A" / "between A and B" to a train that moves.
//
// A feed says where a train is twice a minute, and only by station. Between two
// answers the place is worked out: the train leaves when the feed says it has
// left, speeds up, cruises, brakes and stops at the platform. When an answer
// disagrees it is caught up with at a higher speed, never with a jump, unless
// the train turns out to be a whole leg away.
//
// PURE. `u` is metres along the direction of travel, times are in ms.

export const ACCEL = 0.85, BRAKE = 0.85
/** Between stations a kilometre apart few trains go faster. */
export const CRUISE = 17
/** To catch up with the feed. */
const FAST = 25
/** A stop the feed never showed: it was shorter than the time between two answers. */
const SHORT_STOP_MS = 15_000
/** Behind its place by more than this: nothing to catch up with, it is put right. */
const LOST_M = 60

interface Phase { t: number; u: number; v: number; a: number; ms: number }

export type TrainReport = { at: number } | { from: number; to: number }

export interface TrainState { u: number; v: number; /** Standing where the feed says it is. */ reported: boolean }

/** Speed up, cruise, brake: from u0 at v0 to a stop at u1. In `runS` seconds if it can be done. */
export function planRun(t: number, u0: number, v0: number, u1: number, runS?: number, top = CRUISE): Phase[] {
  const d = u1 - u0
  if (d <= 0.01) return [{ t, u: u1, v: 0, a: 0, ms: 0 }]
  // Too fast to stop in time: brake harder, and stop in the right place.
  if ((v0 * v0) / (2 * BRAKE) >= d) return [{ t, u: u0, v: v0, a: -(v0 * v0) / (2 * d), ms: ((2 * d) / v0) * 1000 }]
  const build = (vc: number): Phase[] => {
    const a = vc >= v0 ? ACCEL : -BRAKE
    let peak = vc
    if (vc > v0) peak = Math.min(vc, Math.sqrt((d + (v0 * v0) / (2 * ACCEL)) / (1 / (2 * ACCEL) + 1 / (2 * BRAKE))))
    const t1 = (peak - v0) / a, d1 = ((v0 + peak) / 2) * t1, d3 = (peak * peak) / (2 * BRAKE), d2 = Math.max(0, d - d1 - d3)
    const out: Phase[] = []
    let at = t, u = u0
    const add = (v: number, acc: number, s: number, m: number): void => { if (s > 1e-6) { out.push({ t: at, u, v, a: acc, ms: s * 1000 }); at += s * 1000; u += m } }
    add(v0, a, t1, d1); add(peak, 0, d2 / peak, d2); add(peak, -BRAKE, peak / BRAKE, d3)
    return out
  }
  const lasts = (p: Phase[]): number => p.reduce((n, q) => n + q.ms, 0) / 1000
  if (runS === undefined || lasts(build(top)) >= runS) return build(top)
  let lo = 2, hi = top
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (lasts(build(m)) > runS) lo = m; else hi = m }
  return build(hi)
}

const phaseEnd = (p: Phase): { t: number; u: number } => { const s = p.ms / 1000; return { t: p.t + p.ms, u: p.u + p.v * s + (p.a * s * s) / 2 } }

export class TrainMotion {
  private plan: Phase[] = []
  /** Where the plan stops. */
  private goal = 0
  /** The last place the feed itself gave as standing. */
  private said: number | null = null

  /** Every answer of the feed, in order. Returns true when the train had to be put somewhere else. */
  report(r: TrainReport, t: number): boolean {
    const known = this.plan.length > 0, now = known ? this.at(t) : null
    if ('at' in r) {
      this.said = r.at
      if (!now || r.at < now.u - LOST_M) { this.stand(r.at, t); return known }
      if (this.goal === r.at) {
        const left = this.endsAt() - t
        if (left > 12_000) this.go(planRun(t, now.u, now.v, r.at, undefined, FAST), r.at)
        return false
      }
      if (r.at < now.u) return false
      this.go(planRun(t, now.u, now.v, r.at, undefined, FAST), r.at)
      return false
    }
    this.said = null
    if (!now || r.from < now.u - Math.max(LOST_M, r.to - r.from) || r.to < now.u - LOST_M) {
      // First seen on its way: how far, nobody says. The middle is the least wrong.
      const u = (r.from + r.to) / 2
      this.go(planRun(t, u, Math.min(CRUISE, Math.sqrt(BRAKE * (r.to - r.from) * 0.8)), r.to), r.to)
      return known
    }
    if (this.goal >= r.to) return false
    // Still on its way to A, and the feed has it past A: a short stop there, then on.
    if (now.u < r.from - 1 && this.goal === r.from) {
      const end = this.endsAt()
      const soon = end - t > 12_000 ? planRun(t, now.u, now.v, r.from, undefined, FAST) : this.rest(t)
      const last = soon[soon.length - 1], arrive = last ? phaseEnd(last).t : end
      this.plan = [...soon, { t: arrive, u: r.from, v: 0, a: 0, ms: SHORT_STOP_MS }, ...planRun(arrive + SHORT_STOP_MS, r.from, 0, r.to, undefined, FAST)]
      this.goal = r.to
      return false
    }
    this.go(planRun(t, now.u, now.v, r.to), r.to)
    return false
  }

  at(t: number): TrainState {
    let u = this.goal, v = 0
    const first = this.plan[0]
    if (first && t < first.t) { u = first.u; v = first.v } else for (const p of this.plan) {
      if (t >= p.t + p.ms) continue
      const s = Math.max(0, t - p.t) / 1000
      u = p.u + p.v * s + (p.a * s * s) / 2; v = Math.max(0, p.v + p.a * s)
      break
    }
    return { u, v, reported: v === 0 && this.said !== null && Math.abs(u - this.said) < 1 }
  }

  private endsAt(): number { const l = this.plan[this.plan.length - 1]; return l ? l.t + l.ms : 0 }
  private rest(t: number): Phase[] { return this.plan.filter((p) => p.t + p.ms > t) }
  private stand(u: number, t: number): void { this.plan = [{ t, u, v: 0, a: 0, ms: 0 }]; this.goal = u }
  private go(plan: Phase[], goal: number): void { this.plan = plan; this.goal = goal }
}
