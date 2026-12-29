// ─── section ground ───────────────────────────────────────────────────────────
// The map's ground is a sheet. Cut by a section plane it left the sky showing
// under the street, and a station hung in it. This draws the cut face of the
// ground on the plane: from the street line down, as an architect's section does.
//
// It is DRAWN, NOT GEOLOGY: the layers are tones, no borehole says them.
//
// Where a model lies in the ground the face has a hole, so its rooms stay open.
// The hole comes from the model's own section: earth is what can be reached from
// the sides and from below without going through a wall, and is not between a
// floor and a ceiling. Over the earth lies the model's cut, in one tone with its
// outline: walls and slabs read by their thickness.
//
// Vertical planes only. Nothing is built, kept or asked of a model without one.

import * as THREE from 'three'
import { lidMesh } from './road-structures'

export interface Cut { point: THREE.Vector3; normal: THREE.Vector3 }

/** A vertical plane as a sheet of paper: `s` along it, height as in the scene. */
export interface CutFrame { origin: THREE.Vector3; along: THREE.Vector3; normal: THREE.Vector3 }

/** A model's section on that sheet: outline segments and the triangles of what is solid, (s, y) pairs. */
/** `colour`: a part of a section already there, drawn over it in its own colour. */
export interface SheetSection { edges: Float32Array; fills: Float32Array; colour?: THREE.Color }

/** Earth under the deepest part of the model, metres: past the foot of the view, also from the air. */
export const DEPTH_M = 5000
/** How far along the plane: past the fog. */
const REACH_M = 6000
const CELL_M = 0.1
const MAX_CELLS = 1400
/** A floor and a ceiling this close have a room between them, even if its ends are open. */
const ROOM_M = 14
/**
 * Toward the side that stays, or the plane would clip its own face. No more than that:
 * whatever crosses the plane stands out of the face by as much, and drew a hairline.
 */
/** Pieces lie a little over each other: side by side they let hairlines of the sky through. */
const LAP_M = 0.012
const EARTH_IN = 0.012, CAP_IN = 0.006, EDGE_IN = 0.004

export function cutFrame(cut: Cut, near: { x: number; z: number }): CutFrame | null {
  const n = cut.normal.clone().normalize()
  if (!Number.isFinite(n.x + n.y + n.z) || Math.abs(n.y) > 0.02) return null
  n.setY(0).normalize()
  const along = new THREE.Vector3(n.z, 0, -n.x)
  const off = (near.x - cut.point.x) * along.x + (near.z - cut.point.z) * along.z
  return { origin: new THREE.Vector3(cut.point.x + along.x * off, 0, cut.point.z + along.z * off), along, normal: n }
}

/** Where the triangles of a mesh cross the plane, as (s, y) pairs of segment ends. */
export function crossings(position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, index: THREE.BufferAttribute | null, matrix: THREE.Matrix4, f: CutFrame, inward = 0): number[] {
  const out: number[] = [], o = f.origin
  // The side of the plane is asked in the mesh's own units: only a triangle that crosses is taken to the scene.
  const e = matrix.elements, c = f.normal
  const kx = c.x * e[0] + c.z * e[2], ky = c.x * e[4] + c.z * e[6], kz = c.x * e[8] + c.z * e[10]
  const k0 = c.x * (e[12] - o.x) + c.z * (e[14] - o.z) - inward
  const side = (i: number): number => kx * position.getX(i) + ky * position.getY(i) + kz * position.getZ(i) + k0
  const n = index ? index.count : position.count
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], at = [0, 0, 0], d = [0, 0, 0]
  for (let i = 0; i + 2 < n; i += 3) {
    for (let k = 0; k < 3; k++) { at[k] = index ? index.getX(i + k) : i + k; d[k] = side(at[k]) }
    if (d[0] > 0 === d[1] > 0 && d[1] > 0 === d[2] > 0) continue
    for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(position, at[k]).applyMatrix4(matrix)
    for (let k = 0; k < 3; k++) {
      const j = (k + 1) % 3
      if (d[k] > 0 === d[j] > 0) continue
      const t = d[k] / (d[k] - d[j]), x = v[k].x + (v[j].x - v[k].x) * t, z = v[k].z + (v[j].z - v[k].z) * t
      out.push((x - o.x) * f.along.x + (z - o.z) * f.along.z, v[k].y + (v[j].y - v[k].y) * t)
    }
  }
  return out
}

/** Layers of ground a file brings with it: they are the earth, not something standing in it. */
const STRATA = /^IFC(GEOTECHNICALSTRATUM|SOLIDSTRATUM|VOIDSTRATUM|WATERSTRATUM|GEOMODEL|GEOSLICE)$/

export interface SectionedModel {
  getItemsByVisibility(visible: boolean): Promise<number[]>
  getItemsOfCategories(categories: RegExp[]): Promise<Record<string, number[]>>
  getGlobalTranformsIdsOfItems?(ids: number[]): Promise<number[]>
  getGlobalTransforms?(ids: number[]): Promise<Map<number, { itemId?: number | null }>>
  getSamples?(): Promise<Map<number, { item: number; material: number }>>
  getMaterials?(ids: number[]): Promise<Map<number, { r: number; g: number; b: number }>>
}

/**
 * What of a model is asked for its section; undefined for all of it. A stratum has a
 * floor and a top like a room: taken for one, the earth under the house was left out,
 * whole or in strips where the plane ran along the edges of its triangles.
 */
export async function standingInGround(model: SectionedModel): Promise<number[] | undefined> {
  const [hidden, found] = await Promise.all([model.getItemsByVisibility(false), model.getItemsOfCategories([STRATA])])
  const strata = new Set(Object.values(found).flat())
  if (hidden.length === 0 && strata.size === 0) return undefined
  const shown = await model.getItemsByVisibility(true)
  return strata.size > 0 ? shown.filter((id) => !strata.has(id)) : shown
}

/** What is put back in the ground, from the back to the front: earth and gravel, then the pipes in them. */
const PUT_IN = [/^IFC(EARTHWORKSFILL|REINFORCEDSOIL)$/, /^IFCPIPE(SEGMENT|FITTING)$/]

/**
 * Things in the ground that touch each other, by colour. Cut in the one tone of the walls, a
 * wall with its gravel, its drain and the earth behind it was one dark patch, like a hole.
 */
export async function putInGround(model: SectionedModel): Promise<Array<{ colour: THREE.Color; ids: number[] }>> {
  if (!model.getSamples || !model.getMaterials || !model.getGlobalTransforms || !model.getGlobalTranformsIdsOfItems) return []
  const found = await Promise.all(PUT_IN.map((re) => model.getItemsOfCategories([re]).then((r) => Object.values(r).flat())))
  // A pipe on its own hangs in a room: only beside earth of the file does it need telling apart.
  if (found[0].length === 0) return []
  const shown = new Set(await model.getItemsByVisibility(true)), wanted = found.map((l) => l.filter((id) => shown.has(id)))
  // The engine's own way from an item to its colour (getItemsMaterialDefinition) answers with that of another one.
  const places = await model.getGlobalTransforms(await model.getGlobalTranformsIdsOfItems(wanted.flat()))
  const materialOf = new Map<number, number>()
  for (const { item, material } of (await model.getSamples()).values()) {
    const id = places.get(item)?.itemId
    // A thing of two colours is drawn once, in its first.
    if (typeof id === 'number' && !materialOf.has(id)) materialOf.set(id, material)
  }
  const materials = await model.getMaterials([...new Set(materialOf.values())]), out: Array<{ colour: THREE.Color; ids: number[] }> = []
  for (const list of wanted) {
    const by = new Map<number, number[]>()
    for (const id of list) { const m = materialOf.get(id); if (m !== undefined) by.set(m, [...(by.get(m) ?? []), id]) }
    for (const [m, ids] of by) { const c = materials.get(m); if (c) out.push({ colour: new THREE.Color().setRGB(c.r / 255, c.g / 255, c.b / 255, THREE.SRGBColorSpace), ids }) }
  }
  return out
}

/**
 * The engine's section of a model, laid on the sheet. The engine fills every
 * outline by itself, so a tunnel cut across came out as a solid disc: an outline
 * inside another one of the same solid is a hole, and is taken out.
 */
export function sheetOf(section: { buffer: Float32Array; index: number; fillsIndices: readonly number[] }, matrix: THREE.Matrix4, f: CutFrame): SheetSection {
  const n = section.index, flat = new Float32Array(n * 2), v = new THREE.Vector3()
  for (let i = 0; i < n; i++) {
    v.fromArray(section.buffer, i * 3).applyMatrix4(matrix)
    flat[i * 2] = (v.x - f.origin.x) * f.along.x + (v.z - f.origin.z) * f.along.z
    flat[i * 2 + 1] = v.y
  }
  const tri = section.fillsIndices
  // Triangles that share a corner are one outline.
  const up = new Int32Array(n).map((_, i) => i)
  const root = (i: number): number => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i] } return i }
  for (let i = 0; i + 2 < tri.length; i += 3) { up[root(tri[i + 1])] = root(tri[i]); up[root(tri[i + 2])] = root(tri[i]) }
  interface Loop { tris: number[]; from: number; to: number; s0: number; s1: number; y0: number; y1: number; ring: THREE.Vector2[] | null; holes: Loop[]; hole: boolean }
  const loops = new Map<number, Loop>()
  for (let i = 0; i + 2 < tri.length; i += 3) {
    const id = root(tri[i])
    let l = loops.get(id)
    if (!l) loops.set(id, l = { tris: [], from: Infinity, to: -1, s0: Infinity, s1: -Infinity, y0: Infinity, y1: -Infinity, ring: null, holes: [], hole: false })
    for (let k = 0; k < 3; k++) {
      const p = tri[i + k], s = flat[p * 2], y = flat[p * 2 + 1]
      l.tris.push(p)
      l.from = Math.min(l.from, p); l.to = Math.max(l.to, p)
      l.s0 = Math.min(l.s0, s); l.s1 = Math.max(l.s1, s); l.y0 = Math.min(l.y0, y); l.y1 = Math.max(l.y1, y)
    }
  }
  const all = [...loops.values()].sort((a, b) => a.from - b.from)
  const ringOf = (l: Loop): THREE.Vector2[] => l.ring ??= outlineOf(l.tris).map((p) => new THREE.Vector2(flat[p * 2], flat[p * 2 + 1]))
  // One solid's points lie together in the buffer: only outlines whose runs mix are of the same one.
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length && all[j].from <= all[i].to; j++) {
    for (const [out, inn] of [[all[i], all[j]], [all[j], all[i]]] as const) {
      if (inn.hole || out.hole || inn.s0 <= out.s0 || inn.s1 >= out.s1 || inn.y0 <= out.y0 || inn.y1 >= out.y1) continue
      const p = ringOf(inn)[0]
      if (p && insideOf(p, ringOf(out))) { inn.hole = true; out.holes.push(inn) }
    }
  }
  const fills: number[] = []
  for (const l of all) {
    if (l.hole) continue
    const holes = l.holes.map(ringOf).filter((r) => r.length >= 3)
    if (holes.length === 0) { for (const p of l.tris) fills.push(flat[p * 2], flat[p * 2 + 1]); continue }
    const outer = [...ringOf(l)]
    if (THREE.ShapeUtils.isClockWise(outer)) outer.reverse()
    for (const h of holes) if (!THREE.ShapeUtils.isClockWise(h)) h.reverse()
    const points = [...outer, ...holes.flat()]
    for (const t of THREE.ShapeUtils.triangulateShape(outer, holes)) for (const k of t) fills.push(points[k].x, points[k].y)
  }
  return { edges: flat, fills: new Float32Array(fills) }
}

/** The outline of a triangulated patch: the sides only one triangle has, in order. */
function outlineOf(tris: readonly number[]): number[] {
  const sides = new Map<string, [number, number]>()
  for (let i = 0; i + 2 < tris.length; i += 3) for (let k = 0; k < 3; k++) {
    const a = tris[i + k], b = tris[i + (k + 1) % 3], key = a < b ? `${a},${b}` : `${b},${a}`
    if (!sides.delete(key)) sides.set(key, [a, b])
  }
  const next = new Map<number, number[]>()
  for (const [a, b] of sides.values()) { next.set(a, [...(next.get(a) ?? []), b]); next.set(b, [...(next.get(b) ?? []), a]) }
  const start = next.keys().next().value
  if (start === undefined) return []
  const out = [start]
  for (let prev = -1, at = start; out.length <= next.size;) {
    const to = (next.get(at) ?? []).find((p) => p !== prev)
    if (to === undefined || to === start) break
    out.push(to); prev = at; at = to
  }
  return out
}

function insideOf(p: THREE.Vector2, ring: readonly THREE.Vector2[]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j]
    if (a.y > p.y !== b.y > p.y && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

/** Highest point of the segments at `s`, or null where none passes. */
export function heightAt(segments: readonly number[], s: number): number | null {
  let top: number | null = null
  for (let i = 0; i + 3 < segments.length; i += 4) {
    const a = segments[i], b = segments[i + 2]
    if (s < Math.min(a, b) || s > Math.max(a, b)) continue
    const y = Math.abs(b - a) < 1e-9 ? Math.max(segments[i + 1], segments[i + 3])
      : segments[i + 1] + (segments[i + 3] - segments[i + 1]) * ((s - a) / (b - a))
    if (top === null || y > top) top = y
  }
  return top
}

/** Which cells of a sheet are earth. Row 0 is the lowest. */
export interface EarthGrid { s0: number; y0: number; cell: number; w: number; h: number; earth: Uint8Array }

export function earthGrid(sections: readonly SheetSection[], topAt: (s: number) => number): EarthGrid | null {
  let s0 = Infinity, s1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (const c of sections) for (let i = 0; i + 1 < c.edges.length; i += 2) {
    const s = c.edges[i], y = c.edges[i + 1]
    if (y > topAt(s) + 1) continue
    s0 = Math.min(s0, s); s1 = Math.max(s1, s); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
  }
  if (!(s1 > s0)) return null
  const cell = Math.max(CELL_M, (s1 - s0) / MAX_CELLS, (y1 - y0) / MAX_CELLS)
  s0 -= cell * 5; y0 -= cell * 5
  const w = Math.ceil((s1 - s0) / cell) + 5, h = Math.ceil((y1 - y0) / cell) + 5
  const solid = new Uint8Array(w * h)
  for (const c of sections) {
    const p = c.fills
    for (let i = 0; i + 5 < p.length; i += 6) {
      const ax = (p[i] - s0) / cell, ay = (p[i + 1] - y0) / cell, bx = (p[i + 2] - s0) / cell, by = (p[i + 3] - y0) / cell, cx = (p[i + 4] - s0) / cell, cy = (p[i + 5] - y0) / cell
      const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
      if (Math.abs(area) < 1e-9) continue
      for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy) - 0.5)); y <= Math.min(h - 1, Math.max(ay, by, cy)); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 0.5)); x <= Math.min(w - 1, Math.max(ax, bx, cx)); x++) {
        const px = x + 0.5, py = y + 0.5
        const u = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / area, v = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / area
        if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) solid[y * w + x] = 1
      }
    }
    // Thin walls fall between the centres of the cells: their outline does not.
    const e = c.edges
    for (let i = 0; i + 3 < e.length; i += 4) {
      const steps = Math.ceil(Math.hypot(e[i + 2] - e[i], e[i + 3] - e[i + 1]) / cell * 2) + 1
      for (let k = 0; k <= steps; k++) {
        const x = Math.floor((e[i] + (e[i + 2] - e[i]) * k / steps - s0) / cell), y = Math.floor((e[i + 1] + (e[i + 3] - e[i + 1]) * k / steps - y0) / cell)
        if (x >= 0 && y >= 0 && x < w && y < h) solid[y * w + x] = 1
      }
    }
  }
  // Parts that nearly touch are closed: a joint of a finger is no way in for the earth.
  const shut = new Uint8Array(solid)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (solid[y * w + x]) {
    if (x > 0) shut[y * w + x - 1] = 1
    if (x < w - 1) shut[y * w + x + 1] = 1
    if (y > 0) shut[(y - 1) * w + x] = 1
    if (y < h - 1) shut[(y + 1) * w + x] = 1
  }
  const room = new Uint8Array(w * h), reach = Math.round(ROOM_M / cell)
  for (let x = 0; x < w; x++) {
    let last = -1
    for (let y = 0; y < h; y++) if (solid[y * w + x]) {
      if (last >= 0 && y - last > 1 && y - last <= reach) for (let k = last + 1; k < y; k++) room[k * w + x] = 1
      last = y
    }
  }
  const tops = new Float32Array(w)
  for (let x = 0; x < w; x++) tops[x] = topAt(s0 + (x + 0.5) * cell)
  const earth = new Uint8Array(w * h), queue: number[] = []
  const ask = (x: number, y: number): void => {
    const i = y * w + x
    if (earth[i] || shut[i] || y0 + y * cell > tops[x]) return
    earth[i] = 1; queue.push(i)
  }
  for (let x = 0; x < w; x++) ask(x, 0)
  for (let y = 0; y < h; y++) { ask(0, y); ask(w - 1, y) }
  while (queue.length) {
    const i = queue.pop()!, x = i % w, y = (i - x) / w
    if (x > 0) ask(x - 1, y)
    if (x < w - 1) ask(x + 1, y)
    if (y > 0) ask(x, y - 1)
    if (y < h - 1) ask(x, y + 1)
  }
  // A room open at its ends is a room still: a tunnel cut along its length.
  // Only where the earth between is walled off above and below; under a lone roof slab it stays.
  for (let i = 0; i < earth.length; i++) if (room[i]) earth[i] = 0
  // Back under the walls, whose cut is drawn over it, never into a room.
  for (let turn = 0; turn < 3; turn++) {
    const from = new Uint8Array(earth)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (from[i] || !shut[i] || room[i] || (!solid[i] && turn > 0)) continue
      if ((x > 0 && from[i - 1]) || (x < w - 1 && from[i + 1]) || (y > 0 && from[i - w]) || (y < h - 1 && from[i + w])) earth[i] = 1
    }
  }
  return { s0, y0, cell, w, h, earth }
}

/** Stops along the plane: every metre near the models, further apart far out. */
export function stations(from: number, to: number, reach = REACH_M): number[] {
  const out: number[] = []
  for (let s = from; s <= to; s += 1) out.push(s)
  const last = out[out.length - 1] ?? from
  for (let step = 1.5, s = last + step; s < last + reach; step *= 1.09, s += step) out.push(s)
  for (let step = 1.5, s = from - step; s > from - reach; step *= 1.09, s -= step) out.unshift(s)
  return out
}

/** The face: positions in the scene and, per point, metres along and metres under the street. */
export function earthFace(f: CutFrame, grid: EarthGrid | null, topAt: (s: number) => number, bottom: number): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], index: number[] = []
  const put = (s: number, y: number, top: number): number => {
    pos.push(f.origin.x + f.along.x * s + f.normal.x * EARTH_IN, y, f.origin.z + f.along.z * s + f.normal.z * EARTH_IN)
    uv.push(s, top - y)
    return pos.length / 3 - 1
  }
  const quad = (a: number, b: number, lo: number, hiA: number, hiB: number, ta: number, tb: number): void => {
    if (hiA <= lo && hiB <= lo) return
    const p = put(a - LAP_M, lo - LAP_M, ta), q = put(b + LAP_M, lo - LAP_M, tb), r = put(b + LAP_M, Math.max(hiB, lo), tb), t = put(a - LAP_M, Math.max(hiA, lo), ta)
    index.push(p, q, r, p, r, t)
  }
  const g0 = grid ? grid.s0 : 0, g1 = grid ? grid.s0 + grid.w * grid.cell : 0
  const stops = stations(Math.min(g0, -60) - 60, Math.max(g1, 60) + 60).filter((s) => !grid || s < g0 || s > g1)
  if (grid) { stops.push(g0, g1); stops.sort((a, b) => a - b) }
  let ta = topAt(stops[0])
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1], b = stops[i], tb = topAt(b)
    if (!(grid && a === g0 && b === g1)) quad(a, b, bottom, ta, tb, ta, tb)
    ta = tb
  }
  if (grid) {
    const { w, h, cell, y0, earth } = grid
    for (let x = 0; x < w; x++) {
      const a = g0 + x * cell, b = a + cell, ha = topAt(a), hb = topAt(b)
      const rows = Math.min(h, Math.ceil((Math.max(ha, hb) - y0) / cell))
      quad(a, b, bottom, Math.min(y0, ha), Math.min(y0, hb), ha, hb)
      for (let y = 0; y < rows;) {
        if (!earth[y * w + x]) { y++; continue }
        const lo = y0 + y * cell
        while (y < rows && earth[y * w + x]) y++
        const hi = y0 + y * cell, open = y >= rows - 1
        quad(a, b, lo, open ? ha : Math.min(hi, ha), open ? hb : Math.min(hi, hb), ha, hb)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  return g
}

/** Tone per depth, metres under the street: quiet, and one tone from 45 m down. */
const TONES: ReadonlyArray<readonly [number, string]> = [
  [0, '#5c5148'], [0.35, '#61564c'], [0.6, '#7d6d5d'], [2.6, '#82715f'], [3.4, '#8d7b67'], [7.5, '#8a7865'],
  [8.6, '#7b6b5b'], [13, '#786859'], [14.6, '#857462'], [21, '#806f5e'], [23.5, '#726355'], [33, '#6e6053'], [45, '#685b4f'], [64, '#63574c'],
]
const SPAN_M = 64

export function toneAt(depth: number): THREE.Color {
  let i = 1
  while (i < TONES.length - 1 && TONES[i][0] < depth) i++
  const [d0, a] = TONES[i - 1], [d1, b] = TONES[i]
  return new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, (depth - d0) / (d1 - d0))))
}

function toneTexture(): THREE.DataTexture {
  const N = 512, data = new Uint8Array(N * 4)
  for (let i = 0; i < N; i++) {
    const c = toneAt((i + 0.5) / N * SPAN_M).convertLinearToSRGB()
    data.set([Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255), 255], i * 4)
  }
  const t = new THREE.DataTexture(data, 1, N)
  t.colorSpace = THREE.SRGBColorSpace
  t.minFilter = t.magFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}

function earthMaterial(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ map: toneTexture(), side: THREE.DoubleSide })
  m.name = 'section-earth'
  m.onBeforeCompile = (shader) => {
    // The layers roll a little and fade into one another far out. The street line is not touched.
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
  float along = vMapUv.x, under = vMapUv.y;
  float roll = sin( along * 0.043 ) * 0.55 + sin( along * 0.017 + 1.7 ) * 0.9 + sin( along * 0.11 + 0.6 ) * 0.16;
  float at = max( under + roll * smoothstep( 0.8, 9.0, under ), 0.0 );
  diffuseColor *= texture2D( map, vec2( 0.5, clamp( at / ${SPAN_M.toFixed(1)}, 0.001, 0.999 ) ) );`)
  }
  m.customProgramCacheKey = () => 'section-earth'
  return m
}

/** Past the earth, towards the side that stays. */
const FRINGE_IN = 0.02

/**
 * The lid over an opening hides the ground from above. Cut open, one looks in under it, and the
 * ground showed as a band across the rooms: this closes the slit, from the lid down to the ground,
 * as unseen as the lid itself.
 */
export function lidFringe(f: CutFrame, lids: readonly number[], topAt: (s: number) => number): THREE.Mesh | null {
  const pos: number[] = []
  const at = (s: number, y: number): [number, number, number] => [f.origin.x + f.along.x * s + f.normal.x * FRINGE_IN, y, f.origin.z + f.along.z * s + f.normal.z * FRINGE_IN]
  for (let i = 0; i + 3 < lids.length; i += 4) {
    const [a, ya, b, yb] = lids.slice(i, i + 4)
    if (Math.abs(b - a) < 1e-4) continue
    const A = at(a, ya + 0.01), B = at(b, yb + 0.01), C = at(b, Math.min(topAt(b), yb) - 0.12), D = at(a, Math.min(topAt(a), ya) - 0.12)
    pos.push(...A, ...B, ...C, ...A, ...C, ...D)
  }
  if (pos.length === 0) return null
  // As the lid, with its bias: or the edge of the ground, which has one too, comes out before it.
  const m = lidMesh(new Float32Array(pos), { x: 0, y: 0 })!
  ;(m.material as THREE.Material).side = THREE.DoubleSide
  m.name = 'section-lid'
  return m
}

export interface SectionGroundDeps {
  scene: THREE.Scene
  /** Drawn height of the street along the plane, world metres. */
  streetProfile(f: CutFrame): (s: number) => number
  /** Sections of the models that lie in the ground, on that sheet. */
  sections(f: CutFrame): Promise<SheetSection[]>
  /** Where the lids over the openings of the ground cross the plane (crossings). */
  lids?(f: CutFrame): number[]
  /** Where to centre the sheet, and the lowest point of the models. */
  focus(): { x: number; z: number; low: number }
}

export interface SectionGround {
  /** Every few frames. `key` says when the ground or a model has changed. */
  update(cuts: readonly Cut[], key: string, look: { glow: number; cap: string | null }): void
  clear(): void
}

export function createSectionGround(deps: SectionGroundDeps): SectionGround {
  let group: THREE.Group | null = null
  let built = '', seen = '', run = 0, glow = -1
  const drop = (g: THREE.Group | null): void => {
    if (!g) return
    g.removeFromParent()
    g.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
      const mat = m.material as THREE.MeshBasicMaterial | undefined
      mat?.map?.dispose(); mat?.dispose()
    })
  }
  const dim = (): void => group?.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined
    // The earth goes dark with the city; the cut of the model stays readable against it.
    if (m) m.color.copy(m.userData.day as THREE.Color).multiplyScalar(1 - (m.name === 'section-earth' ? 0.62 : 0.3) * glow)
  })
  async function build(cuts: readonly Cut[], cap: string | null, mine: number): Promise<void> {
    const next = new THREE.Group()
    next.name = 'section-ground'
    const at = deps.focus()
    for (const cut of cuts) {
      const f = cutFrame(cut, at)
      if (!f) continue
      const sections = await deps.sections(f)
      if (mine !== run) { drop(next); return }
      const top = deps.streetProfile(f)
      const earth = new THREE.Mesh(earthFace(f, earthGrid(sections.filter((c) => !c.colour), top), top, at.low - DEPTH_M), earthMaterial())
      next.add(earth)
      const fringe = lidFringe(f, deps.lids?.(f) ?? [], top)
      if (fringe) next.add(fringe)
      // In this order: what lies in the gravel is drawn after it, at the same depth.
      if (cap) for (const c of sections) next.add(...capOf(f, c, cap).map((o) => { o.renderOrder = c.colour ? 1 + sections.indexOf(c) * 0.001 : 0; return o }))
    }
    next.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined
      if (!m) return
      m.userData.day = m.color.clone()
      o.raycast = () => {}
      o.frustumCulled = false
      o.userData.noShadow = true
    })
    drop(group)
    group = next
    deps.scene.add(next)
    dim()
  }
  return {
    update(cuts, key, look) {
      const upright = cuts.filter((c) => Math.abs(c.normal.y) <= 0.02 * c.normal.length())
      if (upright.length === 0) { if (group || seen) this.clear(); return }
      if (glow !== look.glow) { glow = look.glow; dim() }
      const now = `${key}|${look.cap}|${upright.map((c) => [...c.point.toArray(), ...c.normal.toArray()].map((n) => n.toFixed(3)).join()).join(';')}`
      // A plane being dragged moves on every frame: wait until it rests.
      if (now !== seen) { seen = now; return }
      if (now === built) return
      built = now
      void build(upright, look.cap, ++run).catch((err: unknown) => console.warn('[geo] cut face of the ground:', err))
    },
    clear() { run++; built = seen = ''; drop(group); group = null },
  }
}

/** The model's own cut: one tone, or the colour of the part, and its outline darker. */
function capOf(f: CutFrame, c: SheetSection, colour: string): THREE.Object3D[] {
  const lay = (sheet: Float32Array, inward: number): THREE.BufferGeometry => {
    const p = new Float32Array(sheet.length / 2 * 3)
    for (let i = 0, k = 0; i + 1 < sheet.length; i += 2, k += 3) {
      p[k] = f.origin.x + f.along.x * sheet[i] + f.normal.x * inward
      p[k + 1] = sheet[i + 1]
      p[k + 2] = f.origin.z + f.along.z * sheet[i] + f.normal.z * inward
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3))
  }
  const tone = c.colour ?? new THREE.Color(colour), over = c.colour ? 2 : 1
  const fill = new THREE.Mesh(lay(c.fills, CAP_IN), new THREE.MeshBasicMaterial({ color: tone, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -over, polygonOffsetUnits: -4 * over }))
  fill.name = c.colour ? 'section-part' : 'section-cap'
  const line = new THREE.LineSegments(lay(c.edges, EDGE_IN), new THREE.LineBasicMaterial({ color: tone.clone().multiplyScalar(0.3) }))
  return [fill, line]
}
