// ─── The outlines of a converted model, without the quadratic loops ───────────
// For every shape the Fragments importer joins coplanar triangles into faces,
// chains their open edges into outlines and groups smooth neighbours. It did so
// comparing texts ("x/y/z") and walking every face for each triangle: a fifth of
// the time of a big IFC. Same algorithm here with numbers and indexes, so the
// result is the same down to the order (shell-data.test.ts compares both).
// Anything out of the ordinary goes to the original, errors included.

export interface ShellSettings {
  threshold: number
  precision: number
  normalPrecision: number
  planePrecision: number
  faceThreshold: number
  categoryFaceThresholds?: Map<number, number>
}
export interface ShellInput {
  position: ArrayLike<number>
  normals: ArrayLike<number>
  index: ArrayLike<number>
  raw: boolean
  settings: ShellSettings
  category?: number
}
type XYZ = { x: number; y: number; z: number }
type Bounds = { min: XYZ; max: XYZ }
export interface Shell {
  bbox: Bounds
  type: number
  profiles: Map<number, number[]>
  holes: Map<number, number[][]>
  points: number[][]
  profilesFaceIds: number[]
}
/** The static helpers of the engine's GeomsFbUtils that this replaces or calls. */
export interface ShellUtils {
  getAABB(position: ArrayLike<number>): Bounds
  makeDecimal(value: number): number
  getShellData(input: ShellInput): Shell
  getRawShellData(index: ArrayLike<number>, position: ArrayLike<number>, bbox: Bounds, settings: ShellSettings, category?: number): Shell
  computeShellFaceIds(shell: Shell, settings: ShellSettings, category?: number): void
}

const SHELL = 1 // RepresentationClass.SHELL
const installed = new WeakSet<object>()

/** Replaces the three slow helpers of `utils`. Safe to call twice; a no-op on an engine without them. */
export function installFastShells(target: unknown): void {
  const utils = target as Partial<ShellUtils> | undefined
  if (!utils || installed.has(utils)) return
  const { getShellData, getRawShellData, computeShellFaceIds, makeDecimal, getAABB } = utils
  if (!getShellData || !getRawShellData || !computeShellFaceIds || !makeDecimal || !getAABB) return
  installed.add(utils)
  const u = utils as ShellUtils

  u.computeShellFaceIds = (shell, settings, category) => {
    if (!smoothFaceIds(u, shell, settings, category)) computeShellFaceIds.call(u, shell, settings, category)
  }
  u.getRawShellData = (index, position, bbox, settings, category) =>
    rawShell(u, index, position, bbox, settings, category) ?? getRawShellData.call(u, index, position, bbox, settings, category)
  u.getShellData = (input) => {
    let shell: Shell | null = null
    if (!input.raw && input.position.length / 3 <= input.settings.threshold) {
      try { shell = outlinedShell(u, input) } catch { /* the original decides, and throws its own error */ }
    }
    return shell ?? getShellData.call(u, input)
  }
}

/** Open-addressing table over tuples of numbers kept elsewhere: finds or adds, in order of arrival. */
class NumberTable {
  private readonly slots: Int32Array
  private readonly mask: number
  private readonly float = new Float64Array(1)
  private readonly words = new Int32Array(this.float.buffer)
  private hash = 0
  count = 0

  constructor(capacity: number) {
    let size = 16
    while (size < capacity * 2 + 2) size *= 2
    this.slots = new Int32Array(size).fill(-1)
    this.mask = size - 1
  }
  start(): void { this.hash = 0 }
  mix(value: number): void {
    this.float[0] = value + 0 // -0 and 0 are the same number, and the same text
    const h = Math.imul(this.hash ^ this.words[0], 0x9e3779b1)
    const g = Math.imul((h ^ (h >>> 15)) ^ this.words[1], 0x85ebca6b)
    this.hash = g ^ (g >>> 13)
  }
  /** The id for which `same(id)` holds, or `count` (now taken) when there is none. */
  find(same: (id: number) => boolean): number {
    for (let slot = this.hash & this.mask; ; slot = (slot + 1) & this.mask) {
      const id = this.slots[slot]
      if (id < 0) { this.slots[slot] = this.count; return this.count++ }
      if (same(id)) return id
    }
  }
}

/** Corner index → point id, equal coordinates sharing one. Null for a coordinate that is not a number. */
function pointIds(position: ArrayLike<number>, round: ((v: number) => number) | null) {
  const corners = position.length / 3
  const ids = new Int32Array(corners).fill(-1)
  const table = new NumberTable(corners)
  const points: number[][] = []
  let x = 0, y = 0, z = 0
  const same = (id: number): boolean => { const p = points[id]; return p[0] === x && p[1] === y && p[2] === z }
  const idOf = (corner: number): number => {
    const known = ids[corner]
    if (known >= 0) return known
    x = position[corner * 3]; y = position[corner * 3 + 1]; z = position[corner * 3 + 2]
    if (round) { x = round(x); y = round(y); z = round(z) }
    if (Number.isNaN(x + y + z)) throw new RangeError('not a coordinate')
    table.start(); table.mix(x); table.mix(y); table.mix(z)
    const id = table.find(same)
    if (id === points.length) points.push([x, y, z])
    ids[corner] = id
    return id
  }
  return { points, idOf }
}

/** Every triangle as it comes, equal corners shared. */
function rawShell(
  u: ShellUtils, index: ArrayLike<number>, position: ArrayLike<number>, bbox: Bounds, settings: ShellSettings, category?: number,
): Shell | null {
  const { points, idOf } = pointIds(position, null)
  const profiles = new Map<number, number[]>()
  try {
    for (let i = 0; i < index.length - 2; i += 3) {
      profiles.set(profiles.size, [idOf(index[i]), idOf(index[i + 1]), idOf(index[i + 2])])
    }
  } catch { return null }
  const shell: Shell = { bbox, type: SHELL, profiles, holes: new Map(), points, profilesFaceIds: [] }
  if (category && settings.categoryFaceThresholds?.has(category)) u.computeShellFaceIds(shell, settings, category)
  else for (let i = 0; i < profiles.size; i++) shell.profilesFaceIds.push(0)
  return shell
}

interface PlaneOf { nx: number; ny: number; nz: number; c: number; triangles: number[] }
interface FaceOf {
  id: number
  plane: PlaneOf
  /** Edge → its two points in the direction of the last triangle that used it. */
  edges: Map<number, number>
  /** Edges with one triangle (an odd number of them), in order of arrival. */
  open: Set<number>
}

/** Triangles of each plane, planes in order of arrival. Null when a plane is not made of numbers. */
function groupByPlane({ position, normals, index, settings }: ShellInput): PlaneOf[] | null {
  const { normalPrecision, planePrecision } = settings
  const corners = position.length / 3
  const planeOf = new Int32Array(corners).fill(-1)
  const table = new NumberTable(corners)
  const planes: PlaneOf[] = []
  let nx = 0, ny = 0, nz = 0, c = 0
  const same = (id: number): boolean => { const p = planes[id]; return p.nx === nx && p.ny === ny && p.nz === nz && p.c === c }
  for (let i = 0; i < index.length - 2; i += 3) {
    const v = index[i]
    let id = planeOf[v]
    if (id < 0) {
      const ax = normals[v * 3], ay = normals[v * 3 + 1], az = normals[v * 3 + 2]
      const constant = -(position[v * 3] * ax + position[v * 3 + 1] * ay + position[v * 3 + 2] * az)
      nx = Math.round(ax * normalPrecision) / normalPrecision
      ny = Math.round(ay * normalPrecision) / normalPrecision
      nz = Math.round(az * normalPrecision) / normalPrecision
      c = Math.round(constant * planePrecision) / planePrecision
      if (!Number.isFinite(nx + ny + nz + c)) return null
      table.start(); table.mix(nx); table.mix(ny); table.mix(nz); table.mix(c)
      id = table.find(same)
      if (id === planes.length) planes.push({ nx, ny, nz, c, triangles: [] })
      planeOf[v] = id
    }
    planes[id].triangles.push(i)
  }
  return planes
}

function outlinedShell(u: ShellUtils, input: ShellInput): Shell | null {
  const { position, index, settings, category } = input
  const { precision } = settings
  const bbox = u.getAABB(position)
  const ends = [bbox.min.x, bbox.min.y, bbox.min.z, bbox.max.x, bbox.max.y, bbox.max.z]
  if (!ends.every(Number.isFinite) || ends.every((v) => v === 0)) return null
  const planes = groupByPlane(input)
  if (!planes) return null

  const n = position.length / 3 // more than any point id: an edge is a * n + b
  const { points, idOf } = pointIds(position, (v) => Math.round(v * precision) / precision)
  const shortest = 1 / precision * 10
  const apart = (a: number, b: number): boolean => {
    const dx = position[a * 3] - position[b * 3]
    const dy = position[a * 3 + 1] - position[b * 3 + 1]
    const dz = position[a * 3 + 2] - position[b * 3 + 2]
    return Math.sqrt(dx * dx + dy * dy + dz * dz) > shortest
  }

  const faces = new Map<number, FaceOf>()
  let nextFace = 0
  for (const plane of planes) {
    // Within a plane an edge is open in one face at most: a triangle that
    // touches two faces merges them. Faces of other planes never match.
    const openIn = new Map<number, number>()
    const toggle = (face: FaceOf, edge: number): void => {
      if (face.open.delete(edge)) openIn.delete(edge)
      else { face.open.add(edge); openIn.set(edge, face.id) }
    }
    for (const t of plane.triangles) {
      const a = index[t], b = index[t + 1], c = index[t + 2]
      if (!(apart(a, b) && apart(a, c) && apart(b, c))) continue
      const p1 = idOf(a), p2 = idOf(b), p3 = idOf(c)
      if (p1 === p2 || p2 === p3 || p1 === p3) return null
      const e1 = p1 < p2 ? p1 * n + p2 : p2 * n + p1
      const e2 = p2 < p3 ? p2 * n + p3 : p3 * n + p2
      const e3 = p3 < p1 ? p3 * n + p1 : p1 * n + p3
      const touched = [openIn.get(e1), openIn.get(e2), openIn.get(e3)].filter((f): f is number => f !== undefined)
      let face: FaceOf
      if (touched.length === 0) {
        face = { id: nextFace++, plane, edges: new Map(), open: new Set() }
        faces.set(face.id, face)
      } else {
        // The oldest face takes the triangle and then the other ones, by age.
        touched.sort((x, y) => x - y)
        face = faces.get(touched[0])!
      }
      toggle(face, e1); face.edges.set(e1, p1 * n + p2)
      toggle(face, e2); face.edges.set(e2, p2 * n + p3)
      toggle(face, e3); face.edges.set(e3, p3 * n + p1)
      for (let i = 1; i < touched.length; i++) {
        if (touched[i] === touched[i - 1]) continue
        const other = faces.get(touched[i])!
        for (const [edge, ends2] of other.edges) face.edges.set(edge, ends2)
        for (const edge of other.open) toggle(face, edge)
        faces.delete(other.id)
      }
    }
  }

  const profiles = new Map<number, number[]>()
  const holes = new Map<number, number[][]>()
  for (const face of faces.values()) {
    if (face.open.size === 0) return u.getRawShellData(index, position, bbox, settings, category)
    const outlines = chainOutlines(face, n)
    if (!outlines) return null
    let biggest = -1
    let size = 0
    outlines.forEach((outline, i) => {
      const area = outlineArea(outline, points, face.plane)
      if (area > size) { size = area; biggest = i }
    })
    if (biggest < 0) continue
    const rest = outlines.filter((_, i) => i !== biggest)
    if (rest.length > 0) holes.set(profiles.size, rest)
    profiles.set(profiles.size, outlines[biggest])
  }
  const shell: Shell = { bbox, type: SHELL, profiles, holes, points, profilesFaceIds: [] }
  u.computeShellFaceIds(shell, settings, category)
  return shell
}

interface Outline { points: number[]; start: number; end: number; closed: boolean }

function extend(o: Outline, p: number, q: number): boolean {
  if (o.closed) return false
  const matches = (o.start === p ? 1 : 0) + (o.start === q ? 1 : 0) + (o.end === p ? 1 : 0) + (o.end === q ? 1 : 0)
  if (matches === 0 || matches > 2) return false
  if (matches === 2) { o.closed = true; o.start = o.end = -1 }
  else if (o.start === p) { o.points.unshift(q); o.start = q }
  else if (o.end === p) { o.points.push(q); o.end = q }
  else if (o.start === q) { o.points.unshift(p); o.start = p }
  else { o.points.push(p); o.end = p }
  return true
}

/** The open edges of a face chained into outlines. Null where the original throws. */
function chainOutlines(face: FaceOf, n: number): number[][] | null {
  const list: Outline[] = []
  for (const edge of face.open) {
    const ends = face.edges.get(edge)!
    const q = ends % n
    const p = (ends - q) / n
    let first: Outline | null = null
    let second = -1
    for (let i = 0; i < list.length; i++) {
      const o = list[i]
      if (o.closed || (o.start !== p && o.start !== q && o.end !== p && o.end !== q)) continue
      if (first) { second = i; break }
      first = o
    }
    if (!first) { list.push({ points: [p, q], start: p, end: q, closed: false }); continue }
    if (!extend(first, p, q)) return null
    if (second < 0) continue
    const other = list[second]
    if (other.closed || first.closed) return null
    if (other.start === first.end && other.end === first.start) return null
    if (other.end === first.end && other.start === first.start) return null
    const chain = other.points
    if (other.end === first.start || other.end === first.end) {
      for (let i = chain.length - 1; i > 0; i--) if (!extend(first, chain[i], chain[i - 1])) return null
    } else {
      for (let i = 0; i < chain.length - 1; i++) if (!extend(first, chain[i], chain[i + 1])) return null
    }
    list.splice(second, 1)
  }
  return list.map((o) => o.points)
}

function outlineArea(outline: number[], points: number[][], plane: PlaneOf): number {
  const ax = Math.abs(plane.nx), ay = Math.abs(plane.ny), az = Math.abs(plane.nz)
  let d1 = 0, d2 = 1
  if (ax >= ay && ax >= az) { d1 = 1; d2 = 2 } else if (ay >= ax && ay >= az) { d1 = 0; d2 = 2 }
  let total = 0
  for (let i = 0, last = outline.length - 1; i <= last; i++) {
    const a = points[outline[i]]
    const b = points[outline[i === last ? 0 : i + 1]]
    total += a[d1] * b[d2] * 0.5
    total -= b[d1] * a[d2] * 0.5
  }
  return Math.abs(total)
}

/** Faces that share an edge share an id unless the angle between them is hard. False: leave it to the original. */
function smoothFaceIds(u: ShellUtils, shell: Shell, settings: ShellSettings, category?: number): boolean {
  const { profiles, points } = shell
  const own = category ? settings.categoryFaceThresholds?.get(category) : undefined
  const threshold = own ?? settings.faceThreshold
  const count = profiles.size
  const normals = new Float64Array(count * 3)
  // Edge → faces on it. The key is the original's, `low + 0.high`, on purpose:
  // it mixes up a few edges (…3.1 is both 3-1 and 3-10) and the ids show it.
  const byEdge = new Map<number, number[]>()
  const around: number[][][] = []
  const decimals = new Float64Array(points.length).fill(-1)
  let nx = 0, ny = 0, nz = 0
  for (let i = 0; i < count; i++) {
    const profile = profiles.get(i)
    if (!profile || profile.length === 0) return false
    const length = profile.length
    const mine: number[][] = []
    for (let j = 0; j < length; j++) {
      const a = profile[j]
      const b = profile[j === length - 1 ? 0 : j + 1]
      const low = Math.min(a, b), high = Math.max(a, b)
      if (decimals[high] < 0) decimals[high] = u.makeDecimal(high)
      const key = low + decimals[high]
      let faces = byEdge.get(key)
      if (!faces) byEdge.set(key, faces = [])
      faces.push(i)
      mine.push(faces)
    }
    around.push(mine)
    // First three corners in a row that are not in line; with none, the
    // normal of the previous face stays, as in the original.
    for (let k = 0; k + 2 < length; k++) {
      const a = points[profile[k]], b = points[profile[k + 1]], c = points[profile[k + 2]]
      const ax = c[0] - b[0], ay = c[1] - b[1], az = c[2] - b[2]
      const bx = a[0] - b[0], by = a[1] - b[1], bz = a[2] - b[2]
      nx = ay * bz - az * by; ny = az * bx - ax * bz; nz = ax * by - ay * bx
      const lengthSq = nx * nx + ny * ny + nz * nz
      if (lengthSq > 0) { const s = 1 / Math.sqrt(lengthSq); nx *= s; ny *= s; nz *= s } else nx = ny = nz = 0
      if (nx !== 0 || ny !== 0 || nz !== 0) break
    }
    normals[i * 3] = nx; normals[i * 3 + 1] = ny; normals[i * 3 + 2] = nz
  }

  const ids = new Int32Array(count).fill(-1)
  const members: number[][] = []
  for (let i = 0; i < count; i++) {
    if (ids[i] < 0) { ids[i] = members.length; members.push([i]) }
    const id = ids[i]
    const ax = normals[i * 3], ay = normals[i * 3 + 1], az = normals[i * 3 + 2]
    for (const faces of around[i]) for (const other of faces) {
      const was = ids[other]
      if (other === i || was === id) continue
      const hard = Math.abs(ax * normals[other * 3] + ay * normals[other * 3 + 1] + az * normals[other * 3 + 2]) < threshold
      if (was < 0) {
        ids[other] = hard ? members.length : id
        if (hard) members.push([other])
        else members[id].push(other)
      } else if (!hard) {
        for (const m of members[was]) { ids[m] = id; members[id].push(m) }
        members[was] = []
      }
    }
  }
  for (let i = 0; i < count; i++) shell.profilesFaceIds.push(ids[i])
  return true
}
