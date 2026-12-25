// ─── industrial-tanks ─────────────────────────────────────────────────────────
// The drums of a tank farm as they are built: the shell in its courses of plate, a wind
// girder under the rim, the stair that winds up it and the rail at the top, and one of three
// roofs. A wide tank of oil has no roof over it at all: a deck floats on the oil inside the
// shell, up when it is full and down when it is not. That sunken lid is what a tank farm looks
// like from the air. Smaller ones have a cone; those for liquid gas a concrete dome.
//
// Which roof a tank has is only known when its contents are tagged; else its size says it. How
// full it is nobody knows: it is drawn from its own shape, always the same.
//
// PURE: written into the soup that monument-shapes makes, so a tank is still the building it
// was: picked, hidden and coloured as one.

type P = readonly [number, number]

export interface TankSoup {
  tri(a: number[], b: number[], c: number[], na: number[], nb: number[], nc: number[], shade: number): void
  loft(lower: ReadonlyArray<P>, z0: number, upper: ReadonlyArray<P>, z1: number, shade?: number, round?: boolean): void
  cap(ring: ReadonlyArray<P>, z: number, shade?: number, up?: boolean): void
}

export type TankRoof = 'floating' | 'cone' | 'dome'

/** Wider than this a tank for liquids floats its roof, metres of radius. */
const FLOATS_FROM_M = 13

export function tankRoof(gas: boolean, r: number, H: number): TankRoof {
  return gas ? 'dome' : r >= FLOATS_FROM_M && H < r * 1.5 ? 'floating' : 'cone'
}

const TAU = Math.PI * 2

export function drawTank(s: TankSoup, x: number, y: number, r: number, H: number, foot: number, gas = false): void {
  const roof = tankRoof(gas, r, H), n = r > 25 ? 44 : r > 10 ? 36 : r > 4 ? 24 : 16
  const ring = (k: number, sides = n): P[] => Array.from({ length: sides }, (_, i) => { const a = ((i + 0.5) / sides) * TAU; return [x + Math.cos(a) * k, y + Math.sin(a) * k] as const })
  const at = (a: number, k: number, z: number): number[] => [x + Math.cos(a) * k, y + Math.sin(a) * k, z]
  /** A thin strip round the axis from one angle to another, seen from both sides. */
  const band = (a0: number, a1: number, steps: number, k0: number, k1: number, z: (t: number) => number, dz: number, shade: number): void => {
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps, t1 = (i + 1) / steps, A = a0 + (a1 - a0) * t0, B = a0 + (a1 - a0) * t1
      const p = [at(A, k0, z(t0)), at(B, k0, z(t1)), at(B, k1, z(t1) + dz), at(A, k1, z(t0) + dz)]
      const m = (A + B) / 2, out = Math.abs(k1 - k0) > 0.2 ? [0, 0, 1] : [Math.cos(m), Math.sin(m), 0], back = out.map((v) => -v)
      s.tri(p[0], p[1], p[2], out, out, out, shade); s.tri(p[0], p[2], p[3], out, out, out, shade)
      s.tri(p[0], p[2], p[1], back, back, back, shade * 0.85); s.tri(p[0], p[3], p[2], back, back, back, shade * 0.85)
    }
  }
  // Its own number, from its size: the same tank is always as full.
  const own = (k: number): number => { const v = Math.sin(r * 91.7 + H * 13.1 + k * 47.3) * 43758.5; return v - Math.floor(v) }

  // The ring it stands on, then the shell.
  s.loft(ring(r + 0.7), -foot, ring(r + 0.7), 0.25, 0.72, true); s.loft(ring(r + 0.7), 0.25, ring(r), 0.26, 0.78)
  const courses = gas ? 3 : Math.min(6, Math.max(2, Math.round(H / 2.4)))
  for (let i = 0; i < courses; i++) s.loft(ring(r), i === 0 ? 0.2 : (H * i) / courses, ring(r), (H * (i + 1)) / courses, (i % 2 ? 0.955 : 1) * (i === 0 ? 0.93 : 1), true)

  if (roof === 'dome') {
    const rise = r * 0.27
    let k0 = r, z0 = H
    for (let i = 1; i <= 6; i++) {
      const t = i / 6, k = r * Math.cos((t * Math.PI) / 2), z = H + rise * Math.sin((t * Math.PI) / 2)
      s.loft(ring(k0), z0, ring(Math.max(0.01, k)), z, 0.97, true); k0 = Math.max(0.01, k); z0 = z
    }
    s.loft(ring(r + 0.5), H - 0.9, ring(r + 0.5), H + 0.1, 0.9, true); s.cap(ring(r + 0.5), H - 0.9, 0.6, false)
    // The platform of the pumps, on the side of the dome.
    const a = own(1) * TAU, c = [x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8], h = r * 0.13, box = ([[-h, -h], [h, -h], [h, h], [-h, h]] as const).map(([p, q]) => [c[0] + p * Math.cos(a) - q * Math.sin(a), c[1] + p * Math.sin(a) + q * Math.cos(a)] as const)
    s.loft(box, H + rise * 0.3, box, H + rise * 1.12, 0.62); s.cap(box, H + rise * 1.12, 0.72)
  } else if (roof === 'floating') {
    // Inside: the wet shell down to the deck, dark at the seal; the pontoon round it.
    const deck = H * (0.42 + 0.48 * own(2)), rim = Math.min(2.6, r * 0.12)
    const inner = ring(r - 0.12), depth = H - deck
    for (let i = 0; i < n; i++) {
      const p = inner[i], q = inner[(i + 1) % n], m = [x - (p[0] + q[0]) / 2, y - (p[1] + q[1]) / 2], l = Math.hypot(m[0], m[1]) || 1, w = [m[0] / l, m[1] / l, 0]
      s.tri([p[0], p[1], H], [q[0], q[1], H], [q[0], q[1], deck], w, w, w, 0.62); s.tri([p[0], p[1], H], [q[0], q[1], deck], [p[0], p[1], deck], w, w, w, 0.62)
    }
    band(0, TAU, n, r - 0.12, r, () => H, 0, 1.02)
    band(0, TAU, n, r - 0.5, r - 0.12, () => deck + 0.32, 0, 0.32)
    band(0, TAU, n, r - 0.5 - rim, r - 0.5, () => deck + 0.42, 0, 0.90)
    const low = ring(r - 0.5 - rim)
    s.cap(low, deck, 0.8)
    s.loft([...low].reverse(), deck, [...low].reverse(), deck + 0.42, 0.7)
    // The ladder from the rim to the middle of the deck, that rolls as it rises.
    const a = own(3) * TAU, from = at(a, r - 0.2, H + 0.6), reach = Math.min(r * 0.92, Math.max(depth * 1.2, r * 0.7)), to = at(a, r - 0.2 - reach, deck + 0.5), side = [-Math.sin(a) * 0.45, Math.cos(a) * 0.45]
    const corner = (p: number[], k: number, dz = 0): number[] => [p[0] + side[0] * k, p[1] + side[1] * k, p[2] + dz], up = [0, 0, 1]
    s.tri(corner(from, -1), corner(to, 1), corner(from, 1), up, up, up, 0.5); s.tri(corner(from, -1), corner(to, -1), corner(to, 1), up, up, up, 0.5)
    for (const k of [-1, 1]) for (const w of [1, -1]) {
      const v = [side[0] * k * w * 2.2, side[1] * k * w * 2.2, 0], A = corner(from, k), B = corner(to, k), T = corner(to, k, 0.9), F = corner(from, k, 0.9)
      if (w === k) { s.tri(A, T, B, v, v, v, 0.55); s.tri(A, F, T, v, v, v, 0.55) } else { s.tri(A, B, T, v, v, v, 0.55); s.tri(A, T, F, v, v, v, 0.55) }
    }
  } else {
    s.loft(ring(r + 0.06), H, ring(Math.max(0.3, r * 0.1)), H + r * 0.1, 0.93, true)
    s.loft(ring(Math.max(0.3, r * 0.1)), H + r * 0.1, ring(Math.max(0.3, r * 0.1)), H + r * 0.1 + 0.45, 0.8, true)
    s.cap(ring(Math.max(0.3, r * 0.1)), H + r * 0.1 + 0.45, 0.85)
    s.loft(ring(r + 0.09), H - 0.12, ring(r + 0.09), H + 0.02, 0.8, true)
  }

  // The girder that keeps an open shell round, walked on by those who dip the tank.
  if (roof === 'floating') { band(0, TAU, n, r, r + 0.95, () => H - 1.05, 0, 0.84); band(0, TAU, n, r + 0.95, r + 0.95, () => H - 1.2, 0.17, 0.72) }
  if (r < 2.2 || H < 3.5) return
  const railAt = roof === 'floating' ? r + 0.93 : r - 0.08, railZ = roof === 'floating' ? H - 1.05 : H
  if (!gas) {
    band(0, TAU, n, railAt, railAt, () => railZ + 1.0, 0.07, 0.6)
    const posts = Math.min(32, Math.max(8, Math.round((r * TAU) / 3.2)))
    for (let i = 0; i < posts; i++) { const a = (i / posts) * TAU; band(a, a + 0.055 / r, 1, railAt, railAt, () => railZ, 1.0, 0.6) }
  }
  // The stair: up the shell at the slope of a stair, on the side the shape itself decides.
  const top = railZ, a0 = own(4) * TAU, turn = Math.min(TAU * 0.9, top / Math.tan((44 * Math.PI) / 180) / (r + 0.5)), steps = Math.max(8, Math.min(26, Math.round(top / 0.8)))
  const rise = (t: number): number => 0.25 + (top - 0.25) * t
  band(a0, a0 + turn, steps, r + 0.08, r + 0.92, rise, 0, 0.5)
  band(a0, a0 + turn, steps, r + 0.92, r + 0.92, (t) => rise(t) - 0.18, 0.24, 0.52)
  band(a0, a0 + turn, steps, r + 0.92, r + 0.92, (t) => rise(t) + 0.98, 0.07, 0.55)
  for (let i = 0; i <= steps; i += 2) { const a = a0 + (turn * i) / steps; band(a, a + 0.055 / r, 1, r + 0.92, r + 0.92, () => rise(i / steps), 1.0, 0.55) }
  // Where it is filled from: a pipe out of the foot, with its valve.
  if (r > 5) for (const k of [0.5, 0.62]) {
    const a = a0 + turn + k, w = 0.24, p = (d: number, u: number, z: number): number[] => { const q = at(a, r + d, z); return [q[0] - Math.sin(a) * u, q[1] + Math.cos(a) * u, q[2]] }, up = [0, 0, 1], l = [Math.sin(a), -Math.cos(a), 0], e = [-l[0], -l[1], 0]
    s.tri(p(0, -w, 0.95), p(4, -w, 0.95), p(4, w, 0.95), up, up, up, 0.8); s.tri(p(0, -w, 0.95), p(4, w, 0.95), p(0, w, 0.95), up, up, up, 0.8)
    s.tri(p(0, -w, 0.45), p(4, -w, 0.45), p(4, -w, 0.95), l, l, l, 0.6); s.tri(p(0, -w, 0.45), p(4, -w, 0.95), p(0, -w, 0.95), l, l, l, 0.6)
    s.tri(p(0, w, 0.45), p(4, w, 0.95), p(4, w, 0.45), e, e, e, 0.6); s.tri(p(0, w, 0.45), p(0, w, 0.95), p(4, w, 0.95), e, e, e, 0.6)
  }
}

/** Height of a tank for liquid gas nobody measured: a drum about half as high as it is wide. */
export const gasTankHeightM = (r: number): number => Math.min(48, Math.max(8, r * 0.95))
