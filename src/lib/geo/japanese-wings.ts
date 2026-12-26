// ─── japanese-wings ───────────────────────────────────────────────────────────
// A HALL IN SEVERAL WINGS, or halls and galleries drawn as one outline round
// their courts: the usual way a great shrine or a temple's offices are mapped.
// No box stands for it, so the roof follows the outline: it climbs from every
// eave at one pitch until it meets the slope from the other side.
//
// How far a corner can climb is measured, corner by corner, so a narrow gallery
// ends in a low ridge and a wide hall in a high one, with no roof crossing
// another. The outline is the edge of the roof, as in japanese-halls.
//
// PURE: metres in, triangles out.

import { ShapeUtils, Vector2 } from 'three'
import type { P2 } from './building-soup'
import type { Paint } from './japanese-halls'
import { Kit, TONE, type P3 } from './japanese-kit'

/** Steps from the eave inwards, metres: the last ones only where it is that wide. */
const STEPS = [1.5, 3.2, 5.2, 7.6, 10.5]
/** The curve of the roof over the way in. */
const climb = (d: number): number => 0.46 * d + 0.024 * d * d

function clean(r: ReadonlyArray<P2>): P2[] {
  const out = r.filter((p, i) => { const q = r[(i + r.length - 1) % r.length]; return Math.hypot(p.x - q.x, p.y - q.y) > 0.3 })
  return out.length > 2 ? out : [...r]
}

/** `outer` counter-clockwise and `holes` clockwise: inside is on the left of every edge. */
export function wings(p: Paint, outer: ReadonlyArray<P2>, holes: ReadonlyArray<ReadonlyArray<P2>>, heightM: number | null, skirt: number, fine: boolean, seed: number): Kit {
  const out = new Kit(), rings = [outer, ...holes].map(clean), edges: Array<readonly [number, number, number, number, number]> = []
  for (const r of rings) r.forEach((a, i) => { const b = r[(i + 1) % r.length]; edges.push([a.x, a.y, b.x - a.x, b.y - a.y, Math.max(1e-9, (b.x - a.x) ** 2 + (b.y - a.y) ** 2)]) })
  const clear = (x: number, y: number): number => {
    let d = Infinity
    for (const [ax, ay, dx, dy, l2] of edges) { const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)), u = ax + dx * k - x, v = ay + dy * k - y, q = u * u + v * v; if (q < d) d = q }
    return Math.sqrt(d)
  }
  const inside = (x: number, y: number): boolean => { let hit = false; for (const [ax, ay, dx, dy] of edges) if (ay > y !== ay + dy > y && x < (dx * (y - ay)) / dy + ax) hit = !hit; return hit }
  // Which way each corner goes in, and how far before it meets another slope.
  const corners = rings.map((r) => r.map((c, i) => {
    const a = r[(i + r.length - 1) % r.length], b = r[(i + 1) % r.length], la = Math.hypot(c.x - a.x, c.y - a.y) || 1, lb = Math.hypot(b.x - c.x, b.y - c.y) || 1
    const na = { x: -(c.y - a.y) / la, y: (c.x - a.x) / la }, nb = { x: -(b.y - c.y) / lb, y: (b.x - c.x) / lb }, k = Math.max(0.35, 1 + na.x * nb.x + na.y * nb.y), dir = { x: (na.x + nb.x) / k, y: (na.y + nb.y) / k }
    let lo = 0, hi = STEPS[STEPS.length - 1]
    for (let n = 0; n < 9; n++) { const m = (lo + hi) / 2; if (clear(c.x + dir.x * m, c.y + dir.y * m) >= m * 0.94) lo = m; else hi = m }
    return { c, dir, most: lo }
  }))
  const at = (d: number): Array<Array<{ x: number; y: number; d: number }>> => corners.map((r) => r.map(({ c, dir, most }) => { const k = Math.min(d, most); return { x: c.x + dir.x * k, y: c.y + dir.y * k, d: k } }))
  const wide = Math.max(...corners.flat().map((c) => c.most)), eave = heightM ? Math.max(2.6, heightM - climb(wide) - 0.3) : Math.min(5.2, 3.3 + wide * 0.17), zF = 0.45, top = eave - 0.28 + 0.24

  // The roof: a strip per step, and what is left in the middle.
  let from = at(0)
  for (const s of STEPS) {
    if (s > wide + 1.6 && s !== STEPS[0]) break
    const to = at(s)
    from.forEach((r, i) => r.forEach((a, j) => {
      const b = r[(j + 1) % r.length], c = to[i][(j + 1) % r.length], d = to[i][j], v = [a, b, c, d].map((q): P3 => [q.x, q.y, eave + climb(q.d)])
      if (Math.hypot(d.x - a.x, d.y - a.y) + Math.hypot(c.x - b.x, c.y - b.y) < 0.02) return
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, on = (q: { x: number; y: number }): number => ((q.x - a.x) * (b.x - a.x) + (q.y - a.y) * (b.y - a.y)) / l, uv = [a, b, c, d].map((q) => [on(q), q.d * 1.18] as const)
      up(out, v[0], v[1], v[2], p.tile, [uv[0], uv[1], uv[2]]); up(out, v[0], v[2], v[3], p.tile, [uv[0], uv[2], uv[3]])
    }))
    from = to
  }
  // Where slopes that meet leave a gap, this low ceiling is seen and not the sky.
  const under = rings.flat()
  for (const t of ShapeUtils.triangulateShape(rings[0].map((q) => new Vector2(q.x, q.y)), rings.slice(1).map((r) => r.map((q) => new Vector2(q.x, q.y))))) {
    const [a, b, c] = t.map((i): P3 => [under[i].x, under[i].y, eave + 0.02]), turn = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    if (Math.abs(turn) > 0.01) up(out, a, turn > 0 ? b : c, turn > 0 ? c : b, p.tile)
  }
  const flat = from.flat(), shape = from.map((r) => r.map((q) => new Vector2(q.x, q.y)))
  try {
    for (const [i, j, k] of ShapeUtils.triangulateShape(shape[0], shape.slice(1))) {
      const v = [flat[i], flat[j], flat[k]].map((q): P3 => [q.x, q.y, eave + climb(q.d)]), turn = (v[1][0] - v[0][0]) * (v[2][1] - v[0][1]) - (v[1][1] - v[0][1]) * (v[2][0] - v[0][0])
      if (Math.abs(turn) < 0.01) continue
      // The slopes of a gallery meet, so its two rings touch: what the triangulation then lays over a court is not roof.
      const low = Math.min(flat[i].d, flat[j].d, flat[k].d) * 0.6, over = [[1 / 3, 1 / 3], [0.5, 0.5], [0.5, 0], [0, 0.5]].every(([m, n]) => {
        const x = v[0][0] + (v[1][0] - v[0][0]) * m + (v[2][0] - v[0][0]) * n, y = v[0][1] + (v[1][1] - v[0][1]) * m + (v[2][1] - v[0][1]) * n
        return clear(x, y) >= low && inside(x, y)
      })
      if (over) up(out, v[0], turn > 0 ? v[1] : v[2], turn > 0 ? v[2] : v[1], p.tile)
    }
  } catch { /* a middle that will not triangulate is left open: nobody sees into it from the street */ }

  // The eave: its edge, its underside, and the walls under it.
  const inner = corners.map((r) => r.map(({ c, dir, most }) => { const k = Math.min(1.05, most * 0.55); return { x: c.x + dir.x * k, y: c.y + dir.y * k } }))
  const step = corners.map((r) => r.map(({ c, dir, most }) => { const k = Math.min(0.45, most * 0.25); return { x: c.x + dir.x * k, y: c.y + dir.y * k } }))
  rings.forEach((r, i) => r.forEach((a, j) => {
    const n = (j + 1) % r.length, b = r[n], c = inner[i][n], d = inner[i][j]
    out.wall(a, b, eave - 0.28, eave - 0.1, p.edge); out.wall(a, b, eave - 0.1, eave, p.tile)
    out.quad([d.x, d.y, top], [c.x, c.y, top], [b.x, b.y, eave - 0.28], [a.x, a.y, eave - 0.28], p.under)
    out.wall(step[i][j], step[i][n], -skirt, zF, TONE.stone)
    out.quad([step[i][j].x, step[i][j].y, zF], [step[i][n].x, step[i][n].y, zF], [c.x, c.y, zF], [d.x, d.y, zF], TONE.stone)
    run(out, p, d, c, zF, top, fine, seed + i * 31 + j)
  }))
  out.pad()
  return out
}

/** A piece of roof, with the light its own slope gives it. */
type UV = readonly [number, number]
function up(out: Kit, a: P3, b: P3, c: P3, t: Paint['tile'], uv?: readonly [UV, UV, UV]): void {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(n[0], n[1], n[2])
  if (l < 1e-4) return
  // Two slopes that meet short of a corner leave a sliver that hangs over: it is drawn from above all the same.
  const s = n[2] < 0 ? -1 : 1, m: P3 = [(s * n[0]) / l, (s * n[1]) / l, (s * n[2]) / l], [q, r] = s < 0 ? [c, b] : [b, c]
  if (!uv) { out.tri(a, q, r, m, t); return }
  const [uq, ur] = s < 0 ? [uv[2], uv[1]] : [uv[1], uv[2]]
  out.cover([a, q, r], [m, m, m], t, [...uv[0], ...uq, ...ur])
}

/** A wall in bays: posts, a beam over the openings, bars or boards or plaster between. */
function run(out: Kit, p: Paint, a: P2, b: P2, z0: number, z1: number, fine: boolean, seed: number): void {
  const l = Math.hypot(b.x - a.x, b.y - a.y)
  if (l < 0.35) { out.wall(a, b, z0, z1, p.wall); return }
  const u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, n = Math.max(1, Math.round(l / 2.7)), w = l / n, head = z0 + (z1 - z0) * 0.68, at = (t: number, o: number): P2 => ({ x: a.x + u.x * t + u.y * o, y: a.y + u.y * t - u.x * o })
  out.wall(a, b, head, z1, p.wall)
  for (let i = 0; i < n; i++) {
    const t = i * w, kind = (seed * 7 + i * 5) % 6
    if (kind < 3) {
      out.wall(at(t, 0), at(t + w, 0), z0, head, TONE.inside)
      const k = fine ? 6 : 1
      if (!fine) out.wall(at(t + w * 0.14, 0.03), at(t + w * 0.86, 0.03), z0, head, p.bars)
      else for (let j = 0; j < k; j++) out.wall(at(t + (w * (j + 0.24)) / k, 0.04), at(t + (w * (j + 0.76)) / k, 0.04), z0 + 0.3, head, p.bars)
      if (fine) out.wall(at(t, 0.03), at(t + w, 0.03), z0, z0 + 0.32, p.panel)
    } else out.wall(at(t, 0), at(t + w, 0), z0, head, kind === 3 ? p.panel : p.wall)
    if (fine || i % 2 === 0) for (const [o, h] of [[-0.1, 0], [0.1, 1]] as const) if (h) { out.wall(at(t - 0.1, o), at(t + 0.1, o), z0, z1, p.post); out.wall(at(t + 0.1, o), at(t + 0.1, 0), z0, z1, p.post); out.wall(at(t - 0.1, 0), at(t - 0.1, o), z0, z1, p.post) }
  }
  if (fine) out.wall(at(0, 0.07), at(l, 0.07), head - 0.08, head + 0.08, p.beam)
}
