// ─── japanese-halls ───────────────────────────────────────────────────────────
// WHOLE BUILDINGS OF A SHRINE OR A TEMPLE, from an outline and what it is:
// halls, small shrines, gates of one and two storeys, pagodas, belfries, basins,
// covered galleries. japanese-precincts says which and where it looks;
// building-mesh puts the triangles in the city's one mesh.
//
// The outline is taken for the EDGE OF THE ROOF: that is what the aerial photo
// it was drawn from shows. The walls stand back from it. Bays, floor height,
// the pitch and the paint are typical for the kind and the size: ESTIMATES
// (`style.sacred.estimated`), and a mapped height scales them.
//
// PURE: metres round the outline's middle in, triangles out.

import { greatBuddha, type GreatFigure } from './great-buddha'
import type { P2, RGB } from './building-soup'
import { wings } from './japanese-wings'
import { basin, finials, Kit, lantern, place, roof, slopeAt, TONE, torii, type P3, type RoofKind, type RoofSpec, type ToriiSpec } from './japanese-kit'

export type SacredForm = 'hall' | 'shrine' | 'hokora' | 'gate' | 'towergate' | 'pagoda' | 'belfry' | 'basin' | 'pavilion' | 'corridor' | 'torii' | 'lantern' | 'wings' | 'figure' | 'yagura' | 'kura'

export interface SacredStyle {
  form: SacredForm
  faith: 'shinto' | 'buddhist'
  /** Compass bearing its front looks to. */
  frontDeg: number
  paint: 'vermilion' | 'timber'
  cover: 'tile' | 'copper' | 'bark'
  storeys?: number
  /** Which of the typical variants, from the id. */
  seed: number
  /** A gable was mapped: no hips. */
  gabled?: boolean
  torii?: ToriiSpec
  /** The great seated figure of a temple (great-buddha). */
  figure?: { of: GreatFigure; bronze: boolean }
  /** Everything but the outline and the mapped tags is typical for its kind. */
  estimated: true
}

export interface Paint { post: RGB; beam: RGB; wall: RGB; panel: RGB; bars: RGB; edge: RGB; under: RGB; gable: RGB; rail: RGB; tile: RGB; ridge: RGB }

function paintOf(s: SacredStyle): Paint {
  const tile: RGB = s.cover === 'copper' ? TONE.copper : s.cover === 'bark' ? TONE.bark : s.seed % 3 ? TONE.tile : TONE.tilePale
  const ridge: RGB = s.cover === 'tile' ? [tile[0] * 0.88, tile[1] * 0.88, tile[2] * 0.88] : s.cover === 'bark' ? TONE.tile : [tile[0] * 0.82, tile[1] * 0.82, tile[2] * 0.82]
  return s.paint === 'vermilion'
    ? { post: TONE.vermilion, beam: TONE.vermilion, wall: TONE.plaster, panel: TONE.vermilionDark, bars: TONE.lattice, edge: TONE.vermilion, under: TONE.vermilion, gable: TONE.plaster, rail: TONE.vermilion, tile, ridge }
    : { post: TONE.timber, beam: TONE.timber, wall: TONE.plaster, panel: TONE.board, bars: TONE.timberDark, edge: s.seed % 2 ? TONE.timberPale : TONE.timber, under: s.seed % 2 ? TONE.timberPale : TONE.board, gable: s.faith === 'shinto' ? TONE.board : TONE.plaster, rail: TONE.timber, tile, ridge }
}

/** The smallest box round the outline, turned so that −y is the side nearest to where it looks. */
export function sacredBox(ring: ReadonlyArray<P2>, front: P2): { c: P2; w: number; d: number; front: P2; fill: number } {
  let best = { area: Infinity, u: { x: 1, y: 0 }, lo: [0, 0], hi: [0, 0] }
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l < 0.05) continue
    const u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, p = ring.map((q) => q.x * u.x + q.y * u.y), q = ring.map((o) => -o.x * u.y + o.y * u.x)
    const lo = [Math.min(...p), Math.min(...q)], hi = [Math.max(...p), Math.max(...q)], area = (hi[0] - lo[0]) * (hi[1] - lo[1])
    if (area < best.area - 1e-6) best = { area, u, lo, hi }
  }
  const { u, lo, hi } = best, v = { x: -u.y, y: u.x }, m = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2]
  const ways = [[u, 0], [v, 1], [{ x: -u.x, y: -u.y }, 0], [{ x: -v.x, y: -v.y }, 1]] as const
  const [f, along] = ways.reduce((p, q) => (q[0].x * front.x + q[0].y * front.y > p[0].x * front.x + p[0].y * front.y ? q : p))
  const su = hi[0] - lo[0], sv = hi[1] - lo[1]
  let twice = 0
  for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; twice += a.x * b.y - b.x * a.y }
  return { c: { x: u.x * m[0] + v.x * m[1], y: u.y * m[0] + v.y * m[1] }, w: along ? su : sv, d: along ? sv : su, front: f, fill: Math.abs(twice / 2) / Math.max(1e-6, su * sv) }
}

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v))
const eaveThick = (b: number): number => 0.12 + Math.min(b, 12) * 0.028
/** Where the eave is, for the soffit to meet the top of the wall. */
const eaveOver = (wallTop: number, b: number, out: number): number => wallTop + eaveThick(b) - Math.min(0.9, out * 0.24)

/** A roof on a body of any proportion: its ridge runs along the longer side. */
function cap(out: Kit, p: Paint, kind: RoofKind, w2: number, d2: number, wa: number, wb: number, wallTop: number, pitch: number, fine: boolean, s = 0.42, lift?: number): RoofSpec & { turned: boolean } {
  const turned = d2 > w2 * 1.001, a = turned ? d2 : w2, b = turned ? w2 : d2
  const r: RoofSpec = {
    kind, a, b, z: eaveOver(wallTop, b, Math.max(w2 - wa, d2 - wb)), rise: b * pitch, lift: lift ?? (kind === 'gable' ? 0 : 0.16 + b * 0.055), s: b * s,
    wa: turned ? wb : wa, wb: turned ? wa : wb, tone: p.tile, edge: p.edge, under: p.under, gable: p.gable, ridge: p.ridge, fine,
  }
  const k = new Kit(); roof(k, r)
  add(out, turned ? place(k, { x: 0, y: 0 }, { x: 1, y: 0 }) : k)
  return { ...r, turned }
}

function add(out: Kit, s: Kit, x = 0, y = 0, z = 0): void {
  out.pad(); s.pad()
  for (let i = 0; i < s.pos.length; i += 3) out.pos.push(s.pos[i] + x, s.pos[i + 1] + y, s.pos[i + 2] + z)
  for (const v of s.nor) out.nor.push(v)
  for (const v of s.col) out.col.push(v)
  for (const v of s.uv) out.uv.push(v)
}

/** The four faces of a body, each with `t` to the right and `d` out of the wall. */
const faces = (wa: number, wb: number): Array<{ half: number; at(t: number, d: number, z: number): P3 }> => [
  { half: wa, at: (t, d, z) => [t, -wb - d, z] }, { half: wb, at: (t, d, z) => [wa + d, t, z] },
  { half: wa, at: (t, d, z) => [-t, wb + d, z] }, { half: wb, at: (t, d, z) => [-wa - d, -t, z] },
]

const bays = (half: number, size: number, odd: boolean): number => { const n = Math.max(1, Math.round((2 * half) / size)); return odd && n % 2 === 0 ? (n > 2 ? n - 1 : 1) : n }

type Fill = 'open' | 'lattice' | 'plaster' | 'board'

/** Posts, beams and what is between them, one storey of a body. */
function storey(out: Kit, p: Paint, wa: number, wb: number, z0: number, z1: number, bay: number, fine: boolean, fill: (side: number, i: number, n: number) => Fill): number {
  const r = clamp(0.085 + bay * 0.034, 0.08, 0.34), H = z1 - z0, door = z0 + H * 0.70
  let front = 1
  faces(wa, wb).forEach((f, side) => {
    const n = bays(f.half, bay, side % 2 === 0), step = (2 * f.half) / n
    if (side === 0) front = n
    const pane = (t0: number, t1: number, a: number, b: number, t: RGB, d = 0): void => out.quad(f.at(t0, d, a), f.at(t1, d, a), f.at(t1, d, b), f.at(t0, d, b), t)
    for (let i = 0; i < n; i++) {
      const t0 = -f.half + i * step, t1 = t0 + step, what = fill(side, i, n)
      pane(t0, t1, door, z1, p.wall)
      pane(t0, t1, z0, door, what === 'open' ? TONE.inside : what === 'plaster' ? p.wall : what === 'board' ? p.panel : TONE.inside)
      if (what === 'plaster') pane(t0, t1, z0, z0 + H * 0.16, p.panel, 0.03)
      if (!fine) { if (what === 'lattice') pane(t0 + step * 0.12, t1 - step * 0.12, z0, door - H * 0.05, p.bars, 0.03); continue }
      if (what === 'lattice') {
        // Boards to the knee, then bars with the dark behind them.
        const k = clamp(Math.round(step / 0.34), 4, 9)
        pane(t0, t1, z0, z0 + H * 0.2, p.bars === TONE.lattice ? p.panel : p.bars, 0.04)
        for (let j = 0; j < k; j++) { const c = t0 + ((j + 0.5) * step) / k, w = (step / k) * 0.27; pane(c - w, c + w, z0 + H * 0.2, door, p.bars, 0.05) }
        for (const h of [0.36, 0.52]) pane(t0, t1, z0 + H * h, z0 + H * (h + 0.018), p.bars, 0.055)
      } else if (what === 'open') {
        // The leaves stand folded against the posts.
        for (const e of [0, 1]) pane(e ? t1 - step * 0.2 : t0, e ? t1 : t0 + step * 0.2, z0, door, p.panel, 0.05)
      } else if (what === 'board') pane(t0 + step * 0.48, t0 + step * 0.52, z0, door, p.bars, 0.03)
    }
    for (const [z, h, w] of [[z0 + 0.06, 0.13, 0.1], [door, 0.10 + H * 0.022, 0.11], [z1 - H * 0.05, 0.12 + H * 0.03, 0.14]] as const) out.bar(f.at(-f.half - 0.12, w * 0.6, z), f.at(f.half + 0.12, w * 0.6, z), w * 1.5, h, p.beam)
    for (let i = 0; i < n; i++) {
      const [x, y] = f.at(-f.half + i * step, 0, 0)
      if (fine) out.drum(x, y, r, r, z0 - 0.02, z1, 8, p.post, true, false); else out.box({ x, y }, { x: 1, y: 0 }, r, r, z0, z1, p.post)
      if (!fine) continue
      // Brackets: each step carries the next one further out.
      for (const k of [1, 2]) out.bar(f.at(-f.half + i * step, 0, z1 - H * 0.11 + k * r * 0.8), f.at(-f.half + i * step, r * (1.4 + k * 1.7), z1 - H * 0.11 + k * r * 0.8), r * 0.9, r * 0.75, p.beam, TONE.plaster)
      out.bar(f.at(-f.half + i * step - r * 2.5, r * 0.9, z1 - H * 0.075), f.at(-f.half + i * step + r * 2.5, r * 0.9, z1 - H * 0.075), r * 0.9, r * 0.8, p.beam, TONE.plaster)
    }
  })
  return front
}

/** A railing from `a` to `b` on a floor: posts, three rails, the top one past the corner. */
function railing(out: Kit, a: P3, b: P3, h: number, t: RGB, knobs = false): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1])
  if (l < 0.5) return
  const n = Math.max(1, Math.round(l / 1.9)), at = (k: number, z: number): P3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + z], past = 0.18 / l
  out.bar(at(-past, h), at(1 + past, h), 0.09, 0.08, t); out.bar(at(0, h * 0.62), at(1, h * 0.62), 0.06, 0.05, t); out.bar(at(0, 0.09), at(1, 0.09), 0.08, 0.07, t)
  for (let i = 0; i <= n; i++) {
    const p = at(i / n, 0), end = i === 0 || i === n
    out.box({ x: p[0], y: p[1] }, { x: 1, y: 0 }, end ? 0.07 : 0.045, end ? 0.07 : 0.045, p[2], p[2] + h * (end && knobs ? 1.22 : 1), t)
    if (end && knobs) out.drum(p[0], p[1], 0.085, 0.01, p[2] + h * 1.22, p[2] + h * 1.45, 6, TONE.gold)
  }
}

/** Rope of straw with its paper streamers, between two points. */
function rope(out: Kit, x: number, y: number, z: number, thick: number): void {
  const n = 6, straw: RGB = [0.44, 0.34, 0.165], at = (i: number): P3 => { const k = i / n; return [k * x, y, z - 0.24 * (1 - k * k)] }
  for (let i = -n; i < n; i++) out.bar(at(i), at(i + 1), thick * (1.25 - 0.6 * Math.abs((i + 0.5) / n)), thick * (1.25 - 0.6 * Math.abs((i + 0.5) / n)), straw)
  for (const i of [-4, -1.4, 1.4, 4]) { const p = at(i), w = 0.10; for (let j = 0; j < 3; j++) out.leaf([p[0] - w + j * 0.05, y - thick * 0.7, p[2] - 0.26 - j * 0.2], [p[0] + w + j * 0.05, y - thick * 0.7, p[2] - 0.26 - j * 0.2], [p[0] + w + j * 0.05, y - thick * 0.7, p[2] - 0.05 - j * 0.2], [p[0] - w + j * 0.05, y - thick * 0.7, p[2] - 0.05 - j * 0.2], [0.82, 0.81, 0.77]) }
}

function hall(s: SacredStyle, w: number, d: number, heightM: number | null, skirt: number, fine: boolean): Kit {
  const out = new Kit(), p = paintOf(s), w2 = w / 2, d2 = d / 2, small = Math.min(w, d), little = s.form === 'shrine'
  const e = clamp(small * 0.15, 0.45, 4), wa = w2 - e, wb = d2 - e, big = small > 24
  const raised = s.faith === 'shinto' ? clamp(0.45 + small * 0.045, 0.5, 1.6) : clamp(0.35 + small * 0.045, 0.45, 2.3)
  const kind: RoofKind = little || s.gabled ? 'gable' : s.faith === 'buddhist' && Math.max(w, d) < small * 1.18 && small < 20 ? 'tent' : s.faith === 'buddhist' && s.seed % 7 === 0 ? 'hip' : 'irimoya'
  const pitch = kind === 'gable' ? 0.82 : kind === 'tent' ? 0.72 : 0.80
  const b = Math.min(w2, d2), wallM = clamp(1.7 + small * 0.17, 2.0, big ? 6.2 : 6.6)
  // A great hall has a second roof round its foot: the outline is that one's.
  const inner = big ? clamp(small * 0.15, 3.4, 8) : 0, upper = big ? clamp(small * 0.05, 1.6, 3.2) : 0
  const own = raised + wallM + (big ? inner * 0.55 + upper : 0) + (b - inner * 0.55) * pitch
  const k = heightM ? clamp(heightM / own, 0.62, 1.6) : 1, zF = raised * Math.min(1.15, k), zW = zF + wallM * k
  const ve = e * 0.60, bay = clamp(1.75 + small * 0.06, 1.7, 5.2)

  // What it stands on: stone, then a floor of boards on short posts with the dark under it.
  const stone = s.faith === 'buddhist' ? zF * 0.5 : 0.16
  out.box({ x: 0, y: 0 }, { x: 1, y: 0 }, wa + ve + e * 0.18, wb + ve + e * 0.18, -skirt, stone, TONE.stone, TONE.stone)
  out.box({ x: 0, y: 0 }, { x: 1, y: 0 }, wa, wb, stone, zF, TONE.timberDark)
  out.beam(0, 0, wa + ve, wb + ve, zF - 0.16 - small * 0.004, zF, s.paint === 'vermilion' ? TONE.timberPale : TONE.board)
  if (fine) for (const f of faces(wa + ve - 0.15, wb + ve - 0.15)) { const n = Math.max(2, Math.round((2 * f.half) / 2.2)); for (let i = 0; i < n; i++) { const [x, y] = f.at(-f.half + (2 * f.half * i) / n, 0, 0); out.box({ x, y }, { x: 1, y: 0 }, 0.09, 0.09, stone, zF - 0.16, p.post) } }

  const n = storey(out, p, wa, wb, zF, zW, bay, fine, (side, i, m) => {
    const mid = Math.abs(i - (m - 1) / 2)
    if (side === 0) return mid < (m >= 7 ? 1.6 : 0.6) ? 'open' : 'lattice'
    if (side === 2) return mid < 0.6 && m > 2 ? 'board' : 'plaster'
    return (side === 1 ? i : m - 1 - i) < Math.max(1, m * 0.4) ? 'lattice' : 'plaster'
  })

  let r: RoofSpec & { turned: boolean }
  if (big) {
    const tilt = Math.min(0.55, (2 * inner) / b)
    cap(out, p, 'skirt', w2, d2, wa, wb, zW, (inner * 0.62) / b / Math.max(0.05, tilt * 0.5) * 0.5, fine, inner / b, 0.35 + b * 0.022)
    const iw = w2 - inner * 1.0, id = d2 - inner * 1.0, base = slopeAt({ z: eaveOver(zW, b, e), rise: inner * 0.62 / Math.max(0.05, tilt * 0.5) * 0.5 }, inner / b), top = base + upper * k
    storey(out, p, iw, id, base - 0.25, top, bay, false, () => 'board')
    const ov = clamp(small * 0.085, 1.8, inner * 0.92)
    r = cap(out, p, kind, iw + ov, id + ov, iw, id, top, pitch * k, fine)
  } else r = cap(out, p, kind, w2, d2, wa, wb, zW, pitch * k, fine)
  if (kind === 'tent') {
    const t = r.z + r.rise, q = 0.22 + b * 0.03
    out.box({ x: 0, y: 0 }, { x: 1, y: 0 }, q, q, t - q * 0.8, t + q * 0.5, p.ridge); out.drum(0, 0, q * 0.35, q * 0.55, t + q * 0.5, t + q * 1.1, 8, TONE.bronze); out.drum(0, 0, q * 0.55, 0.01, t + q * 1.1, t + q * 2.2, 8, TONE.bronze)
  }
  if (s.faith === 'shinto' && fine && (kind === 'gable' || (kind === 'irimoya' && s.seed % 5 < 2)) && !big) {
    const f = new Kit(); finials(f, kind === 'gable' ? r.a : r.a - r.s + 0.3, r.z + r.rise, b, s.cover === 'copper' ? TONE.timber : p.beam)
    add(out, r.turned ? place(f, { x: 0, y: 0 }, { x: 1, y: 0 }) : f)
  }

  // The way up, under a roof of its own that runs on from the big one.
  const step = (2 * wa) / n, kw = little ? wa * 1.02 : Math.max(1.1, (step * (n >= 7 ? 3 : 1)) / 2), edge = wb + ve
  const count = clamp(Math.round(zF / 0.19), 2, 14), run = 0.31
  for (let i = 0; i < count; i++) {
    const z = zF - (zF * i) / count
    if (i > 0) out.box({ x: 0, y: -edge - run * (i - 0.5) }, { x: 1, y: 0 }, kw, run / 2, -0.3, z, s.faith === 'buddhist' && big ? TONE.stone : TONE.board)
  }
  const foot = edge + run * (count - 0.4)
  if (small > 5) {
    const main = big ? eaveOver(zW, b, e) : r.z, slope = big ? 0.5 : r.rise / b, F = d2, reach = Math.max(clamp(d * 0.09, 0.9, 3.6), foot - F + 0.7)
    const [y0, y1, y2] = [-(F - Math.min(b * 0.16, F * 0.3)), -F + 0.05, -(F + reach)], z0 = main + slope * 0.67 * (F + y0) + 0.05, z1 = main + 0.09, z2 = Math.max(2.3, z1 - reach * 0.32), half = kw + Math.min(0.8, e * 0.6), th = 0.10 + small * 0.007
    const strip = (ya: number, za: number, yb: number, zb: number): void => {
      const l = Math.hypot(yb - ya, zb - za), n: P3 = [0, (za - zb) / l, (yb - ya) / l]
      out.cover([[-half, ya, za], [half, ya, za], [half, yb, zb]], [n, n, n], p.tile, [-half, 0, half, 0, half, l]); out.cover([[-half, ya, za], [half, yb, zb], [-half, yb, zb]], [n, n, n], p.tile, [-half, 0, half, l, -half, l])
      out.quad([half, ya, za - th], [-half, ya, za - th], [-half, yb, zb - th], [half, yb, zb - th], p.under)
      out.quad([half, ya, za - th], [half, yb, zb - th], [half, yb, zb], [half, ya, za], p.edge); out.quad([-half, yb, zb - th], [-half, ya, za - th], [-half, ya, za], [-half, yb, zb], p.edge)
    }
    strip(y2, z2, y1, z1); strip(y1, z1, y0, z0)
    out.quad([-half, y2, z2 - th], [half, y2, z2 - th], [half, y2, z2], [-half, y2, z2], p.edge)
    const py = y2 + 0.45, pr = clamp(0.07 + small * 0.007, 0.08, 0.3), posts = kw > 4 ? [-1, -0.34, 0.34, 1] : [-1, 1]
    for (const i of posts) { out.box({ x: i * kw, y: py }, { x: 1, y: 0 }, pr * 1.6, pr * 1.6, -0.3, 0.16, TONE.stoneDark); out.box({ x: i * kw, y: py }, { x: 1, y: 0 }, pr, pr, 0.16, z2 - th + 0.12, p.post) }
    out.beam(0, py, kw + pr * 3.4, pr * 0.8, z2 - th - 0.42 - pr, z2 - th - 0.42 + pr, p.beam)
    if (fine) {
      for (const i of posts) out.box({ x: i * kw, y: py }, { x: 1, y: 0 }, pr * 2.4, pr * 1.2, z2 - th - 0.24, z2 - th, p.beam)
      if (s.faith === 'shinto') rope(out, kw - pr, py, z2 - th - 0.62 - pr, clamp(0.08 + small * 0.012, 0.1, 0.34))
      out.box({ x: 0, y: -edge + 0.45 }, { x: 1, y: 0 }, Math.min(1.1, kw * 0.5), 0.28, zF, zF + 0.55, TONE.timber, TONE.timberPale)
    }
  }
  if (fine && small > 7) {
    const h = clamp(0.62 + small * 0.012, 0.65, 1.0), o = ve - 0.12
    railing(out, [-wa - o, -wb - o, zF], [-kw, -wb - o, zF], h, p.rail, true); railing(out, [kw, -wb - o, zF], [wa + o, -wb - o, zF], h, p.rail, true)
    railing(out, [wa + o, -wb - o, zF], [wa + o, wb + o, zF], h, p.rail); railing(out, [-wa - o, wb + o, zF], [-wa - o, -wb - o, zF], h, p.rail)
    for (const i of [-1, 1]) out.bar([i * kw, -edge, zF + h * 0.9], [i * kw, -foot, h * 0.9 + 0.1], 0.09, 0.09, p.rail)
  }
  return out
}

/** A house for a god no bigger than a cupboard, on its stone. */
function hokora(s: SacredStyle, w: number, d: number): Kit {
  const out = new Kit(), p = paintOf(s), k = clamp(Math.min(w, d), 0.7, 3), h = 0.55 + k * 0.28
  out.box({ x: 0, y: 0 }, { x: 1, y: 0 }, k * 0.42, k * 0.42, -0.4, h * 0.6, TONE.stone)
  out.box({ x: 0, y: k * 0.04 }, { x: 1, y: 0 }, k * 0.26, k * 0.24, h * 0.6, h * 0.6 + k * 0.62, p.post)
  out.quad([-k * 0.17, -k * 0.21, h * 0.6 + k * 0.1], [k * 0.17, -k * 0.21, h * 0.6 + k * 0.1], [k * 0.17, -k * 0.21, h * 0.6 + k * 0.5], [-k * 0.17, -k * 0.21, h * 0.6 + k * 0.5], TONE.inside)
  cap(out, p, 'gable', k * 0.5, k * 0.46, k * 0.28, k * 0.24, h * 0.6 + k * 0.62, 0.85, false)
  return out
}

/** Posts in rows with a way through the middle, walls in the outer bays, a roof over it. */
/** A tower of a castle, or its granary: thick white plaster to the eaves, slits for windows, storeys that step in. */
function keep(s: SacredStyle, w: number, d: number, heightM: number | null, skirt: number, fine: boolean): Kit {
  const out = new Kit(), p = paintOf(s), n = s.form === 'kura' ? 1 : Math.max(2, Math.min(5, s.storeys ?? 2)), small = Math.min(w, d), white: RGB = [0.66, 0.65, 0.61], pitch = 0.62
  const own = n * 3.6 + small * 0.5 * pitch + 0.8, k = heightM ? clamp(heightM / own, 0.6, 1.8) : 1, e = clamp(small * 0.1, 0.55, 1.4)
  let hx = w / 2, hy = d / 2, z = 0.35
  out.box({ x: 0, y: 0 }, { x: 1, y: 0 }, hx + 0.25, hy + 0.25, -skirt, z, TONE.stone, TONE.stone)
  for (let i = 0; i < n; i++) {
    const top = z + 3.5 * k * (i ? 0.92 : 1.08)
    out.beam(0, 0, hx, hy, z, top, white)
    // Boards against the rain up to a man's height, as on the lowest floor of many.
    if (i === 0 && s.form === 'kura') for (const q of [-1, 1]) { out.beam(0, q * hy, hx + 0.02, 0.05, z, z + 1.3, TONE.board); out.beam(q * hx, 0, 0.05, hy + 0.02, z, z + 1.3, TONE.board) }
    const zw = z + (top - z) * 0.46, hw = (top - z) * 0.30
    const slits = (half: number, at: (t: number, o: number) => [number, number], along: boolean): void => {
      const m = Math.max(1, Math.round((half * 2) / 3.4))
      for (let j = 0; j < m; j++) {
        const t = -half + ((j + 0.5) * 2 * half) / m, [x, y] = at(t, 0.02), g = s.form === 'kura' ? 0.36 : 0.62
        out.beam(x, y, along ? g : 0.05, along ? 0.05 : g, zw, zw + hw, TONE.inside)
        if (fine) { for (const b of [-0.5, 0, 0.5]) { const [bx, by] = at(t + b * g, 0.06); out.beam(bx, by, along ? 0.07 : 0.05, along ? 0.05 : 0.07, zw, zw + hw, white) } const [fx, fy] = at(t, 0.05); out.beam(fx, fy, along ? g + 0.14 : 0.07, along ? 0.07 : g + 0.14, zw - 0.12, zw, white) }
      }
    }
    for (const q of [-1, 1]) { slits(hx - 0.7, (t, o) => [t, q * (hy + o)], true); slits(hy - 0.7, (t, o) => [q * (hx + o), t], false) }
    if (s.form === 'kura' && i === 0) out.beam(0, -hy - 0.06, 0.9, 0.12, z, z + 2.3, TONE.timberDark)
    const last = i === n - 1, inn = last ? 0 : clamp(small * 0.09, 0.7, 1.6)
    const soft = { ...p, under: white, edge: white, gable: white }
    cap(out, soft, last ? (s.form === 'kura' ? 'gable' : 'irimoya') : 'skirt', hx + e, hy + e, hx, hy, top, last ? pitch : 0.5, fine, last ? 0.42 : Math.min(0.9, (inn + e) / (small / 2 + e)))
    z = top + (last ? 0 : 0.35 * k); hx -= inn; hy -= inn
  }
  return out
}

function gate(s: SacredStyle, w: number, d: number, heightM: number | null, skirt: number, fine: boolean): Kit {
  const out = new Kit(), p = paintOf(s), two = s.form === 'towergate', w2 = w / 2, d2 = d / 2, small = Math.min(w, d)
  const e = clamp(small * 0.17, 0.5, 3), wa = w2 - e, wb = d2 - e, pitch = 0.74, top = two ? 0 : Math.min(w2, d2) * pitch
  const walls = clamp(2.2 + w * 0.13, 2.7, 5.2), own = two ? walls * 1.25 + clamp(w * 0.17, 1.9, 5) + Math.min(w2, d2) * pitch + 0.6 : walls + top + 0.3
  const k = heightM ? clamp(heightM / own, 0.6, 1.7) : 1, z0 = 0.22, z1 = z0 + walls * k * (two ? 1.12 : 1), n = bays(wa, clamp(w / 4.2, 2.2, 5.4), true), step = (2 * wa) / n, r = clamp(0.1 + w * 0.012, 0.12, 0.42)
  out.box({ x: 0, y: 0 }, { x: 1, y: 0 }, wa + e * 0.6, wb + e * 0.6, -skirt, z0, TONE.stone, TONE.stone)
  const rows = wb > 1.4 ? [-wb, 0, wb] : [-wb, wb], way = (i: number): boolean => Math.abs(i - (n - 1) / 2) < (n >= 5 ? 1.2 : 0.6)
  for (const y of rows) {
    for (let i = 0; i <= n; i++) {
      const x = -wa + i * step
      out.drum(x, y, r * 1.5, r * 1.4, z0, z0 + 0.12, 8, TONE.stoneDark); out.drum(x, y, r, r, z0 + 0.1, z1, fine ? 10 : 6, p.post, true, false)
    }
    for (const z of [z1 - r * 1.1, z0 + (z1 - z0) * 0.74]) out.beam(0, y, wa + r * 2.4, r * 0.55, z - r * 0.75, z + r * 0.75, p.beam)
    if (rows.length > 2 && y !== 0) continue
    for (let i = 0; i < n; i++) if (!way(i)) {
      const a = -wa + i * step + r, b = a + step - 2 * r, zt = z0 + (z1 - z0) * 0.74
      out.leaf([a, y, z0], [b, y, z0], [b, y, zt], [a, y, zt], p.panel); out.leaf([a, y, zt], [b, y, zt], [b, y, z1], [a, y, z1], p.wall)
    } else {
      const a = -wa + i * step, zt = z0 + (z1 - z0) * 0.74
      out.leaf([a, y, zt], [a + step, y, zt], [a + step, y, z1], [a, y, z1], p.wall)
    }
    // The doors stand open, square to the wall.
    const door = (n >= 5 ? 1.5 : 0.5) * step - r, leaf = Math.min(door * 0.86, wb * 0.95), zt = z0 + (z1 - z0) * 0.72
    for (const i of [-1, 1]) out.leaf([i * door, y, z0 + 0.1], [i * door, y + leaf, z0 + 0.1], [i * door, y + leaf, zt], [i * door, y, zt], p.panel)
  }
  for (const i of [-1, 1]) {
    // The ends: lattice in the front half, where the guardians stand, plaster behind.
    for (const [ya, yb, t] of [[-wb, 0, p.bars], [0, wb, p.wall]] as const) if (!way(0) || n === 1) out.leaf([i * wa, ya, z0], [i * wa, yb, z0], [i * wa, yb, z1], [i * wa, ya, z1], t)
    for (const z of [z1 - r * 1.1, z0 + (z1 - z0) * 0.74]) out.beam(i * wa, 0, r * 0.5, wb, z - r * 0.7, z + r * 0.7, p.beam)
  }
  if (!two) {
    cap(out, p, s.gabled || s.seed % 3 || w < 7 ? 'gable' : 'irimoya', w2, d2, wa, wb, z1 + r, pitch * Math.min(1.25, k), fine)
    if (s.paint === 'vermilion' && s.faith === 'buddhist' && w > 7.5 && w < 26) {
      // The great paper lantern in the middle of a painted gate. Nothing is written on it.
      const h = Math.min((z1 - z0) * 0.56, 3.6), c = z1 - (z1 - z0) * 0.26 - h * 0.56, R = h * 0.42, red: RGB = [0.40, 0.030, 0.022]
      for (const [a, b, i, j] of [[0.70, 0.93, -0.42, -0.24], [0.93, 1, -0.24, 0], [1, 0.93, 0, 0.24], [0.93, 0.70, 0.24, 0.42]] as const) out.drum(0, 0, R * a, R * b, c + h * i, c + h * j, 14, red, true, false)
      for (const j of [-1, 1]) out.drum(0, 0, R * 0.72, R * 0.72, c + j * h * 0.46 - h * 0.05, c + j * h * 0.46 + h * 0.05, 14, TONE.black)
      out.flat(Array.from({ length: 14 }, (_, i) => ({ x: Math.cos((i / 14) * 6.2832) * R * 0.7, y: Math.sin((i / 14) * 6.2832) * R * 0.7 })), Array.from({ length: 12 }, (_, i) => [0, i + 1, i + 2]), c - h * 0.5, TONE.black, true)
      out.bar([0, 0, c + h * 0.5], [0, 0, z1], 0.08, 0.08, TONE.black)
    }
    return out
  }
  // The floor above: brackets, a balcony all round, a body in from it and the big roof.
  const slab = z1 + (z1 - z0) * 0.12, up = clamp(w * 0.155, 1.9, 4.6) * k, ia = wa - r * 0.6, ib = wb - r * 0.4, g = e * 0.62
  for (const f of faces(wa, wb)) { const m = bays(f.half, step, false); for (let i = 0; i <= m; i++) { const t = -f.half + (2 * f.half * i) / m; for (const j of [1, 2]) out.bar(f.at(t, 0, z1 - r + j * r * 0.9), f.at(t, g * 0.4 * j, z1 - r + j * r * 0.9), r * 0.8, r * 0.8, p.beam, TONE.plaster) } }
  const deep = w > 19
  if (deep) cap(out, p, 'skirt', w2, d2, wa, wb, z1 + r * 0.6, 0.5, fine, clamp(e * 1.05 / Math.min(w2, d2), 0.1, 0.8), 0.3 + small * 0.012)
  const floor = deep ? slab + e * 0.42 : slab
  out.beam(0, 0, ia + g, ib + g, floor - 0.16, floor + 0.04, p.beam)
  if (deep) out.box({ x: 0, y: 0 }, { x: 1, y: 0 }, ia, ib, z1, floor, p.wall)
  if (fine) { const q = ia + g - 0.1, t = ib + g - 0.1; for (const [a, b] of [[[-q, -t], [q, -t]], [[q, -t], [q, t]], [[q, t], [-q, t]], [[-q, t], [-q, -t]]]) railing(out, [a[0], a[1], floor + 0.04], [b[0], b[1], floor + 0.04], 0.72, p.rail) }
  storey(out, p, ia, ib, floor, floor + up, step, fine, (side, i, m) => (side % 2 === 0 && Math.abs(i - (m - 1) / 2) < 0.6 ? 'board' : side % 2 === 0 ? 'lattice' : 'plaster'))
  cap(out, p, s.gabled ? 'gable' : 'irimoya', w2, d2, ia, ib, floor + up, pitch * Math.min(1.2, k), fine)
  return out
}

/** Storeys one over another, each a little less wide, and a mast of rings: a third of it all. */
function pagoda(s: SacredStyle, w: number, heightM: number | null, skirt: number, fine: boolean): Kit {
  const out = new Kit(), p = paintOf(s), n = s.storeys ?? 3, H = heightM ?? pagodaHeightM(w, n), mast = H * (n > 3 ? 0.27 : 0.30), body = H - mast, base = clamp(H * 0.03, 0.6, 1.8)
  // A pagoda on a podium: the outline is the podium's when it is too wide for the height.
  const half = Math.min(w / 2, H * (n > 3 ? 0.155 : 0.23)), ground = half < w / 2 - 0.6 ? base * 1.9 : base
  if (ground !== base) { out.box({ x: 0, y: 0 }, { x: 1, y: 0 }, w / 2, w / 2, -skirt, ground * 0.62, TONE.concrete, TONE.stone) }
  out.box({ x: 0, y: 0 }, { x: 1, y: 0 }, half * 0.74, half * 0.74, -skirt, ground, TONE.stone)
  const cone = half * 0.34, tall = (body - ground - cone) / n
  for (let i = 0; i < n; i++) {
    const a = half * (1 - 0.066 * i * (5 / Math.max(3, n)) ** 0.5), wa = a * 0.50, z = ground + tall * i, last = i === n - 1, wall = z + tall * (i === 0 ? 0.60 : 0.62), eave = eaveOver(wall + tall * 0.055, a, a - wa * 1.34)
    // A skirt climbs to the balcony of the next storey.
    const rise = last ? a * 0.66 : Math.max(a * 0.45, (z + tall * 1.09 - eave) / slopeAt({ z: 0, rise: 1 }, 0.56))
    storey(out, p, wa, wa, z + (i ? tall * 0.14 : 0), wall, (2 * wa) / 3, fine, (_, j, m) => (Math.abs(j - (m - 1) / 2) < 0.6 ? 'board' : 'lattice'))
    if (i > 0) {
      const g = wa * 1.24
      out.beam(0, 0, g, g, z + tall * 0.10, z + tall * 0.15, p.beam)
      if (fine) for (const [x0, y0, x1, y1] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]] as const) { const q = g * 0.96, zf = z + tall * 0.15, h = Math.min(0.8, tall * 0.17); out.bar([x0 * q, y0 * q, zf + h], [x1 * q, y1 * q, zf + h], 0.09, 0.08, p.rail); out.bar([x0 * q, y0 * q, zf + h * 0.5], [x1 * q, y1 * q, zf + h * 0.5], 0.06, 0.06, p.rail); for (let c = 0; c < 6; c++) out.box({ x: q * (x0 + ((x1 - x0) * c) / 6), y: q * (y0 + ((y1 - y0) * c) / 6) }, { x: 1, y: 0 }, 0.05, 0.05, zf, zf + h, p.rail) }
    }
    // Brackets widen the head of the wall to carry an eave as deep as the body.
    for (const [q, zz] of [[1.16, 0], [1.34, 1]] as const) out.beam(0, 0, wa * q, wa * q, wall - tall * 0.035 + zz * tall * 0.05, wall + tall * 0.005 + zz * tall * 0.05, zz ? p.beam : p.wall)
    if (!last) out.box({ x: 0, y: 0 }, { x: 1, y: 0 }, wa * 0.98, wa * 0.98, wall, z + tall * 1.12, p.wall)
    const b = a
    roof(out, { kind: last ? 'tent' : 'skirt', a: b, b, z: eave, rise, lift: 0.10 + a * 0.062, s: last ? b : b * 0.56, wa: wa * 1.34, wb: wa * 1.34, tone: p.tile, edge: p.edge, under: p.under, gable: p.gable, ridge: p.ridge, fine })
    if (last) {
      const top = slopeAt({ z: eave, rise }, 1), q = half * 0.085, m = H - top
      out.box({ x: 0, y: 0 }, { x: 1, y: 0 }, q * 1.5, q * 1.5, top - q * 1.6, top + q * 0.8, TONE.bronze)
      out.drum(0, 0, q * 1.3, q * 0.7, top + q * 0.8, top + q * 1.7, 10, TONE.bronze)
      out.drum(0, 0, q * 0.26, q * 0.16, top + q * 1.6, H, 8, TONE.bronze)
      for (let j = 0; j < 9; j++) { const z9 = top + q * 2.4 + (j * m * 0.58) / 9, R = q * (1.55 - 0.075 * j); out.drum(0, 0, R * 0.82, R, z9, z9 + m * 0.016, 10, TONE.bronze); out.drum(0, 0, R, R * 0.82, z9 + m * 0.016, z9 + m * 0.032, 10, TONE.bronze) }
      out.drum(0, 0, q * 0.12, q * 0.85, top + m * 0.80, top + m * 0.86, 6, TONE.gold); out.drum(0, 0, q * 0.85, q * 0.1, top + m * 0.86, top + m * 0.93, 6, TONE.gold); out.drum(0, 0, q * 0.45, 0.01, top + m * 0.95, H, 8, TONE.gold)
    }
  }
  return out
}

/** Of the wooden ones that stand: five storeys near three eaves high, three storeys near two. */
export const pagodaHeightM = (side: number, storeys: number): number => clamp(side * (storeys > 3 ? 3.0 : 2.15), storeys * 4, 58)

/** A roof on four posts over a bell, a basin or nothing. */
function shelter(s: SacredStyle, w: number, d: number, heightM: number | null, skirt: number, fine: boolean): Kit {
  const out = new Kit(), p = paintOf(s), w2 = w / 2, d2 = d / 2, small = Math.min(w, d), bell = s.form === 'belfry', e = clamp(small * (bell ? 0.24 : 0.17), 0.35, 2.4), wa = w2 - e, wb = d2 - e
  const base = bell ? clamp(small * 0.13, 0.5, 1.7) : 0.14, pitch = 0.78, own = base + (bell ? 1.4 + small * 0.33 : clamp(1.9 + small * 0.08, 2.1, 3.4)) + Math.min(w2, d2) * pitch, k = heightM ? clamp(heightM / own, 0.7, 1.5) : 1
  const z1 = base + (bell ? 1.4 + small * 0.33 : clamp(1.9 + small * 0.08, 2.1, 3.4)) * k, r = clamp(0.06 + small * 0.018, 0.08, 0.32), lean = bell ? small * 0.05 : 0
  if (bell) { for (const [q, z] of [[0.35, 0], [0, 1]]) out.box({ x: 0, y: 0 }, { x: 1, y: 0 }, wa + lean + 0.5 + q, wb + lean + 0.5 + q, z ? base * 0.5 : -skirt, z ? base : base * 0.5, TONE.stone) }
  else out.box({ x: 0, y: 0 }, { x: 1, y: 0 }, wa + 0.45, wb + 0.45, -skirt, base, TONE.stone)
  const nx = bell ? 1 : Math.max(1, Math.round((2 * wa) / 3.4)), ny = bell ? 1 : Math.max(1, Math.round((2 * wb) / 3.4))
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
    if (i > 0 && i < nx && j > 0 && j < ny) continue
    const x = -wa + (2 * wa * i) / nx, y = -wb + (2 * wb * j) / ny, q = 1 + lean / Math.max(wa, 1)
    out.drum(x * q, y * q, r * 1.7, r * 1.5, base, base + 0.12, 8, TONE.stoneDark); out.drum(x * q, y * q, r, r * 0.92, base + 0.1, z1, fine ? 8 : 6, p.post, true, false, x, y)
  }
  for (const z of bell ? [z1 - r * 1.2, base + (z1 - base) * 0.34] : [z1 - r * 1.2]) { const q = 1 + (lean / Math.max(wa, 1)) * (1 - (z - base) / (z1 - base)); for (const i of [-1, 1]) { out.beam(0, i * wb * q, wa * q + r * 1.8, r * 0.6, z - r * 0.7, z + r * 0.7, p.beam); out.beam(i * wa * q, 0, r * 0.6, wb * q + r * 1.8, z - r * 0.7, z + r * 0.7, p.beam) } }
  if (bell) {
    const R = clamp(small * 0.115, 0.32, 1.5), h = R * 2.7, c = Math.max(base + 0.9 * Math.min(1, R), z1 - r * 2 - h * 1.12)
    out.drum(0, 0, R * 1.02, R * 0.95, c, c + h * 0.16, 14, TONE.bronze, true, false); out.drum(0, 0, R * 0.95, R * 0.86, c + h * 0.16, c + h * 0.8, 14, TONE.bronze, true, false); out.drum(0, 0, R * 0.86, R * 0.3, c + h * 0.8, c + h, 14, TONE.bronze)
    out.bar([0, 0, c + h], [0, 0, z1], R * 0.2, R * 0.2, TONE.bronze); out.beam(0, 0, wa, r * 0.8, z1 - r * 2, z1 - r * 0.4, p.beam)
    out.bar([wa * 0.95, 0, c + h * 0.3], [R * 1.35, 0, c + h * 0.3], 0.2, 0.2, TONE.timberPale)
  }
  if (s.form === 'basin') basin(out, clamp(wa * 0.62, 0.5, 2.6), clamp(wb * 0.42, 0.35, 0.8))
  cap(out, p, s.gabled || !bell || s.seed % 2 ? 'gable' : 'irimoya', w2, d2, wa, wb, z1, pitch * Math.min(1.2, k), fine)
  return out
}

/** A covered way round a court: a long roof on posts, a wall with barred windows on one side. */
function corridor(s: SacredStyle, w: number, d: number, heightM: number | null, skirt: number, fine: boolean): Kit {
  const p = paintOf(s), long = Math.max(w, d), wide = Math.min(w, d), k = new Kit(), e = clamp(wide * 0.17, 0.4, 1.2), a = long / 2 - e, b = wide / 2 - e
  const zF = 0.32, z1 = zF + clamp((heightM ?? 4.6) - wide * 0.4, 2.3, 4)
  k.box({ x: 0, y: 0 }, { x: 1, y: 0 }, a + e * 0.5, b + e * 0.6, -skirt, zF, TONE.stone)
  storey(k, p, a, b, zF, z1, 2.9, fine && long < 60, (_, i) => (i % 3 === 1 ? 'board' : 'lattice'))
  cap(k, p, 'gable', long / 2, wide / 2, a, b, z1, 0.8, fine)
  return w >= d ? k : place(k, { x: 0, y: 0 }, { x: 1, y: 0 })
}

/**
 * One building, where its outline is. `ring` runs counter-clockwise, metres.
 * `heightM` is null when nobody measured it: then its size says it.
 */
export function sacredBuilding(s: SacredStyle, ring: ReadonlyArray<P2>, heightM: number | null, skirtM: number, fine: boolean, holes: ReadonlyArray<ReadonlyArray<P2>> = []): Kit {
  if (s.form === 'wings') return wings(paintOf(s), ring, holes, heightM, skirtM, fine, s.seed)
  const f = (s.frontDeg * Math.PI) / 180, box = sacredBox(ring, { x: Math.sin(f), y: Math.cos(f) }), { w, d } = box
  let k: Kit
  switch (s.form) {
    case 'torii': k = torii(s.torii ?? { span: Math.max(w, d), kind: 'myojin', paint: 'stone' }); break
    case 'lantern': k = lantern(heightM ?? 2.2); break
    case 'yagura': case 'kura': k = keep(s, w, d, heightM, skirtM, fine); break
    case 'figure': k = greatBuddha(s.figure?.of ?? 'buddha', heightM ?? 11, w, d, s.figure?.bronze ?? true, skirtM, fine); break
    case 'hokora': k = hokora(s, w, d); break
    case 'gate': case 'towergate': k = gate(s, w, d, heightM, skirtM, fine); break
    case 'pagoda': k = pagoda(s, Math.min(w, d), heightM, skirtM, fine); break
    case 'belfry': case 'basin': case 'pavilion': k = shelter(s, w, d, heightM, skirtM, fine); break
    case 'corridor': k = corridor(s, w, d, heightM, skirtM, fine); break
    default: k = hall(s, w, d, heightM, skirtM, fine)
  }
  k.pad()
  return place(k, box.c, box.front)
}
