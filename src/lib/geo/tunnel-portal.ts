// ─── tunnel-portal ────────────────────────────────────────────────────────────
// WHERE A ROAD GOES INTO A MOUNTAIN. Under a street a tunnel is a box, and its mouth a
// frame (road-structures). Into a hillside it is a vault, and what is seen of it is its
// front: a wall of stone with a ring of cut blocks round the arch, a wall of concrete with
// wings that hold the slope, a tube cut on the slant like the mouth of a flute, or a tube
// that comes out a few metres with a collar at its edge.
//
// Inside, what makes a tunnel a tunnel and not a hole: the lining in rings, pale panels to
// the height of the lamps of a car, a pavement at each side, two rows of lamps that are
// close together at the mouth and further apart beyond, fans in pairs, the lit signs of
// the emergency posts, reflectors on the kerb.
//
// Which front a tunnel has is not mapped: it is chosen by what it is (a motorway's are
// tubes, an old road's is stone) and by its name, the same for both bores. Sizes are the
// usual ones. ESTIMATES, all of it.
//
// PURE but for the sink.

import { variate } from './feature-variation'
import type { EarthWay, P2, Portal } from './earthworks'
import { LAMP_LIT, type RGB, type StructureSink } from './road-structures'

export type FrontKind = 'stone' | 'wall' | 'flute' | 'collar'
/** What stands beside it: half the way to the next bore, metres, or null. */
export interface Beside { left: number | null; right: number | null }

const UP: RGB = [0, 0, 1], DOWN: RGB = [0, 0, -1]
const CONCRETE: RGB = [0.36, 0.348, 0.318], PALE: RGB = [0.48, 0.468, 0.43], DARK: RGB = [0.14, 0.14, 0.14], LINING: RGB = [0.30, 0.292, 0.27], PANEL: RGB = [0.60, 0.595, 0.56], VAULT: RGB = [0.34, 0.335, 0.315]
const ASPHALT: RGB = [0.115, 0.118, 0.125], PAINT: RGB = [0.78, 0.77, 0.73], KERB: RGB = [0.44, 0.43, 0.41], STEEL: RGB = [0.46, 0.48, 0.5], TRAY: RGB = [0.2, 0.205, 0.21]
const LAMP: RGB = [3.6, 3.3, 2.7], GREEN: RGB = [0.05, 1.5, 0.45], AMBER: RGB = [1.7, 0.75, 0.08], BLUE: RGB = [0.03, 0.12, 0.42], WHITE: RGB = [0.8, 0.8, 0.78], RED: RGB = [0.5, 0.04, 0.03]
/** Granite: greyer than the broken stone of a railway bed, which the material knows by its colour (stonyBed). */
const STONES: ReadonlyArray<RGB> = [[0.30, 0.286, 0.26], [0.345, 0.326, 0.296], [0.255, 0.246, 0.226], [0.318, 0.302, 0.272]]

const at = (p: P2, u: P2, k: number): P2 => ({ x: p.x + u.x * k, y: p.y + u.y * k })

/** The inside of a vault, foot to foot: [metres to the left, metres up]. */
export function vaultLine(halfM: number, crownM: number, parts = 14): Array<[number, number]> {
  const spring = Math.min(2, crownM * 0.3), out: Array<[number, number]> = [[halfM, 0]]
  for (let i = 0; i <= parts; i++) { const a = (Math.PI * i) / parts; out.push([halfM * Math.cos(a), spring + (crownM - spring) * Math.sin(a) ** 0.92]) }
  out.push([-halfM, 0])
  return out
}
/** The same line so many metres further out. */
export function around(line: ReadonlyArray<readonly [number, number]>, by: number): Array<[number, number]> {
  const n = line.length
  return line.map(([v, h], i) => {
    if (i === 0 || i === n - 1) return [v + Math.sign(v) * by, h]
    const [a, b] = [line[i - 1], line[i + 1]], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1
    return [v + (dy / l) * by, h - (dx / l) * by]
  })
}

/** The front a tunnel has: of a motorway tubes, of a small old road and most railways stone. */
export function frontKind(way: EarthWay | undefined, halfM: number, twin: boolean): FrontKind {
  const r = variate(way?.name ?? way?.id ?? 'x', 851)
  if (way?.functional === 'railway') return r < 0.6 ? 'stone' : 'wall'
  if (twin) return r < 0.45 ? 'flute' : r < 0.8 ? 'collar' : 'wall'
  return halfM < 4 ? (r < 0.7 ? 'stone' : 'wall') : r < 0.3 ? 'stone' : r < 0.6 ? 'wall' : r < 0.82 ? 'collar' : 'flute'
}

/** The slope the cut of a flute leans at, metres in per metre up, and how far a collar comes out. */
const LEAN = 0.85, OUT_M = 3.2
const THICK_M = 0.55
/** A wing lower than this over the ground before it holds nothing, metres. */
const ENDS_M = 0.8

export function vaultPortal(sink: StructureSink, p: Portal, way: EarthWay | undefined, beside: Beside): void {
  const f = sink.frame, m = f.mToN, u = p.into, left: P2 = { x: -u.y, y: u.x }, back: P2 = { x: -u.x, y: -u.y }
  const room = Math.min(beside.left ?? Infinity, beside.right ?? Infinity)
  const H = Math.min(p.vault!.halfM, room - 0.5), C = p.vault!.crownM, bed = f.z(p.bedM, p.groundM), road = way?.functional !== 'railway'
  const line = vaultLine(H, C), kind = frontKind(way, H, room < 40), twin = room < 40
  /** Metres in (minus: out of the hill) where the lining begins, at a height. */
  const begins = (h: number): number => (kind === 'flute' ? h * LEAN - 1.2 : kind === 'collar' ? -OUT_M : 0)
  /** On the plane of the mouth: left, up, in. */
  const pt = (v: number, s: number): P2 => at(at(p.at, left, v), u, s), z = (h: number): number => bed + h * m

  // ── The bore ───────────────────────────────────────────────────────────────
  const n = p.bore.length, s = [0]
  for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(p.bore[i].x - p.bore[i - 1].x, p.bore[i].y - p.bore[i - 1].y))
  const nrm = p.bore.map((_, i): P2 => { if (i === 0) return left; const a = p.bore[i - 1], b = p.bore[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: -(b.y - a.y) / l, y: (b.x - a.x) / l } })
  /** Daylight near the mouth, then what the lamps give: never black, and never as bright as outside. */
  const light = (d: number): number => 0.8 + 0.75 * Math.max(0, 1 - d / 34) ** 2
  const zs = p.bore.map((b) => f.z(b.bedM, b.groundM))
  const on = (i: number, v: number): P2 => at(p.bore[i], nrm[i], v)
  /** Between two sections: `a`, `b` their [left, up] at the near and the far one. */
  const lay = (i: number, a: readonly [number, number], b: readonly [number, number], c: RGB, nor: readonly [number, number], k = 1, glow = false, t0 = 0, t1 = 1, tb = t0): void => {
    const w = nrm[i], N: RGB = [w.x * nor[0], w.y * nor[0], nor[1]], mix = (q: P2, r: P2, t: number): P2 => ({ x: q.x + (r.x - q.x) * t, y: q.y + (r.y - q.y) * t })
    const [a0, a1, b0, b1] = [on(i, a[0]), on(i + 1, a[0]), on(i, b[0]), on(i + 1, b[0])], zz = (t: number, h: number): number => zs[i] + (zs[i + 1] - zs[i]) * t + h * m
    const L0 = glow ? k : k * light(s[i] + (s[i + 1] - s[i]) * t0), L1 = glow ? k : k * light(s[i] + (s[i + 1] - s[i]) * t1)
    sink.quad([mix(a0, a1, t0), mix(a0, a1, t1), mix(b0, b1, t1), mix(b0, b1, tb)], [zz(t0, a[1]), zz(t1, a[1]), zz(t1, b[1]), zz(tb, b[1])], N, c, [L0, L1, L1, L0], LAMP_LIT)
  }
  const edge = road ? Math.min(way?.halfWidthM ?? H, H - 0.75) : 0
  for (let i = 0; i + 1 < n; i++) {
    const mid = (s[i] + s[i + 1]) / 2
    for (let j = 0; j + 1 < line.length; j++) {
      const a = line[j], b = line[j + 1], dv = b[0] - a[0], dh = b[1] - a[1], l = Math.hypot(dv, dh)
      if (l < 0.01) continue
      const nor: [number, number] = [dh / l * (a[0] + b[0] > 0 ? -1 : 1) * Math.sign(dh * (a[0] + b[0]) || 1), -Math.abs(dv) / l], hm = (a[1] + b[1]) / 2
      // In at the foot, down at the crown.
      nor[0] = Math.abs(dh / l) * (a[0] + b[0] > 0 ? -1 : 1)
      // A flute is cut back over the first section and more: along its slant, not in steps.
      const from = (h: number): number => Math.max(0, Math.min(1, (begins(h) - s[i]) / (s[i + 1] - s[i]))), start = from(a[1]), startB = from(b[1])
      if (start >= 1 && startB >= 1) continue
      const c = road && hm < 3.4 && hm > 0.9 ? PANEL : hm > 3.4 ? VAULT : LINING
      // A joint where one ring of the lining meets the next, every twelve metres.
      lay(i, a, b, c, nor, hm > C * 0.8 ? 0.82 : 1, false, start, 1, startB)
      if (Math.floor(mid / 12) !== Math.floor((mid - (s[i + 1] - s[i])) / 12)) lay(i, [a[0] * 0.997, a[1] - 0.01], [b[0] * 0.997, b[1] - 0.01], DARK, nor, 1.4, false, 0.46, 0.5)
    }
    lay(i, [H, 0.2], [-H, 0.2], road ? ASPHALT : DARK, [0, 1], 1.5)
    if (road) {
      for (const k of [1, -1] as const) {
        lay(i, [k * edge, 0.42], [k * H, 0.42], KERB, [0, 1], 0.9); lay(i, [k * edge, 0.2], [k * edge, 0.42], KERB, [-k, 0], 1.1)
        lay(i, [k * (edge - 0.28), 0.225], [k * (edge - 0.43), 0.225], PAINT, [0, 1], 1.15)
        lay(i, [k * (edge + 0.02), 0.425], [k * (edge + 0.1), 0.425], AMBER, [0, 1], 0.7, true, 0.48, 0.52)
      }
      const lanes = Math.max(1, Math.round((2 * edge) / 3.6))
      for (let j = 1; j < lanes; j++) { const v = edge * ((2 * j) / lanes - 1); if (i % 3 !== 2) lay(i, [v + 0.07, 0.225], [v - 0.07, 0.225], PAINT, [0, 1], 1.15) }
    }
    // Lamps: a close row where the eye comes in from the sun, then one in three.
    const lamp = i > 0 && (s[i] < 36 || i % 3 === 0), hang = C - 0.35 - 0.12 * H
    if (lamp) for (const v of H > 3.4 ? [H * 0.34, -H * 0.34] : [0]) lay(i, [v + 0.19, hang], [v - 0.19, hang], LAMP, [0, -1], Math.max(0.35, Math.exp(-s[i] / 120)), true, 0.2, 0.75)
    // The tray of the cables, along both sides.
    for (const k of [1, -1] as const) { const [v, h] = [k * H * 0.9, Math.min(C - 1.6, 4.3)]; if (i > 0) { lay(i, [v, h], [v - k * 0.36, h], TRAY, [0, -1]); lay(i, [v - k * 0.36, h], [v - k * 0.36, h + 0.12], TRAY, [-k, 0], 1.3) } }
    if (!road) continue
    const here = (d: number): boolean => s[i] <= d && s[i + 1] > d
    // An emergency post: a lit board over the pavement and its red cabinet.
    if (here(26) || here(76) || here(126)) for (const k of [1, -1] as const) {
      lay(i, [k * (H - 0.06), 1], [k * (H - 0.06), 2.3], RED, [-k, 0], 1.6, false, 0.3, 0.55); lay(i, [k * (H - 0.5), 2.7], [k * (H - 0.5), 3.15], GREEN, [-k, 0], 1, true, 0.25, 0.6)
      const q = on(i, k * (H - 0.5)), r = on(i, k * (H - 0.05))
      sink.quad([q, r, r, q], [zs[i] + 2.62 * m, zs[i] + 2.62 * m, zs[i] + 3.22 * m, zs[i] + 3.22 * m], [back.x, back.y, 0], GREEN, [1, 1, 1, 1], LAMP_LIT)
    }
    if ((here(52) || here(112)) && H > 3.8) for (const v of [1.05, -1.05]) fan(i, v)
    // Over each lane, open or shut.
    if (here(9) || here(90)) { const g = Math.max(1, Math.round((2 * edge) / 3.6)); for (let j = 0; j < g; j++) { const v = edge * ((2 * j + 1) / g - 1), hh = C - 1.75 - Math.abs(v) * 0.18, q = on(i, v + 0.32), r = on(i, v - 0.32); sink.quad([q, r, r, q], [zs[i] + hh * m, zs[i] + hh * m, zs[i] + (hh + 0.64) * m, zs[i] + (hh + 0.64) * m], [back.x, back.y, 0], DARK, [0.5, 0.5, 0.5, 0.5], LAMP_LIT); const a = at(on(i, v + 0.09), back, 0.03), b = at(on(i, v - 0.09), back, 0.03); sink.quad([a, b, b, a], [zs[i] + (hh + 0.1) * m, zs[i] + (hh + 0.1) * m, zs[i] + (hh + 0.54) * m, zs[i] + (hh + 0.54) * m], [back.x, back.y, 0], GREEN, [1, 1, 1, 1], LAMP_LIT) } }
  }
  function fan(i: number, v: number): void {
    const c = at(p.bore[i], nrm[i], v), h = C - 1.02, R = 0.46, L = 2.6, e = at(c, { x: nrm[i].y, y: -nrm[i].x }, L), k = 0.9
    const q = (o: P2, a: number, r = R): P2 => at(o, nrm[i], Math.cos(a) * r), hh = (a: number, r = R): number => zs[i] + (h + Math.sin(a) * r) * m
    for (let j = 0; j < 10; j++) {
      const a = (j / 10) * 2 * Math.PI, b = ((j + 1) / 10) * 2 * Math.PI, w = (a + b) / 2
      sink.quad([q(c, a), q(e, a), q(e, b), q(c, b)], [hh(a), hh(a), hh(b), hh(b)], [nrm[i].x * Math.cos(w), nrm[i].y * Math.cos(w), Math.sin(w)], STEEL, [k, k, k, k], LAMP_LIT)
      sink.tri([c, q(c, a, R * 0.82), q(c, b, R * 0.82)], [zs[i] + h * m, hh(a, R * 0.82), hh(b, R * 0.82)], [back.x, back.y, 0], DARK, [0.5, 0.5, 0.5], LAMP_LIT)
    }
  }
  { // Its end, as far as it is built: what is beyond is dark.
    const i = n - 1, k = 0.3
    for (let j = 0; j + 1 < line.length; j++) sink.tri([p.bore[i], on(i, line[j][0]), on(i, line[j + 1][0])], [zs[i], zs[i] + line[j][1] * m, zs[i] + line[j + 1][1] * m], [back.x, back.y, 0], DARK, [k, k, k], LAMP_LIT)
  }

  // ── The front ──────────────────────────────────────────────────────────────
  const ring = around(line, kind === 'stone' ? 0.62 : THICK_M), N3: RGB = [back.x, back.y, 0], foot = -0.5
  const reach = (side: number | null): number => Math.min(H + (kind === 'stone' ? 2.6 : 3.4), side ?? Infinity)
  const groundAt = (q: P2): number => (f.groundZ(q.x, q.y) - bed) / m
  // The floor goes on to the edge of what is outside.
  const sill = Math.min(0, begins(0)) - 0.7
  sink.quad([pt(H, sill), pt(-H, sill), pt(-H, 0.3), pt(H, 0.3)], [z(-0.1), z(-0.1), z(0.2), z(0.2)], UP, road ? ASPHALT : DARK, [0.9, 0.9, 0.9, 0.9])
  const eL = reach(beside.left), eR = reach(beside.right), top = C + (kind === 'stone' ? 1.9 : 1.6), stone = kind === 'stone', T = 0.7
  if (kind === 'flute' || kind === 'collar') {
    // The end of the tube: its rim, what is seen of its back, and the lining as far as the first section.
    for (let j = 0; j + 1 < line.length; j++) {
      const [a, b, A, B] = [line[j], line[j + 1], ring[j], ring[j + 1]], [sa, sb, sA, sB] = [begins(a[1]), begins(b[1]), begins(A[1]), begins(B[1])]
      const w = (a[1] + b[1]) / 2, ny = kind === 'flute' ? Math.SQRT1_2 : 0, N: RGB = kind === 'flute' ? [back.x * ny, back.y * ny, ny] : N3
      sink.quad([pt(a[0], sa), pt(b[0], sb), pt(B[0], sB), pt(A[0], sA)], [z(a[1]), z(b[1]), z(B[1]), z(A[1])], N, PALE)
      const vm = (a[0] + b[0]) / 2 / H, up: RGB = [left.x * vm, left.y * vm, Math.max(0.1, 1 - Math.abs(vm))], deep = kind === 'flute' ? 13 : 9
      sink.quad([pt(A[0], sA), pt(B[0], sB), pt(B[0], Math.max(sB, deep)), pt(A[0], Math.max(sA, deep))], [z(A[1]), z(B[1]), z(B[1]), z(A[1])], up, CONCRETE)
      if (kind === 'collar') { // …with a lip round the edge.
        const [P, Q] = [around(ring, 0.22)[j], around(ring, 0.22)[j + 1]]
        sink.quad([pt(A[0], sA), pt(B[0], sB), pt(Q[0], sB), pt(P[0], sA)], [z(A[1]), z(B[1]), z(Q[1]), z(P[1])], N3, PALE)
        sink.quad([pt(P[0], sA), pt(Q[0], sB), pt(Q[0], sB + 0.7), pt(P[0], sA + 0.7)], [z(P[1]), z(Q[1]), z(Q[1]), z(P[1])], up, PALE)
      }
      if (Math.min(sa, sb) < 0) { const k = 0.95, inn: RGB = [-left.x * vm, -left.y * vm, -Math.max(0.05, 1 - Math.abs(vm))]; sink.quad([pt(a[0], Math.min(0, sa)), pt(b[0], Math.min(0, sb)), pt(b[0], 0), pt(a[0], 0)], [z(a[1]), z(b[1]), z(b[1]), z(a[1])], inn, w < 3.4 && w > 0.9 ? PANEL : VAULT, [k, k, k * 0.9, k * 0.9], UP) }
    }
    // Low walls that hold the foot of the slope beside the tube.
    for (const [k, side] of [[1, beside.left], [-1, beside.right]] as const) wing(k * (H + THICK_M), kind === 'flute' ? 2.2 : C * 0.62, side === null ? 9 : Math.max(0, side - H - THICK_M), kind === 'flute' ? -1 : -OUT_M + 0.4, side !== null)
    signs()
    return
  }
  const face = (v0: number, v1: number, h0: number, h1: number, H0: number, H1: number, c: RGB, k0 = 0.92, k1 = 1): void => sink.quad([pt(v0, 0), pt(v1, 0), pt(v1, 0), pt(v0, 0)], [z(h0), z(h1), z(H1), z(H0)], N3, c, [k0, k0, k1, k1], undefined, stone ? 0 : Math.max(1, Math.round(Math.abs(v1 - v0) / 2.4)))
  if (stone) courses(); else {
    face(eL, H, foot, foot, top, top, CONCRETE, 0.84); face(-H, -eR, foot, foot, top, top, CONCRETE, 0.84)
    for (let j = 1; j + 2 < line.length; j++) face(line[j][0], line[j + 1][0], line[j][1], line[j + 1][1], top, top, CONCRETE)
  }
  // The ring round the arch, a hand proud of the wall: cut blocks, or a band of concrete.
  const proud = stone ? 0.16 : 0.1
  for (let j = 0; j + 1 < line.length; j++) {
    const [a, b, A, B] = [line[j], line[j + 1], ring[j], ring[j + 1]], key = stone && j === (line.length >> 1) - 1, c = stone ? STONES[(j * 3 + 1) % 4] : PALE, k = stone ? (key ? 1.5 : 1.22 + (j % 2) * 0.14) : 1
    sink.quad([pt(a[0], -proud), pt(b[0], -proud), pt(B[0], -proud), pt(A[0], -proud)], [z(a[1]), z(b[1]), z(B[1]), z(A[1])], N3, c, [k, k, k, k])
    const vm = (a[0] + b[0]) / 2 / H, out: RGB = [left.x * vm, left.y * vm, Math.max(0.05, 1 - Math.abs(vm))]
    sink.quad([pt(A[0], -proud), pt(B[0], -proud), pt(B[0], 0), pt(A[0], 0)], [z(A[1]), z(B[1]), z(B[1]), z(A[1])], out, c)
    sink.quad([pt(a[0], -proud), pt(b[0], -proud), pt(b[0], 0.02), pt(a[0], 0.02)], [z(a[1]), z(b[1]), z(b[1]), z(a[1])], [-out[0], -out[1], -out[2]], c, [0.8, 0.8, 0.8, 0.8], UP)
  }
  // The coping, the thickness of the wall and its back.
  const cap = 0.42, lip = 0.22
  sink.quad([pt(eL, -lip), pt(-eR, -lip), pt(-eR, -lip), pt(eL, -lip)], [z(top), z(top), z(top + cap), z(top + cap)], N3, stone ? STONES[1] : PALE, [1.15, 1.15, 1.2, 1.2])
  sink.down([pt(eL, 0), pt(-eR, 0), pt(-eR, -lip), pt(eL, -lip)], [z(top), z(top), z(top), z(top)], stone ? STONES[1] : PALE)
  sink.flat([pt(eL, -lip), pt(-eR, -lip), pt(-eR, T + 0.1), pt(eL, T + 0.1)], [z(top + cap), z(top + cap), z(top + cap), z(top + cap)], stone ? STONES[1] : PALE)
  sink.wall(pt(eL, T), pt(-eR, T), z(foot), z(foot), z(top + cap), z(top + cap), u, CONCRETE)
  if (beside.left === null) sink.wall(pt(eL, -lip), pt(eL, T), z(foot), z(foot), z(top + cap), z(top + cap), left, stone ? STONES[2] : CONCRETE)
  if (beside.right === null) sink.wall(pt(-eR, -lip), pt(-eR, T), z(foot), z(foot), z(top + cap), z(top + cap), { x: -left.x, y: -left.y }, stone ? STONES[2] : CONCRETE)
  // A railing on it: people walk over a tunnel.
  sink.handrail(pt(eL, 0.25), pt(-eR, 0.25), z(top + cap), z(top + cap), 1.05)
  for (const [k, e, side] of [[1, eL, beside.left], [-1, eR, beside.right]] as const) if (side === null) wing(k * e, top, 13, 0.1, false)
  signs()

  /** A wall of stone in courses, its blocks each of their own tone: cut round the arch. */
  function courses(): void {
    const inner = (h: number): number => { if (h <= line[1][1]) return H + 0.6; for (let j = 1; j + 1 <= line.length >> 1; j++) if (ring[j + 1][1] >= h) { const t = (h - ring[j][1]) / (ring[j + 1][1] - ring[j][1] || 1); return Math.max(0, ring[j][0] + (ring[j + 1][0] - ring[j][0]) * t) } return 0 }
    const deep = 0.62, rows = Math.ceil((top - foot) / deep)
    for (let r = 0; r < rows; r++) {
      const h0 = foot + r * deep, h1 = Math.min(top, h0 + deep), v0 = Math.min(inner(h0), inner(h1)) * 0.97
      for (const [k, e] of [[1, eL], [-1, eR]] as const) {
        const w = e - v0, parts = Math.max(1, Math.round(w / 1.25)), shift = r % 2 ? 0.5 : 0
        for (let q = 0; q < parts + (shift ? 1 : 0); q++) {
          const a = v0 + (w * Math.max(0, q - shift)) / parts, b = v0 + (w * Math.min(parts, q + 1 - shift)) / parts
          if (b - a < 0.05) continue
          const t = variate(`${p.wayId}${k}${r}:${q}`, 852), c = STONES[Math.floor(t * 4)], g = 0.92 + 0.2 * variate(`${r}:${q}${k}`, 853)
          sink.quad([pt(k * a, 0), pt(k * b, 0), pt(k * b, 0), pt(k * a, 0)], [z(h0), z(h0), z(h1), z(h1)], N3, c, [g * 0.86, g * 0.86, g, g])
        }
      }
    }
  }
  /** A wall that holds the slope beside the front, going down with it. */
  function wing(v: number, high: number, long: number, from: number, level: boolean): void {
    if (long < 0.4) return
    const k = Math.sign(v), all = Math.max(1, Math.round(long / 2.2)), whole = long, dir = (d: number): P2 => pt(v + k * d * (level ? 1 : 0.93), from - (level ? 0 : d * 0.36)), c = stone ? STONES[1] : CONCRETE
    // Down with the slope it holds, and never up again.
    const tops: number[] = []
    for (let i = 0; i <= all; i++) { const d = (whole * i) / all; tops.push(level ? high : Math.min(tops[i - 1] ?? high, Math.max(high - d * 0.62, Math.min(high, groundAt(dir(d)) + 0.55)))) }
    const nx = level ? 0 : 0.36, nn = Math.hypot(1, nx), nor: P2 = { x: (back.x - left.x * k * nx) / nn, y: (back.y - left.y * k * nx) / nn }
    // It ends where the ground before it is as high as what it holds: past there it was a kerb across a street.
    let parts = all
    if (!level) for (let i = 1; i <= all; i++) if (tops[i] - groundAt(at(dir((whole * i) / all), nor, 0.7)) < ENDS_M) { parts = i - (tops[i - 1] - groundAt(at(dir((whole * (i - 1)) / all), nor, 0.7)) < ENDS_M ? 1 : 0); break }
    if (parts === 0) return
    long = (whole * parts) / all
    for (let i = 0; i < parts; i++) {
      const d0 = (long * i) / parts, d1 = (long * (i + 1)) / parts, a = dir(d0), b = dir(d1), low0 = Math.min(foot, groundAt(a) - 0.6), low1 = Math.min(foot, groundAt(b) - 0.6), t0 = tops[i], t1 = tops[i + 1]
      if (!stone) sink.wall(a, b, z(low0), z(low1), z(t0), z(t1), nor, c, 0.86, 1)
      // The courses lie on the whole wall: cut along its slope they leave its corners open.
      else sink.wall(at(a, nor, -0.03), at(b, nor, -0.03), z(low0), z(low1), z(t0), z(t1), nor, STONES[3], 0.9, 1)
      if (stone) for (let h = Math.min(low0, low1), row = 0; h < Math.max(t0, t1); h += 0.62, row++) {
        const cut = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v)), g = 0.86 + 0.24 * variate(`${row}:${i}${k}`, 854), w = (row % 2) * 0.5, q = { x: a.x + (b.x - a.x) * (0.5 + w * 0.4), y: a.y + (b.y - a.y) * (0.5 + w * 0.4) }, lq = (low0 + low1) / 2, tq = t0 + (t1 - t0) * (0.5 + w * 0.4)
        sink.quad([a, q, q, a], [z(cut(h, low0, t0)), z(cut(h, lq, tq)), z(cut(h + 0.62, lq, tq)), z(cut(h + 0.62, low0, t0))], [nor.x, nor.y, 0], STONES[(row + i) % 4], [g, g, g, g])
        sink.quad([q, b, b, q], [z(cut(h, lq, tq)), z(cut(h, low1, t1)), z(cut(h + 0.62, low1, t1)), z(cut(h + 0.62, lq, tq))], [nor.x, nor.y, 0], STONES[(row * 3 + i + 1) % 4], [g, g, g, g])
      }
      const a2 = at(a, nor, -0.45), b2 = at(b, nor, -0.45), a1 = at(a, nor, 0.1), b1 = at(b, nor, 0.1)
      sink.flat([a1, b1, b2, a2], [z(t0 + 0.2), z(t1 + 0.2), z(t1 + 0.2), z(t0 + 0.2)], stone ? STONES[1] : PALE); sink.wall(a1, b1, z(t0), z(t1), z(t0 + 0.2), z(t1 + 0.2), nor, stone ? STONES[3] : PALE)
      sink.wall(a2, b2, z(low0), z(low1), z(t0 + 0.2), z(t1 + 0.2), { x: -nor.x, y: -nor.y }, c)
    }
    if (!level) { const e = dir(long); sink.wall(at(e, nor, 0.1), at(e, nor, -0.45), z(Math.min(foot, groundAt(e) - 0.6)), z(Math.min(foot, groundAt(e) - 0.6)), z(tops[parts] + 0.2), z(tops[parts] + 0.2), at({ x: 0, y: 0 }, left, k), c) }
  }
  /** What a driver is told: the tunnel's own sign, and the lamp that shuts it. */
  function signs(): void {
    if (!road || way?.halfWidthM === undefined || way.halfWidthM < 2.4) return
    // On the right of whoever goes in, where nothing else stands.
    const v = -(way.halfWidthM + 1.1), d = -14, o = pt(v, d), g = Math.max(-1.5, Math.min(2.5, groundAt(o)))
    if (twin && beside.right !== null && beside.right < way.halfWidthM + 1.6) return
    const post = (q: P2, h: number): void => { for (const [a, b, nn] of [[left, u, back], [u, left, left]] as const) for (const k of [1, -1]) sink.wall(at(at(q, a, -0.05), b, -0.05 * k), at(at(q, a, 0.05), b, -0.05 * k), z(g - 0.4), z(g - 0.4), z(g + h), z(g + h), { x: nn.x * k, y: nn.y * k }, STEEL) }
    const plate = (h0: number, h1: number, w: number, c: RGB, out: number): void => sink.quad([at(at(o, left, w), back, out), at(at(o, left, -w), back, out), at(at(o, left, -w), back, out), at(at(o, left, w), back, out)], [z(g + h0), z(g + h0), z(g + h1), z(g + h1)], N3, c)
    post(o, 3); plate(1.95, 2.95, 0.5, WHITE, 0.07); plate(2, 2.9, 0.45, BLUE, 0.08)
    sink.quad([at(at(o, left, 0.5), back, 0.05), at(at(o, left, -0.5), back, 0.05), at(at(o, left, -0.5), back, 0.05), at(at(o, left, 0.5), back, 0.05)], [z(g + 1.95), z(g + 1.95), z(g + 2.95), z(g + 2.95)], [u.x, u.y, 0], STEEL)
    const arch = vaultLine(0.3, 0.62, 8)
    for (let j = 0; j + 1 < arch.length; j++) { const q = at(o, back, 0.09), c = at(q, left, 0); sink.tri([c, at(q, left, arch[j][0]), at(q, left, arch[j + 1][0])], [z(g + 2.1), z(g + 2.1 + arch[j][1]), z(g + 2.1 + arch[j + 1][1])], N3, WHITE) }
    for (let j = 0; j + 1 < arch.length; j++) { const q = at(o, back, 0.1); sink.tri([q, at(q, left, arch[j][0] * 0.62), at(q, left, arch[j + 1][0] * 0.62)], [z(g + 2.1), z(g + 2.1 + arch[j][1] * 0.72), z(g + 2.1 + arch[j + 1][1] * 0.72)], N3, BLUE) }
  }
}

/**
 * What shuts the hill off from the opening of a vault: laid over it like the lid over a
 * cutting (road-structures lidMesh), it lets the bore be seen where the relief, too coarse
 * for a portal, would run across it. Triangles, metres and scene z, facing out.
 */
export function mouthLid(p: Portal, way: EarthWay | undefined, twin: boolean, bedZ: number, mToN: number): number[] {
  if (!p.vault) return []
  const u = p.into, left: P2 = { x: -u.y, y: u.x }, line = vaultLine(p.vault.halfM, p.vault.crownM), kind = frontKind(way, p.vault.halfM, twin), out: number[] = []
  const lean = kind === 'flute' ? LEAN : 0, from = kind === 'flute' ? -1.2 : kind === 'collar' ? -OUT_M : 0
  const q = ([v, h]: readonly [number, number]): [number, number, number] => { const d = from + h * lean - 0.06, a = at(at(p.at, left, v), u, d); return [a.x * mToN, a.y * mToN, bedZ + h * mToN] }
  const c = q([0, 0])
  // From the left foot over the crown to the right one, seen from outside: against the clock from below.
  for (let j = 0; j + 1 < line.length; j++) out.push(...c, ...q(line[j + 1]), ...q(line[j]))
  return out
}
