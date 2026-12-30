// ─── Rooms and zones: a name for a piece of a floor ──────────────────────────
// Rooms come out of the spaces of the model, cut at the height of the plan.
// Zones are drawn by a person, for what the model has no space for. Both are a
// ring of points in metres of the project. Pure, but for `roomsOf`.

import { IFCBUILDINGSTOREY, IFCRELAGGREGATES, IFCSPACE, type IfcAPI } from 'web-ifc'
import { sliceTriangles } from '../drawing/plan-cut'
import type { PlanPoint, Storey, Zone } from './types'

export interface Room {
  /** GlobalId of the space. */
  g: string
  /** Its long name, which says what it is; the short one when there is no other. */
  name: string
  /** Its number, when it has both. */
  code: string
  /** Storey of its file. */
  storey: string
  /** x, y of each corner, in metres of the project. */
  ring: number[]
}

const area2 = (r: readonly number[]): number => { let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1]; return a }
/** Square metres. */
export const areaOf = (r: readonly number[]): number => Math.abs(area2(r)) / 2

export function inside(r: readonly number[], p: PlanPoint): boolean {
  let on = false
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > p.y) !== (r[j + 1] > p.y) && p.x < ((r[j] - r[i]) * (p.y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) on = !on
  return on
}
/** Metres to its nearest side. */
export function toEdge(r: readonly number[], p: PlanPoint): number {
  let best = Infinity
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const dx = r[i] - r[j], dy = r[i + 1] - r[j + 1], l = dx * dx + dy * dy, u = l ? Math.max(0, Math.min(1, ((p.x - r[j]) * dx + (p.y - r[j + 1]) * dy) / l)) : 0; best = Math.min(best, Math.hypot(p.x - r[j] - u * dx, p.y - r[j + 1] - u * dy)) }
  return best
}

/** The point farthest from its sides, where its name fits, and how far that is. In an L the middle would fall outside. */
export function heartOf(r: readonly number[]): PlanPoint & { room: number; /** Metres free to its left and right, on its height. */ wide: number } {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]) }
  let best = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, room: 0 }, w = x1 - x0, h = y1 - y0
  const look = (cx: number, cy: number): void => { const n = 12; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const p = { x: cx + (i / n - 0.5) * w, y: cy + (j / n - 0.5) * h }; if (!inside(r, p)) continue; const d = toEdge(r, p); if (d > best.room + 1e-6) best = { ...p, room: d } } }
  look(best.x, best.y); for (let k = 0; k < 3; k++) { w /= 5; h /= 5; look(best.x, best.y) }
  let left = Infinity, right = Infinity
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > best.y) !== (r[j + 1] > best.y)) { const d = ((r[j] - r[i]) * (best.y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i] - best.x; if (d < 0) left = Math.min(left, -d); else right = Math.min(right, d) }
  const half = Math.min(left, right)
  return { ...best, wide: Number.isFinite(half) ? half * 2 : 0 }
}

/** A room of the model or a zone that somebody drew: a photo is in it the same way. */
export interface Place { id: string; name: string; code: string; ring: readonly number[]; hand: boolean; heart: ReturnType<typeof heartOf> }
export const placeOf = (r: Room): Place => ({ id: r.g, name: r.name, code: r.code, ring: r.ring, hand: false, heart: heartOf(r.ring) })
export const zoneOf = (z: Zone): Place => ({ id: z.id, name: z.name, code: '', ring: z.ring, hand: true, heart: heartOf(z.ring) })
/** Two disciplines that bring the same room bring it once. */
export function onePlaceEach(list: readonly Place[]): Place[] {
  const out: Place[] = []
  for (const p of list) if (!out.some((q) => q.id === p.id || (q.name === p.name && inside(q.ring, p.heart) && Math.abs(areaOf(q.ring) - areaOf(p.ring)) < 0.15 * areaOf(p.ring)))) out.push(p)
  return out
}
/** The smallest one under a point. */
export const placeUnder = (places: readonly Place[], at: PlanPoint): Place | null => places.filter((p) => inside(p.ring, at)).sort((a, b) => areaOf(a.ring) - areaOf(b.ring))[0] ?? null
/** What is not known better than this says nothing of a room. */
const LOOSE_M = 2
/** Whether something at `at`, known to `margin` metres, is in it. Null: it is not, or the place is too loose to say it. */
export function isIn(p: Place, at: PlanPoint, margin: number | null): 'sure' | 'maybe' | null {
  if (margin === null || margin > LOOSE_M || !inside(p.ring, at)) return null
  return toEdge(p.ring, at) >= margin ? 'sure' : 'maybe'
}

/** Known too loosely to say it, and it could be. */
export const mayBeIn = (p: Place, at: PlanPoint, margin: number | null): boolean => isIn(p, at, margin) === null && (inside(p.ring, at) || toEdge(p.ring, at) <= (margin ?? LOOSE_M)) && (margin === null || margin > LOOSE_M)
/** An outline whose sides cross has no inside. */
export function crosses(r: readonly number[]): boolean {
  const n = r.length / 2, side = (a: number, b: number, c: number): number => (r[b * 2] - r[a * 2]) * (r[c * 2 + 1] - r[a * 2 + 1]) - (r[b * 2 + 1] - r[a * 2 + 1]) * (r[c * 2] - r[a * 2])
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue; const a = i, b = i + 1, c = j, d = (j + 1) % n; if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true }
  return false
}

const KEY = 0.002
/** The largest closed line of a cut, without the points that turn nothing. Null when it does not close. */
export function ringOf(seg: readonly number[]): number[] | null {
  const k = (x: number, y: number): string => `${Math.round(x / KEY)}|${Math.round(y / KEY)}`, ends = new Map<string, number[]>(), used = new Uint8Array(seg.length / 4)
  for (let i = 0; i < seg.length; i += 4) { const a = k(seg[i], seg[i + 1]), b = k(seg[i + 2], seg[i + 3]); if (a === b) { used[i / 4] = 1; continue } for (const e of [a, b]) { const l = ends.get(e); if (l) l.push(i / 4); else ends.set(e, [i / 4]) } }
  let best: number[] | null = null, most = 0
  for (let s = 0; s < used.length; s++) {
    if (used[s]) continue
    used[s] = 1
    const from = k(seg[s * 4], seg[s * 4 + 1]), r = [seg[s * 4], seg[s * 4 + 1], seg[s * 4 + 2], seg[s * 4 + 3]]
    let at = k(r[2], r[3]), closed = false
    for (let n = 0; n <= used.length; n++) {
      if (at === from) { closed = true; r.length -= 2; break }
      const i = ends.get(at)?.find((x) => !used[x])
      if (i === undefined) break
      used[i] = 1
      const flip = k(seg[i * 4], seg[i * 4 + 1]) !== at, x = seg[i * 4 + (flip ? 0 : 2)], y = seg[i * 4 + (flip ? 1 : 3)]
      r.push(x, y); at = k(x, y)
    }
    if (closed && areaOf(r) > most) { most = areaOf(r); best = r }
  }
  return best && straight(best)
}
function straight(r: number[]): number[] {
  const out: number[] = [], n = r.length
  for (let i = 0; i < n; i += 2) { const p = (i - 2 + n) % n, q = (i + 2) % n, ax = r[i] - r[p], ay = r[i + 1] - r[p + 1], bx = r[q] - r[i], by = r[q + 1] - r[i + 1]; if (Math.abs(ax * by - ay * bx) > 1e-3 * Math.hypot(ax, ay) * Math.hypot(bx, by) || ax * bx + ay * by < 0) out.push(r[i], r[i + 1]) }
  return out.length >= 6 ? out : r
}

type Line = Record<string, { value?: unknown } | Array<{ value?: unknown }> | null | undefined>
const text = (v: unknown): string => String((v as { value?: unknown } | null | undefined)?.value ?? '').trim()
const SMALLEST_M2 = 0.2, CUT_M = 1.2

/** The spaces of a file with a shape and a storey. The others are left out: nobody knows where they are. */
export function roomsOf(api: IfcAPI, m: number, /** Metres in one unit of the file. */ unit: number, storeys: readonly Storey[]): Room[] {
  const line = (id: number): Line => { try { return (api.GetLine(m, id) ?? {}) as Line } catch { return {} } }, parent = new Map<number, number>(), out: Room[] = []
  try { const ids = api.GetLineIDsWithType(m, IFCRELAGGREGATES); for (let i = 0; i < ids.size(); i++) { const l = line(ids.get(i)), p = Number((l.RelatingObject as { value?: unknown } | null)?.value); for (const c of (Array.isArray(l.RelatedObjects) ? l.RelatedObjects : [])) parent.set(Number(c?.value), p) } } catch { /* none */ }
  const of = new Map<number, Storey>(), floors = api.GetLineIDsWithType(m, IFCBUILDINGSTOREY)
  for (let i = 0; i < floors.size(); i++) {
    // The same name and the same height as `storeysOf` has: from its placement.
    try { const l = line(floors.get(i)), z = api.GetWorldTransformMatrix(m, Number((l.ObjectPlacement as { value?: unknown } | null)?.value))[14] * unit, s = storeys.find((x) => Math.abs(x.z - z) < 0.01 && x.name.trim() === text(l.Name)); if (s) of.set(floors.get(i), s) } catch { /* a storey without a place */ }
  }
  const spaces = api.GetLineIDsWithType(m, IFCSPACE)
  for (let i = 0; i < spaces.size(); i++) {
    const id = spaces.get(i); let at: number | undefined = id, storey: Storey | undefined
    for (let k = 0; at !== undefined && !storey && k < 6; k++) { at = parent.get(at); storey = at === undefined ? undefined : of.get(at) }
    if (!storey) continue
    const l = line(id), long = text(l.LongName), short = text(l.Name)
    if (!long && !short) continue
    try {
      const mesh = api.GetFlatMesh(m, id), tris: number[] = []; let o: [number, number, number] | null = null
      for (let k = 0; k < mesh.geometries.size(); k++) {
        const pg = mesh.geometries.get(k), gg = api.GetGeometry(m, pg.geometryExpressID), v = api.GetVertexArray(gg.GetVertexData(), gg.GetVertexDataSize()), idx = api.GetIndexArray(gg.GetIndexData(), gg.GetIndexDataSize()), M = pg.flatTransformation
        for (let t = 0; t < idx.length; t++) { const j = idx[t] * 6, x = v[j], y = v[j + 1], z = v[j + 2], X = M[0] * x + M[4] * y + M[8] * z + M[12], Y = M[1] * x + M[5] * y + M[9] * z + M[13], Z = M[2] * x + M[6] * y + M[10] * z + M[14]; o ??= [X, Y, Z]; tris.push(X - o[0], Y - o[1], Z - o[2]) }
        gg.delete()
      }
      if (!o || !tris.length) continue
      let low = Infinity, high = -Infinity; for (let t = 1; t < tris.length; t += 3) { low = Math.min(low, tris[t]); high = Math.max(high, tris[t]) }
      const seg: number[] = []; sliceTriangles(Float32Array.from(tris), { kind: 'plan', y: low + Math.min(CUT_M, (high - low) / 2) }, seg)
      const r = ringOf(seg)
      if (!r || areaOf(r) < SMALLEST_M2) continue
      out.push({ g: text(l.GlobalId), name: long || short, code: long && short !== long ? short : '', storey: storey.key, ring: r.map((c, k) => Math.round((c + (k % 2 ? -o![2] : o![0])) * 1000) / 1000) })
    } catch { /* a space without a shape */ }
  }
  return out
}

/** A way is drawn quickly: this close to a place, nobody is told that it was not entered. */
const BESIDE_M = 0.4
/** The places of a level that no way drawn on it enters. Null: there is none on it. */
export function notEntered(rooms: readonly Place[], legs: ReadonlyArray<{ level: string | null; path: ReadonlyArray<readonly [number, number]> }>, ids: readonly string[]): Place[] | null {
  const at: PlanPoint[] = []
  for (const { level, path } of legs) {
    if (!level || !ids.includes(level)) continue
    path.forEach(([x, y], i) => { const [a, b] = path[i + 1] ?? [x, y], n = Math.max(1, Math.ceil(Math.hypot(a - x, b - y) / 0.2)); for (let k = 0; k < n; k++) at.push({ x: x + ((a - x) * k) / n, y: y + ((b - y) * k) / n }) })
  }
  return at.length ? rooms.filter((r) => !at.some((p) => inside(r.ring, p) || toEdge(r.ring, p) <= BESIDE_M)) : null
}
