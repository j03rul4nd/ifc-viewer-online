// ─── japan-gardens ────────────────────────────────────────────────────────────
// THE GARDENS OF THE OLD JAPANESE CITIES. The map draws hundreds of them as a green outline.
// Two kinds are told apart: the dry one, raked gravel with a few stones, beside a temple hall
// or where the map says gravel, sand or zen; and the planted one, with clipped shrubs, moss,
// stones and a lantern. Where the stones lie is TYPICAL, from the garden's id, and said to be.

import * as THREE from 'three'
import { applyGroundDepthNudge } from './ground-depth-nudge'
import type { P2, RGB } from './building-soup'
import { hashId } from './feature-variation'
import { Kit, lantern, TONE, type P3 } from './japanese-kit'
import { isOldTown } from './japanese-town'
import { localFrame, type StreetFurnitureOptions } from './street-furniture'
import type { LatLonPoint, OsmFeature } from './osm-features'
import type { Steps } from './steps'

export interface GardenStyle { kind: 'dry' | 'planted'; seed: number; estimated: true }

type Tags = Record<string, string>
interface Raw { type: string; id: number; tags?: Tags }
const areaM2 = (r: ReadonlyArray<LatLonPoint>): number => { const k = Math.cos((r[0].lat * Math.PI) / 180) * 111_320; let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += ((r[j].lon - r[0].lon) * (r[i].lat - r[0].lat) - (r[i].lon - r[0].lon) * (r[j].lat - r[0].lat)) * k * 111_132; return Math.abs(s / 2) }

export function markGardens(features: ReadonlyArray<OsmFeature>, elements: ReadonlyArray<unknown>): void {
  const first = features.find((f) => f.ring?.length), o = first?.ring?.[0]
  if (!o || !isOldTown(o.lat, o.lon)) return
  const tags = new Map<string, Tags>()
  for (const raw of elements) { const e = raw as Raw; if (e?.tags?.['leisure'] === 'garden' && e.type !== 'node') tags.set(`${e.type === 'relation' ? 'r' : 'w'}${e.id}`, e.tags) }
  if (!tags.size) return
  const k = Math.cos((o.lat * Math.PI) / 180), halls = features.filter((f) => f.kind === 'building' && f.ring && f.style.sacred?.faith === 'buddhist' && /^(hall|pavilion|corridor)$/.test(f.style.sacred.form)).flatMap((f) => f.ring!)
  for (const f of features) {
    const t = f.ring && f.ring.length > 2 && (f.kind === 'green' || f.kind === 'road') && f.widthM === undefined ? tags.get(f.id.replace(/~\d+$/, '').replace(/^(r\d+)-\d+$/, '$1')) : undefined
    if (!t || t['garden:type'] === 'community' || t['garden:type'] === 'residential') continue
    const m2 = areaM2(f.ring!), said = /gravel|sand|pebble/.test(t['surface'] ?? '') || /zen|dry|karesansui/.test(t['garden:style'] ?? '')
    if (m2 < 25 || m2 > 20_000) continue
    const beside = m2 < 1100 && halls.some((p) => f.ring!.some((q) => Math.hypot((p.lon - q.lon) * k, p.lat - q.lat) * 111_320 < 9)), seed = hashId(f.id)
    f.style = { ...f.style, garden: { kind: said || (beside && seed % 100 < 38) ? 'dry' : 'planted', seed, estimated: true } }
  }
}

const REACH_M = 700, NEAR_M = 230, MOST = 150
const GRAVEL: RGB = [0.50, 0.485, 0.445], FURROW: RGB = [0.355, 0.34, 0.31], MOSS: RGB = [0.115, 0.175, 0.045], ROCKS: ReadonlyArray<RGB> = [[0.19, 0.185, 0.175], [0.25, 0.235, 0.21], [0.155, 0.165, 0.165]]
const inRing = (p: P2, r: ReadonlyArray<P2>): boolean => { let hit = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i].y > p.y !== r[j].y > p.y && p.x < ((r[j].x - r[i].x) * (p.y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) hit = !hit; return hit }
const toEdge = (p: P2, r: ReadonlyArray<P2>): number => { let d = Infinity; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[j], dx = r[i].x - a.x, dy = r[i].y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1))); d = Math.min(d, Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t)) } return d }

/** A rock, or a clipped shrub: a dome of a few rings, uneven by its seed. */
function mound(k: Kit, x: number, y: number, z: number, rx: number, ry: number, h: number, yaw: number, seed: number, rough: number, tone: RGB, n = 8): void {
  const c = Math.cos(yaw), s = Math.sin(yaw), r = (i: number, j: number): number => 1 + rough * (((hashId(`${seed}:${i % n}:${j}`) % 97) / 97) * 2 - 1), L: ReadonlyArray<readonly [number, number]> = [[1, -0.15], [0.96, 0.32], [0.70, 0.76], [0.26, 1]]
  const at = (i: number, j: number): P3 => { const a = (i / n) * 2 * Math.PI, q = L[j][0] * r(i, j), u = Math.cos(a) * rx * q, v = Math.sin(a) * ry * q; return [x + c * u - s * v, y + s * u + c * v, z + L[j][1] * h * (rough ? 0.85 + 0.15 * r(i, j + 7) : 1)] }
  const dir = (p: P3): P3 => { const v: P3 = [(p[0] - x) / rx, (p[1] - y) / ry, (p[2] - z) / h * 0.9], l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
  for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const a = at(i, j), b = at(i + 1, j), d = at(i, j + 1), e = at(i + 1, j + 1); if (rough > 0.12) k.quad(a, b, e, d, tone); else { k.smooth(a, b, e, dir(a), dir(b), dir(e), tone); k.smooth(a, e, d, dir(a), dir(e), dir(d), tone) } }
  for (let i = 0; i < n; i++) k.tri(at(i, 3), at(i + 1, 3), [x, y, z + h * 1.02], [0, 0, 1], tone)
}

function garden(k: Kit, r: P2[], g: GardenStyle, ground: (p: P2) => number, free: (p: P2) => boolean, fine: boolean, mapped: ReadonlyArray<P2> = []): void {
  const x0 = Math.min(...r.map((p) => p.x)), x1 = Math.max(...r.map((p) => p.x)), y0 = Math.min(...r.map((p) => p.y)), y1 = Math.max(...r.map((p) => p.y))
  let u: P2 = { x: 1, y: 0 }, long = 0, twice = 0
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const l = Math.hypot(r[i].x - r[j].x, r[i].y - r[j].y); twice += r[j].x * r[i].y - r[i].x * r[j].y; if (l > long) { long = l; u = { x: (r[i].x - r[j].x) / l, y: (r[i].y - r[j].y) / l } } }
  const m2 = Math.abs(twice / 2), roll = (i: number, n = 0): number => ((hashId(`${g.seed}:${i}`) >>> n) % 1009) / 1009, tone = (i: number): RGB => ROCKS[Math.floor(roll(i, 9) * 3)]
  const spot = (i: number, edge: number): P2 | null => { for (let q = 0; q < 6; q++) { const p = { x: x0 + (x1 - x0) * roll(i * 7 + q, 1), y: y0 + (y1 - y0) * roll(i * 7 + q, 11) }; if (inRing(p, r) && toEdge(p, r) > edge && free(p)) return p } return null }
  if (g.kind === 'dry') {
    // Level, as it is raked: on the mean of its edge, kept in by a kerb.
    const zs = r.map(ground)
    for (let i = 0; i < 12; i++) { const p = spot(900 + i, 0.2); if (p) zs.push(ground(p)) }
    zs.sort((a, b) => a - b)
    // On the highest of it, with a wall under the low side; on a real slope there is none.
    const z = zs[zs.length - 1] + 0.05, deep = z - zs[0] + 0.3
    if (deep > 1.7) { garden(k, r, { ...g, kind: 'planted' }, ground, free, fine, mapped); return }
    const flat = THREE.ShapeUtils.triangulateShape(r.map((p) => new THREE.Vector2(p.x, p.y)), [])
    for (const [a, b, c] of flat) { const q = [r[a], r[b], r[c]].map((p): P3 => [p.x, p.y, z]), up = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) > 0; k.tri(q[0], up ? q[1] : q[2], up ? q[2] : q[1], [0, 0, 1], GRAVEL) }
    for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; if (Math.hypot(b.x - a.x, b.y - a.y) > 0.2) k.bar([a.x, a.y, z + 0.08 - deep / 2], [b.x, b.y, z + 0.08 - deep / 2], 0.22, deep, TONE.stoneDark) }
    const islands: Array<{ p: P2; rad: number }> = [], n = Math.max(1, Math.min(7, Math.round(m2 / 55)))
    // Its stones are often in the map, one by one: then those are the islands, each group on its moss.
    for (const p of mapped) { const o = islands.find((q) => Math.hypot(q.p.x - p.x, q.p.y - p.y) < 2.4); if (o) o.rad = Math.max(o.rad, Math.hypot(o.p.x - p.x, o.p.y - p.y) + 0.6); else islands.push({ p, rad: 0.95 }) }
    if (!mapped.length) for (let i = 0; i < n; i++) { const p = spot(i, 1.5); if (!p || islands.some((o) => Math.hypot(o.p.x - p.x, o.p.y - p.y) < o.rad + 2.2)) continue; islands.push({ p, rad: 0.75 + 0.7 * roll(i, 5) }) }
    islands.forEach(({ p, rad }, i) => {
      mound(k, p.x, p.y, z, rad, rad * 0.75, 0.16, roll(i, 3) * 6, g.seed + i, 0.05, MOSS, 10)
      const many = mapped.length ? 0 : 1 + Math.floor(roll(i, 13) * 3)
      for (let j = 0; j < many; j++) { const a = j * 2.3 + roll(i, 6) * 6, d = j ? rad * 0.5 : 0, s = (j ? 0.24 : 0.42) * (0.8 + 0.7 * roll(i * 5 + j, 4)); mound(k, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, z + 0.08, s, s * 0.7, s * (j ? 1.1 : 1.9), a, g.seed + i * 9 + j, 0.24, tone(i + j), 7) }
      // Raked round it, ring after ring.
      if (fine) for (let q = 1; q <= 4; q++) for (let s = 0; s < 22; s++) { const e = (t: number): P3 => { const a = (t / 22) * 2 * Math.PI, w = rad + q * 0.17; return [p.x + Math.cos(a) * w, p.y + Math.sin(a) * w * 0.86, z + 0.012] }, a = e(s), b = e(s + 1); if (inRing({ x: a[0], y: a[1] }, r) && inRing({ x: b[0], y: b[1] }, r)) strip(k, a, b, 0.045) }
    })
    if (!fine) return
    // And in straight lines everywhere else, along its long side.
    const v = { x: -u.y, y: u.x }, S = r.map((p) => p.x * u.x + p.y * u.y), T = r.map((p) => p.x * v.x + p.y * v.y), gap = Math.max(0.19, m2 / 3400)
    for (let t = Math.min(...T) + gap / 2; t < Math.max(...T); t += gap) {
      let from: number | null = null
      const s1 = Math.max(...S)
      for (let s = Math.min(...S); s <= s1 + 0.5; s += 0.5) {
        const p = { x: u.x * s + v.x * t, y: u.y * s + v.y * t }, ok = s <= s1 && inRing(p, r) && toEdge(p, r) > 0.2 && !islands.some((o) => Math.hypot(o.p.x - p.x, (o.p.y - p.y) / 0.86) < o.rad + 0.8)
        if (ok && from === null) from = s
        else if (!ok && from !== null) { if (s - from > 0.8) strip(k, [u.x * from + v.x * t, u.y * from + v.y * t, z + 0.01], [u.x * (s - 0.5) + v.x * t, u.y * (s - 0.5) + v.y * t, z + 0.01], 0.05); from = null }
      }
    }
    return
  }
  // Planted: shrubs clipped into domes in groups, stones between them, a lantern, a pine for the tree layer to give.
  const n = Math.min(fine ? 60 : 24, Math.round(m2 / 9))
  for (let i = 0; i < n; i++) {
    const p = spot(i, 0.5)
    if (!p) continue
    const z = ground(p), q = roll(i, 5)
    if (!Number.isFinite(z)) continue
    if (q < 0.62) { const s = 0.45 + 0.65 * roll(i, 8), g0 = 0.8 + 0.4 * roll(i, 2); mound(k, p.x, p.y, z, s * 1.15, s, s * 0.95, q * 9, i, 0.03, roll(i, 4) < 0.08 ? [0.40, 0.12, 0.13] : [0.078 * g0, 0.135 * g0, 0.040 * g0], fine ? 10 : 7) }
    else if (q < 0.93) { const s = 0.28 + 0.5 * roll(i, 8); mound(k, p.x, p.y, z, s, s * 0.72, s * 1.05, q * 9, i, 0.24, tone(i), 7) }
    else if (fine) { const l = lantern(1.9); for (let j = 0; j < l.pos.length; j += 3) k.pos.push(l.pos[j] + p.x, l.pos[j + 1] + p.y, l.pos[j + 2] + z); for (const e of l.nor) k.nor.push(e); for (const e of l.col) k.col.push(e) }
  }
  // Stepping stones from one side to the other.
  if (fine && m2 > 60) for (let i = 0, a = spot(501, 0.8), b = spot(777, 0.8); a && b && i < 26; i++) { const l = Math.hypot(b.x - a.x, b.y - a.y), t = (i * 0.72) / (l || 1); if (t > 1) break; const w = Math.sin(i * 0.8) * 0.35, p = { x: a.x + (b.x - a.x) * t - ((b.y - a.y) / l) * w, y: a.y + (b.y - a.y) * t + ((b.x - a.x) / l) * w }; if (inRing(p, r) && free(p)) mound(k, p.x, p.y, ground(p), 0.30, 0.24, 0.10, i, i, 0.08, [0.33, 0.32, 0.295], 7) }
}
function strip(k: Kit, a: P3, b: P3, w: number): void { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (-(b[1] - a[1]) / l) * w / 2, y = ((b[0] - a[0]) / l) * w / 2; k.quad([a[0] - x, a[1] - y, a[2]], [b[0] - x, b[1] - y, b[2]], [b[0] + x, b[1] + y, b[2]], [a[0] + x, a[1] + y, a[2]], FURROW) }

export function* japanGardenSteps(features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions): Steps<THREE.Group | null> {
  const all = features.filter((f) => f.style.garden && f.ring), stones = features.filter((f) => f.style.artwork === 'rock' && f.point)
  if (!all.length && !stones.length) return null
  const L = localFrame(opts), k = new Kit()
  const list = all.map((f) => { const r = f.ring!.map(L.toLocal); if (r.length > 3 && Math.hypot(r[0].x - r[r.length - 1].x, r[0].y - r[r.length - 1].y) < 0.05) r.pop(); return { f, r, d: Math.min(...r.map((p) => Math.hypot(p.x, p.y))) } }).filter((q) => q.d < REACH_M && q.r.length > 2).sort((a, b) => a.d - b.d).slice(0, MOST)
  const solid = features.filter((f) => (f.kind === 'building' || f.kind === 'water') && f.ring && f.ring.length > 2).map((f) => { const r = f.ring!.map(L.toLocal); return { r, x0: Math.min(...r.map((p) => p.x)), x1: Math.max(...r.map((p) => p.x)), y0: Math.min(...r.map((p) => p.y)), y1: Math.max(...r.map((p) => p.y)) } })
  const ways = features.filter((f) => f.kind === 'road' && f.widthM !== undefined && f.ring && f.ring.length > 1).map((f) => ({ r: f.ring!.map(L.toLocal), half: f.widthM! / 2 + 0.6 }))
  yield
  const rocks = stones.map((f) => L.toLocal(f.point!)).filter((p) => Math.hypot(p.x, p.y) < REACH_M && !L.excluded(p) && Number.isFinite(L.groundM(p))).slice(0, 600)
  // Upright, lying or low, as they are set in threes; the map says where, not how big.
  rocks.forEach((p, i) => { const q = (hashId(stones[i].id) % 997) / 997, s = 0.34 + 0.30 * q; mound(k, p.x, p.y, L.groundM(p) - 0.05, s, s * 0.72, (i % 3 === 0 ? 1.9 : i % 3 === 1 ? 1.1 : 0.75) * s + 0.25, q * 6.3, i + 7, 0.22, ROCKS[i % 3], 9) })
  yield
  let dry = 0
  for (const { f, r, d } of list) {
    const x0 = Math.min(...r.map((p) => p.x)), x1 = Math.max(...r.map((p) => p.x)), y0 = Math.min(...r.map((p) => p.y)), y1 = Math.max(...r.map((p) => p.y))
    const by = solid.filter((s) => s.x1 > x0 && s.x0 < x1 && s.y1 > y0 && s.y0 < y1), near = ways.filter((w) => w.r.some((p) => p.x > x0 - 25 && p.x < x1 + 25 && p.y > y0 - 25 && p.y < y1 + 25))
    const free = (p: P2): boolean => !L.excluded(p) && !by.some((s) => inRing(p, s.r)) && !near.some((w) => { for (let i = 1; i < w.r.length; i++) { const a = w.r[i - 1], dx = w.r[i].x - a.x, dy = w.r[i].y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t) < w.half) return true } return false })
    if (r.some((p) => !Number.isFinite(L.groundM(p)) || L.excluded(p))) continue
    if (f.style.garden!.kind === 'dry') dry++
    garden(k, r, f.style.garden!, L.groundM, free, d < NEAR_M, rocks.filter((p) => inRing(p, r)))
    yield
  }
  if (!k.pos.length) return null
  const geo = new THREE.BufferGeometry(), group = L.group('osm-japan-gardens')
  geo.setAttribute('position', new THREE.Float32BufferAttribute(k.pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(k.nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(k.col, 3))
  geo.computeBoundingSphere()
  const mesh = new THREE.Mesh(geo, applyGroundDepthNudge(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 }))); mesh.name = 'osm-japan-garden'; mesh.userData.standsUp = true; group.add(mesh)
  group.userData.estimated = 'The outline is the map\'s; the gravel, stones and shrubs are the usual ones of such a garden, not surveyed.'
  group.userData.gardens = list.length; group.userData.dry = dry
  return group
}
