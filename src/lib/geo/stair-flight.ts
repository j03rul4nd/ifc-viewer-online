// ─── stair-flight ─────────────────────────────────────────────────────────────
// A stair on a hillside: where each riser stands, how high, and where it rests.
//
// A mapped stair is a line and, at best, a number of steps. Its ends are on the
// ground — that is what a stair joins — so its rise is the ground's own, and
// OSM never says more about it. Drawn as one more ribbon draped on the slope it
// was a path like any other: 92 mapped steps up a Barcelona hill came out as a
// smooth paved chute.
//
// Here the slope is cut into steps of ONE riser height, as stairs are built.
// Each tread sits on the ground or above it, never in it; where the slope
// eases, the treads lengthen into landings by themselves; and a long steep
// flight gets one every so many steps, as building rules ask.
//
// Pure: heights along a line in, treads out. No three.js.

/** Riser heights a person climbs without noticing, metres. */
export const RISER_M = { typical: 0.165, min: 0.1, max: 0.21 } as const
/** Risers between two landings when nothing is mapped, and the landing's length. */
export const FLIGHT_RISERS = 16
export const LANDING_M = 1.1
/** Shallowest step left when a landing is squeezed in. */
const MIN_GOING_M = 0.22
/** Less climb than this over the whole stair is the relief's own noise. */
export const MIN_CLIMB_M = 0.3

export interface Tread { s0: number; s1: number; z: number }

export interface StairFlight {
  treads: Tread[]
  /** Riser height, metres. */
  riserM: number
  /** Metres climbed and descended in all. */
  climbM: number
  /** True when the riser comes from the mapped `step_count`. */
  counted: boolean
}

/**
 * Cut a height profile into treads. `s` and `z` are stations and ground heights
 * in metres; both ends are met exactly. Null when there is no climb to speak of.
 */
export function stairTreads(
  s: ArrayLike<number>, z: ArrayLike<number>, stepCount?: number,
): StairFlight | null {
  const n = Math.min(s.length, z.length)
  if (n < 2 || !(s[n - 1] - s[0] > 0.5)) return null
  let climb = 0
  for (let i = 1; i < n; i++) climb += Math.abs(z[i] - z[i - 1])
  if (!Number.isFinite(climb) || climb < MIN_CLIMB_M) return null
  // The mapped count wins while it describes a stair a person could climb. A
  // relief of 10 m cells gets some of these slopes badly wrong, and then the
  // ends — which must meet the ground — leave no room for the count.
  const mapped = stepCount && stepCount > 1 ? climb / stepCount : 0
  const counted = mapped >= RISER_M.min && mapped <= RISER_M.max
  let riser = counted ? mapped : climb / Math.max(1, Math.round(climb / RISER_M.typical))
  // A whole number of risers between the two ends, so the last one arrives.
  const net = Math.abs(z[n - 1] - z[0])
  if (net >= riser * 0.5) riser = net / Math.max(1, Math.round(net / riser))

  // Walk the ground. Climbing, step up as soon as it passes the tread; going
  // down, step down once a whole riser is clear: either way the tread is never
  // under the ground.
  const at: number[] = []
  const dir: number[] = []
  let level = z[0]
  const slack = riser * 1e-3
  for (let i = 1; i < n; i++) {
    const dz = z[i] - z[i - 1], ds = s[i] - s[i - 1]
    const where = (h: number): number => s[i - 1] + (Math.abs(dz) < 1e-12 ? 1 : Math.max(0, Math.min(1, (h - z[i - 1]) / dz))) * ds
    while (z[i] > level + slack) { at.push(where(level)); dir.push(1); level += riser }
    while (z[i] <= level - riser + slack) { at.push(where(level - riser)); dir.push(-1); level -= riser }
  }
  if (at.length === 0) return null
  restOnLandings(at, dir)

  const treads: Tread[] = []
  let from = s[0], h = z[0]
  for (let k = 0; k <= at.length; k++) {
    const to = k < at.length ? at[k] : s[n - 1]
    if (to > from + 1e-6 || treads.length === 0 || k === at.length) treads.push({ s0: from, s1: Math.max(from, to), z: h })
    else treads[treads.length - 1].z = h
    if (k < at.length) { h += dir[k] * riser; from = Math.max(from, to) }
  }
  // The last level is the far end's ground, to rounding.
  if (Math.abs(treads[treads.length - 1].z - z[n - 1]) < riser * 0.51) treads[treads.length - 1].z = z[n - 1]
  return { treads, riserM: riser, climbM: climb, counted }
}

/**
 * Pull a height profile straight, like a string over the ground: each pass
 * smooths it, and it may rise over a hollow but never sink into a bump. The
 * ends stay where they are; more passes, longer straights.
 */
export function tauten(z: Float64Array, passes: number): void {
  const ground = z.slice()
  for (let p = 0; p < passes; p++) {
    let before = z[0]
    for (let i = 1; i < z.length - 1; i++) {
      const mid = (before + 2 * z[i] + z[i + 1]) / 4
      before = z[i]
      z[i] = Math.max(ground[i], mid)
    }
  }
}

/**
 * Gather long even runs of risers into flights with a landing between them.
 *
 * The steps of each flight close up towards its LOWER end and the room they
 * save becomes the landing at its top: that way the stair is above the ground
 * while it waits for it, never inside it.
 */
function restOnLandings(at: number[], dir: ReadonlyArray<number>): void {
  let i = 0
  while (i < at.length) {
    let j = i + 1
    while (j < at.length && dir[j] === dir[i] && at[j] - at[j - 1] < LANDING_M * 0.8) j++
    const count = j - i
    if (count > FLIGHT_RISERS * 1.25) {
      const flights = Math.ceil(count / FLIGHT_RISERS)
      const cut = (f: number): number => i + Math.round((count * f) / flights)
      for (let f = 0; f < flights; f++) {
        const a = cut(f), b = cut(f + 1)
        if (dir[i] > 0) {
          if (f === flights - 1) continue
          const going = (at[b] - at[a] - LANDING_M) / (b - a - 1 || 1)
          if (going < MIN_GOING_M) continue
          for (let k = a + 1; k < b; k++) at[k] = Math.min(at[k], at[a] + going * (k - a))
        } else {
          if (f === 0) continue
          const last = at[b - 1], top = at[a - 1]
          const going = (last - top - LANDING_M) / (b - a - 1 || 1)
          if (going < MIN_GOING_M) continue
          for (let k = b - 2; k >= a; k--) at[k] = Math.max(at[k], last - going * (b - 1 - k))
        }
      }
    }
    i = j
  }
}

/** Height of the walking surface at a station. */
export function treadAt(treads: ReadonlyArray<Tread>, s: number): number {
  let lo = 0, hi = treads.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (treads[mid].s1 < s) lo = mid + 1; else hi = mid
  }
  return treads[lo].z
}

/** Which sides carry a handrail, from `handrail*`. Undefined tags stay undefined. */
export function handrailSides(t: Record<string, string>): { left: boolean; right: boolean; centre: boolean } | undefined {
  const yes = (v: string | undefined): boolean => v !== undefined && v !== 'no'
  const v = (t['handrail'] ?? '').toLowerCase()
  const left = yes(t['handrail:left']), right = yes(t['handrail:right']), centre = yes(t['handrail:center'] ?? t['handrail:centre'])
  if (left || right || centre) return { left, right, centre }
  if (v === '') return undefined
  if (v === 'no') return { left: false, right: false, centre: false }
  if (v === 'left' || v === 'right') return { left: v === 'left', right: v === 'right', centre: false }
  if (v === 'center' || v === 'centre' || v === 'middle') return { left: false, right: false, centre: true }
  return { left: true, right: true, centre: false }
}

/**
 * Width of the smooth strip beside the steps, metres: a channel for a bicycle
 * or a pram, a lane for a wheelchair. 0 when there is none ON the stair —
 * `separate` is a way of its own.
 */
export function stairRampM(t: Record<string, string>): number {
  const yes = (k: string): boolean => t[k] !== undefined && t[k] !== 'no' && t[k] !== 'separate'
  if (yes('ramp:wheelchair')) return 1
  if (yes('ramp:stroller') || yes('ramp:bicycle') || yes('ramp:luggage') || yes('ramp')) return 0.35
  return 0
}
