// ─── play-gear ────────────────────────────────────────────────────────────────
// THE THINGS CHILDREN PLAY ON, beyond the slide, the swing and the springy animal
// street-furniture has: the climbing tower, the frame, the net, the basket swing,
// the seesaw, the roundabout, the little house, the sandpit, bars and beams.
//
// Where one stands and which it is are the map's (`playground=*`), or housing-yards'
// where a playground is mapped and nobody drew its inside. Its size is the usual one
// for its kind; no maker's product is drawn. Each lies on its own rubber mat.
//
// PURE: metres round its own middle in, parts out (court-gear's).

import type { C, CourtParts } from './court-gear'
import { variate } from './feature-variation'

export const PLAY_GEAR = ['structure', 'climber', 'net', 'basketswing', 'seesaw', 'roundabout', 'playhouse', 'sandpit', 'bars', 'beam', 'tunnel'] as const
export type PlayGear = (typeof PLAY_GEAR)[number]

/** `playground=*` as mapped, to what is drawn of it; undefined for what has no usual form. */
export function playGearOf(value: string): PlayGear | undefined {
  switch (value) {
    case 'structure': return 'structure'
    case 'climbingframe': case 'climbing_pole': case 'climbingwall': case 'ladder': return 'climber'
    case 'climbing_net': case 'climbingnet': case 'climbing_pyramid': return 'net'
    case 'basketswing': case 'basket_swing': return 'basketswing'
    case 'seesaw': case 'spring_board': return 'seesaw'
    case 'roundabout': case 'spinner': case 'basketrotator': return 'roundabout'
    case 'playhouse': return 'playhouse'
    case 'sandpit': return 'sandpit'
    case 'horizontal_bar': case 'monkey_bars': return 'bars'
    case 'balancebeam': case 'balance_beam': case 'steppingstone': return 'beam'
    case 'tunnel_tube': return 'tunnel'
    default: return undefined
  }
}
/** Half the mat it needs, metres: what stands beside it keeps off. */
export const GEAR_HALF_M: Readonly<Record<PlayGear, number>> = { structure: 3.6, climber: 2.2, net: 3, basketswing: 2.6, seesaw: 2.2, roundabout: 1.6, playhouse: 1.4, sandpit: 1.9, bars: 2, beam: 2, tunnel: 1.8 }

const TIMBER: C = [0.30, 0.18, 0.10], PALE: C = [0.42, 0.29, 0.17], STEEL: C = [0.42, 0.43, 0.44], ROPE: C = [0.33, 0.07, 0.05], RUBBER: C = [0.05, 0.05, 0.055], SAND: C = [0.55, 0.44, 0.27]
/** Two colours that go together, one pair to a playground. */
const PAIRS: ReadonlyArray<readonly [C, C]> = [[[0.50, 0.06, 0.04], [0.60, 0.36, 0.03]], [[0.04, 0.15, 0.32], [0.60, 0.36, 0.03]], [[0.09, 0.24, 0.07], [0.50, 0.15, 0.03]], [[0.03, 0.22, 0.24], [0.50, 0.06, 0.04]]]
const MATS: ReadonlyArray<C> = [[0.21, 0.075, 0.05], [0.10, 0.15, 0.08], [0.16, 0.16, 0.165], [0.07, 0.12, 0.19]]

type V = readonly [number, number, number]

export function buildPlay(kind: PlayGear, id: string, out: CourtParts, near = true): void {
  const [one, two] = PAIRS[Math.floor(variate(id, 811) * PAIRS.length)], mat = MATS[Math.floor(variate(id, 812) * MATS.length)], both = [-1, 1] as const
  const R = GEAR_HALF_M[kind], post = (x: number, y: number, h: number, w = 0.1, tone: C = TIMBER): void => out.box([x - w / 2, y - w / 2, -0.2], [x + w / 2, y + w / 2, h], tone)
  /** A ring of bars, as many sides as it needs. */
  const ring = (r: number, z: number, w: number, tone: C, sides = near ? 16 : 8): void => { for (let i = 0; i < sides; i++) { const a = (i / sides) * 2 * Math.PI, b = ((i + 1) / sides) * 2 * Math.PI; out.bar([Math.cos(a) * r, Math.sin(a) * r, z], [Math.cos(b) * r, Math.sin(b) * r, z], w, tone) } }
  /** A round floor: eight sides or more. */
  const disc = (r: number, z: number, tone: C, sides = near ? 16 : 8): void => { for (let i = 0; i < sides; i += 2) { const p = (k: number): V => [Math.cos((k / sides) * 2 * Math.PI) * r, Math.sin((k / sides) * 2 * Math.PI) * r, z]; out.face([0, 0, z], p(i), p(i + 1), p(i + 2), tone) } }
  if (kind !== 'sandpit') { if (kind === 'roundabout' || kind === 'net') disc(R, 0.025, mat, 16); else { const c = 0.5; out.face([-R, -R * 0.72 + c, 0.025], [-R + c, -R * 0.72, 0.025], [R - c, R * 0.72, 0.025], [-R, R * 0.72 - c, 0.025], mat); out.face([-R + c, -R * 0.72, 0.025], [R - c, -R * 0.72, 0.025], [R, -R * 0.72 + c, 0.025], [R - c, R * 0.72, 0.025], mat); out.face([-R, R * 0.72 - c, 0.025], [R - c, R * 0.72, 0.025], [-R + c, R * 0.72, 0.025], [-R, R * 0.72 - c, 0.025], mat); out.face([R, -R * 0.72 + c, 0.025], [R, R * 0.72 - c, 0.025], [R - c, R * 0.72, 0.025], [R - c, R * 0.72, 0.025], mat) } }

  if (kind === 'structure') {
    // Two towers with a bridge of planks, a roof on the higher one, a slide, a net and a ladder.
    const high = 1.5, low = 0.95, w = 0.6, tower = (x: number, z: number, roof: boolean): void => {
      for (const i of both) for (const j of both) post(x + i * w, j * w, roof ? 3.05 : z + 1, 0.1)
      out.box([x - w, -w, z - 0.08], [x + w, w, z], PALE)
      if (roof) { const e = w + 0.22, top: V = [x, 0, 3.75], k = [[x - e, -e], [x + e, -e], [x + e, e], [x - e, e]] as const; k.forEach((p, i) => { const q = k[(i + 1) % 4]; out.face([p[0], p[1], 3], [q[0], q[1], 3], top, top, i % 2 ? one : [one[0] * 0.85, one[1] * 0.85, one[2] * 0.85]) }) }
    }
    tower(-1.5, high, true); tower(1.3, low, false)
    const n = near ? 9 : 3
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = -0.9 + t * 1.6, z = high + (low - high) * t - 0.12 * Math.sin(Math.PI * t); out.box([x - (0.8 / n) * 0.86, -0.42, z - 0.05], [x + (0.8 / n) * 0.86, 0.42, z], PALE) }
    for (const j of both) { out.bar([-0.9, j * 0.55, high + 0.75], [0.7, j * 0.55, low + 0.75], 0.05, ROPE); out.net([-0.9, j * 0.5, high], [0.7, j * 0.5, low], [0.7, j * 0.55, low + 0.75], [-0.9, j * 0.55, high + 0.75], 0.14, ROPE) }
    // Panels of colour on the sides nobody leaves by.
    for (const j of both) { out.box([-2.0, j * 0.6 - 0.02, high + 0.08], [-1.0, j * 0.6 + 0.02, high + 0.72], j > 0 ? one : two); if (near) out.box([-1.62, j * 0.62 - 0.02, high + 0.3], [-1.38, j * 0.62 + 0.02, high + 0.54], j > 0 ? two : one) }
    out.box([0.8, 0.58, low + 0.08], [1.8, 0.62, low + 0.7], two)
    // The slide: a bed that flattens out, and its two cheeks.
    const bed: ReadonlyArray<readonly [number, number]> = [[-2.1, high], [-2.45, high - 0.1], [-3.0, 0.72], [-3.3, 0.42], [-3.6, 0.32]]
    for (let i = 1; i < bed.length; i++) { const [x0, z0] = bed[i - 1], [x1, z1] = bed[i]; out.face([x0, -0.27, z0], [x0, 0.27, z0], [x1, 0.27, z1], [x1, -0.27, z1], STEEL); for (const j of both) out.face([x0, j * 0.27, z0 - 0.04], [x1, j * 0.27, z1 - 0.04], [x1, j * 0.29, z1 + 0.17], [x0, j * 0.29, z0 + 0.17], one) }
    // Up by a ladder on one tower and a net on the other.
    for (const j of both) out.bar([2.45, j * 0.28, 0], [1.9, j * 0.28, low + 0.75], 0.055, two)
    for (let i = 1; i < 4; i++) { const t = i / 4; out.bar([2.45 - 0.4 * t, -0.28, low * t], [2.45 - 0.4 * t, 0.28, low * t], 0.045, STEEL) }
    out.net([-2.05, 1.5, 0.03], [-0.95, 1.5, 0.03], [-0.95, 0.62, high], [-2.05, 0.62, high], 0.22, ROPE)
  } else if (kind === 'climber') {
    // An arch of rungs over four feet.
    const n = 8, at = (i: number, y: number): V => { const a = Math.PI * (i / n); return [-1.55 * Math.cos(a), y, 1.95 * Math.sin(a)] }
    for (let i = 0; i < n; i++) for (const y of [-0.75, 0, 0.75]) out.bar(at(i, y), at(i + 1, y), 0.05, y ? one : two)
    for (let i = 1; i < n; i++) out.bar(at(i, -0.75), at(i, 0.75), 0.04, STEEL)
  } else if (kind === 'net') {
    // A pyramid of rope on one mast.
    post(0, 0, 3.5, 0.13, STEEL); const k = 4, at = (i: number, r: number, z: number): V => [Math.cos((i / k) * 2 * Math.PI) * r, Math.sin((i / k) * 2 * Math.PI) * r, z]
    for (let i = 0; i < k; i++) { out.bar(at(i, 2.4, 0.05), [0, 0, 3.4], 0.04, ROPE); out.net(at(i, 2.4, 0.05), at(i + 1, 2.4, 0.05), [0.04, 0, 3.4], [0, 0, 3.4], 0.3, ROPE); for (const t of [0.33, 0.62]) out.bar(at(i, 2.4 * (1 - t), 0.05 + 3.35 * t), at(i + 1, 2.4 * (1 - t), 0.05 + 3.35 * t), 0.03, ROPE) }
  } else if (kind === 'basketswing') {
    for (const i of both) for (const j of both) out.bar([i * 1.75, j * 0.95, 0], [i * 1.55, 0, 2.35], 0.1, TIMBER)
    out.bar([-1.7, 0, 2.35], [1.7, 0, 2.35], 0.11, STEEL); ring(0.55, 0.45, 0.09, two); out.net([-0.4, -0.4, 0.44], [0.4, -0.4, 0.44], [0.4, 0.4, 0.44], [-0.4, 0.4, 0.44], 0.08, RUBBER)
    for (const i of both) for (const j of both) out.bar([i * 0.39, j * 0.39, 0.45], [i * 0.5, 0, 2.3], 0.022, STEEL)
  } else if (kind === 'seesaw') {
    const tip = variate(id, 813) < 0.5 ? 1 : -1, z = (x: number): number => 0.52 + tip * x * 0.17
    out.bar([-1.75, 0, z(-1.75)], [1.75, 0, z(1.75)], 0.12, one); out.box([-0.12, -0.18, 0], [0.12, 0.18, 0.5], STEEL)
    for (const i of both) { const x = i * 1.5; out.box([x - 0.2, -0.17, z(x) + 0.06], [x + 0.2, 0.17, z(x) + 0.1], two); out.bar([x - i * 0.32, 0, z(x)], [x - i * 0.32, 0, z(x) + 0.36], 0.04, STEEL); out.bar([x - i * 0.32, -0.2, z(x) + 0.36], [x - i * 0.32, 0.2, z(x) + 0.36], 0.045, STEEL); out.box([x - 0.1, -0.12, 0.02], [x + 0.1, 0.12, 0.14], RUBBER) }
  } else if (kind === 'roundabout') {
    disc(0.95, 0.2, one); ring(0.95, 0.15, 0.1, STEEL); post(0, 0, 0.85, 0.09, STEEL); ring(0.24, 0.85, 0.04, two)
    for (let i = 0; i < 4; i++) { const a = (i / 4) * 2 * Math.PI + 0.4, c = Math.cos(a), s = Math.sin(a); out.bar([c * 0.85, s * 0.85, 0.2], [c * 0.85, s * 0.85, 0.8], 0.04, STEEL); out.bar([c * 0.85, s * 0.85, 0.8], [c * 0.2, s * 0.2, 0.8], 0.04, STEEL) }
  } else if (kind === 'playhouse') {
    for (const i of both) for (const j of both) post(i * 0.75, j * 0.6, 1.45, 0.09)
    out.box([-0.75, 0.57, 0.05], [0.75, 0.62, 1.0], one); out.box([-0.77, -0.6, 0.05], [-0.73, 0.6, 1.0], two); out.box([0.73, -0.1, 0.05], [0.77, 0.6, 1.0], two); out.box([-0.75, -0.62, 0.05], [0.1, -0.57, 0.62], one); out.box([-0.75, -0.72, 0.62], [0.1, -0.5, 0.67], PALE)
    for (const j of both) out.face([-0.95, j * 0.8, 1.35], [0.95, j * 0.8, 1.35], [0.95, 0, 2.05], [-0.95, 0, 2.05], [two[0] * (j > 0 ? 0.8 : 1), two[1] * (j > 0 ? 0.8 : 1), two[2] * (j > 0 ? 0.8 : 1)])
    for (const i of both) out.face([i * 0.8, -0.62, 1.42], [i * 0.8, 0.62, 1.42], [i * 0.8, 0, 2.0], [i * 0.8, 0, 2.0], PALE)
  } else if (kind === 'sandpit') {
    const e = R - 0.25; out.face([-e, -e, 0.08], [e, -e, 0.08], [e, e, 0.08], [-e, e, 0.08], SAND)
    for (const j of both) { out.box([-e - 0.15, j * e - 0.15, -0.1], [e + 0.15, j * e + 0.15, 0.3], PALE); out.box([j * e - 0.15, -e, -0.1], [j * e + 0.15, e, 0.3], PALE) }
    if (near) { out.box([-0.5, 0.3, 0.08], [-0.25, 0.55, 0.3], one); out.box([0.35, -0.6, 0.08], [0.55, -0.4, 0.26], two) }
  } else if (kind === 'bars') {
    for (const [x, h] of [[-1.5, 1.1], [0, 1.6], [1.5, 2.1]]) post(x, 0, h, 0.11)
    out.bar([-1.5, 0, 1.05], [0, 0, 1.05], 0.045, STEEL); out.bar([0, 0, 1.55], [1.5, 0, 1.55], 0.045, STEEL); out.bar([1.5, 0, 2.05], [1.5, 1.3, 2.05], 0.045, STEEL); post(1.5, 1.35, 2.1, 0.11)
  } else if (kind === 'beam') {
    let from: readonly [number, number] = [-1.8, -0.5]
    for (const to of [[-0.6, 0.5], [0.6, -0.4], [1.8, 0.5]] as const) { out.bar([from[0], from[1], 0.36], [to[0], to[1], 0.36], 0.14, PALE); post(from[0], from[1], 0.33, 0.13); from = to }
    post(from[0], from[1], 0.33, 0.13)
  } else {
    // A concrete pipe to crawl through.
    const n = near ? 14 : 8, at = (i: number, r: number, x: number): V => [x, Math.cos((i / n) * 2 * Math.PI) * r, 0.52 + Math.sin((i / n) * 2 * Math.PI) * r]
    for (let i = 0; i < n; i++) { out.face(at(i, 0.6, -1.2), at(i, 0.6, 1.2), at(i + 1, 0.6, 1.2), at(i + 1, 0.6, -1.2), one); out.face(at(i, 0.48, -1.2), at(i + 1, 0.48, -1.2), at(i + 1, 0.48, 1.2), at(i, 0.48, 1.2), [0.3, 0.29, 0.28]); for (const x of [-1.2, 1.2]) out.face(at(i, 0.48, x), at(i, 0.6, x), at(i + 1, 0.6, x), at(i + 1, 0.48, x), two) }
  }
}
