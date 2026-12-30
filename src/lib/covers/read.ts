// ─── One IFC, ready to be photographed ────────────────────────────────────────
// Triangles with their colours, by element. Different from the reader of the
// clashes (round-clash/read): this one keeps the colours, the furniture and the
// ground, shares corners, and leaves out what is too small to be seen.
//
// Pure of the worker around it: the tests call it from Node.

import { IFCPRODUCT, IFCRELAGGREGATES, IFCRELCONTAINEDINSPATIALSTRUCTURE, type IfcAPI } from 'web-ifc'
import type { Box, V3 } from './camera'
import { grow, isBox } from './camera'
import { cutElements } from '../ifc-cut-shapes'

/** Kinds of element that the picture treats in another way. */
export const GROUND = 1, SERVICE = 2, /** Windows, doors, stairs, railings: what tells a front from a back. */ RICH = 4, CORE = 8, /** A room: air, that is only drawn when somebody asks for it. Of 16, 32 and 256 the set is the owner; of 64, the pins. */ SPACE = 128
/** Not of the file: the set puts it on what somebody asked for. */
export const ASKED = 256

export interface Model {
  /** GlobalId of each element, one per line; '' when it has none. */
  guids: string
  /** Class of each element, one per line. */
  classes: string
  /** Storey of each element, or −1. */
  storey: Int32Array
  /** Of each element, what it is a part of, from the nearest outwards and with `>` in between: a pane of its curtain wall. */
  wholes: string
  /** GlobalIds that are in the file and have no shape of their own, one per line. */
  bare: string
  /** The same of the ones that were left out for their size. */
  light: string
  storeys: Array<{ name: string; z: number; guid?: string }>
  flags: Uint8Array
  /** By element: min x, y, z, max x, y, z, relative to `origin`. */
  boxes: Float32Array
  /** By element, m². */
  areas: Float32Array
  /** A part is an element in one of its colours. */
  partElement: Uint32Array
  /** r, g, b, a of each part, 0–255, as they are in the file. */
  partColor: Uint8Array
  /** Metres, relative to `origin`: a file with map coordinates does not fit in 32 bits. */
  positions: Float32Array
  /** x, y, z, 0 as signed bytes. */
  normals: Int8Array
  /** Where each corner goes when it is made wider, x, y, z, 0: only in a model of pipes and cables, that are thinner than a dot. */
  swell?: Int8Array
  /** By vertex. */
  part: Uint32Array
  index: Uint32Array
  origin: V3
  /** Elements that were left out for being too small for a picture, or for there being no room. */
  small: number
}
export const buffersOf = (m: Model): ArrayBuffer[] => [m.storey, m.flags, m.boxes, m.areas, m.partElement, m.partColor, m.positions, m.normals, m.part, m.index, ...(m.swell ? [m.swell] : [])].map((x) => x.buffer as ArrayBuffer)
export const bytesOf = (m: Model): number => buffersOf(m).reduce((n, b) => n + b.byteLength, 0)

/** Vertices of one file at the most: 20 bytes each one, and as much again for the triangles. */
export const MAX_VERTICES = 6_000_000

const NOT_SEEN = /^IFC(OPENING.*|ANNOTATION|GRID|PROJECT|VIRTUALELEMENT|ZONE|SPATIALZONE|EXTERNALSPATIALELEMENT|.*PORT|.*FEATURE|EARTHWORKSCUT|ALIGNMENT.*|LINEARPOSITIONINGELEMENT|REFERENT|STRUCTURAL.*|.*TYPE)$/
/** There are as many as pipes, and nobody asks for one. */
const PORT = /PORT$/, SPATIAL = /^IFC(PROJECT|SITE|BUILDING|BUILDINGSTOREY|SPACE|SPATIALZONE|ZONE|FACILITY.*|BRIDGE.*|ROAD.*|RAILWAY.*|MARINEFACILITY.*)$/
const REBAR = /^IFC(REINFORCING(BAR|MESH|ELEMENT)|TENDON(ANCHOR|CONDUIT)?)$/
const IS_GROUND = /^IFC(SITE|GEOGRAPHICELEMENT|EARTHWORKS(FILL|ELEMENT)|GEOTECHNICAL.*|SOLIDSTRATUM|GEOMODEL|GEOSLICE)$/
const IS_SERVICE = /^IFC(FLOW.*|DISTRIBUTION.*|ENERGYCONVERSIONDEVICE|PIPE.*|DUCT.*|CABLE.*|VALVE|PUMP|FAN|AIRTERMINAL.*|SANITARYTERMINAL|LIGHTFIXTURE|OUTLET|SWITCHINGDEVICE|JUNCTIONBOX|FIRESUPPRESSIONTERMINAL|.*SENSOR|ACTUATOR|ALARM|CONTROLLER|BOILER|CHILLER|COIL|COMPRESSOR|TANK|SPACEHEATER|UNITARYEQUIPMENT|WASTETERMINAL|ELECTRIC.*|DAMPER|FILTER|HUMIDIFIER|HEATEXCHANGER)$/
const IS_RICH = /^IFC(WINDOW.*|DOOR.*|STAIR.*|RAILING|CURTAINWALL|PLATE|MEMBER|RAMP.*|SHADINGDEVICE|FURNITURE|FURNISHINGELEMENT)$/
const IS_CORE = /^IFC(WALL.*|WINDOW.*|DOOR.*|ROOF|COLUMN.*|BEAM.*|CURTAINWALL|STAIR.*|MEMBER.*|PLATE.*)$/

type Line = Record<string, unknown>
const ref = (v: unknown): number => Number((v as { value?: unknown } | null | undefined)?.value ?? 0)
const refs = (v: unknown): number[] => (Array.isArray(v) ? v.map(ref).filter(Boolean) : [])
const text = (v: unknown): string => String((v as { value?: unknown } | null | undefined)?.value ?? '')

export interface ReadOptions {
  /** Metres in one unit of the file: only for the heights of the storeys. */
  unit?: number
  /** Only these elements, by GlobalId: what a version lost. */
  only?: ReadonlySet<string>
  /** Around this point instead of its own: the other models of the same picture. */
  origin?: V3
  maxVertices?: number
  onProgress?: (f: number) => void
}

interface Shape { v: Float32Array; i: Uint32Array; /** Turned inside out in the file. */ flip: boolean; min: V3; max: V3; swell?: Float32Array }
interface Piece { shape: Shape; m: number[]; color: number }
interface Held { id: number; pieces: Piece[]; box: Box; area: number; vertices: number; flag: number; cls: string; size: number }

/** Signed volume: under zero, its triangles look inwards. An open surface has none that says anything. */
function shapeOf(v: Float32Array, i: Uint32Array): Shape {
  let vol = 0, area = 0
  const min: V3 = [Infinity, Infinity, Infinity], max: V3 = [-Infinity, -Infinity, -Infinity], o = i.length ? [v[i[0] * 6], v[i[0] * 6 + 1], v[i[0] * 6 + 2]] : [0, 0, 0]
  for (let k = 0; k < v.length; k += 6) for (let a = 0; a < 3; a++) { if (v[k + a] < min[a]) min[a] = v[k + a]; if (v[k + a] > max[a]) max[a] = v[k + a] }
  for (let t = 0; t + 2 < i.length; t += 3) {
    const a = i[t] * 6, b = i[t + 1] * 6, c = i[t + 2] * 6
    const ax = v[a] - o[0], ay = v[a + 1] - o[1], az = v[a + 2] - o[2], bx = v[b] - o[0], by = v[b + 1] - o[1], bz = v[b + 2] - o[2], cx = v[c] - o[0], cy = v[c + 1] - o[1], cz = v[c + 2] - o[2]
    vol += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6
    const ux = bx - ax, uy = by - ay, uz = bz - az, wx = cx - ax, wy = cy - ay, wz = cz - az
    area += Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2
  }
  return { v, i, flip: vol < -1e-9 * area ** 1.5, min, max }
}

/** Each corner has one normal for each face it is in. Made wider with those, the faces would come apart: here all of one corner go together. A pipe without thickness has its two sides in the same place: the first one counts. */
function swellOf(q: Shape): Float32Array {
  if (q.swell) return q.swell
  const n = q.v.length / 6, out = new Float32Array(n * 3), sum = new Map<string, V3>(), size = Math.max(1e-9, ...q.max.map((x, k) => x - q.min[k])), key = (i: number): string => `${Math.round((q.v[i * 6] / size) * 1e4)},${Math.round((q.v[i * 6 + 1] / size) * 1e4)},${Math.round((q.v[i * 6 + 2] / size) * 1e4)}`
  for (let i = 0; i < n; i++) { const k = key(i), s = sum.get(k) ?? [0, 0, 0], f = s[0] * q.v[i * 6 + 3] + s[1] * q.v[i * 6 + 4] + s[2] * q.v[i * 6 + 5] < -0.2 ? 0 : 1; for (let a = 0; a < 3; a++) s[a] += f * q.v[i * 6 + 3 + a]; sum.set(k, s) }
  for (let i = 0; i < n; i++) { const s = sum.get(key(i))!, l = Math.hypot(...s) || 1; out.set([s[0] / l, s[1] / l, s[2] / l], i * 3) }
  return (q.swell = out)
}

/** How much of it is pipes and cables: 1 by number and 1 by corners. */
function thinShare(held: readonly Held[]): number {
  const l = held.filter((h) => !(h.flag & SPACE)), all = l.reduce((n, h) => n + h.vertices, 0)
  return l.reduce((n, h) => n + (h.flag & SERVICE ? 1 / l.length + h.vertices / Math.max(1, all) : 0), 0)
}

export function readModel(api: IfcAPI, m: number, o: ReadOptions = {}): Model {
  const room = o.maxVertices ?? MAX_VERTICES
  const classes = new Map<number, string>(), lineOf = (id: number): Line => { try { return (api.GetLine(m, id) ?? {}) as Line } catch { return {} } }
  const classOf = (id: number): string => { let c = classes.get(id); if (c === undefined) { try { c = String(api.GetNameFromTypeCode(api.GetLineType(m, id)) ?? '').toUpperCase() } catch { c = '' } classes.set(id, c) } return c }
  const each = (type: number, f: (l: Line) => void): void => { try { const ids = api.GetLineIDsWithType(m, type); for (let i = 0; i < ids.size(); i++) f(lineOf(ids.get(i))) } catch { /* the file has none */ } }
  const above = new Map<number, number>()
  each(IFCRELAGGREGATES, (l) => { const p = ref(l.RelatingObject); for (const c of refs(l.RelatedObjects)) above.set(c, p) })
  each(IFCRELCONTAINEDINSPATIALSTRUCTURE, (l) => { const p = ref(l.RelatingStructure); for (const c of refs(l.RelatedElements)) above.set(c, p) })

  const held: Held[] = [], cache = new Map<number, Shape | null>(), guid = new Map<number, string>()
  const guidOf = (id: number): string => { let g = guid.get(id); if (g === undefined) { g = text(lineOf(id).GlobalId); guid.set(id, g) } return g }
  let vertices = 0, limit = 0, small = 0, origin = o.origin ?? null
  const bare: number[] = [], light: number[] = []
  /** The smallest ones go until there is room: at the size of a cover they are less than a dot. */
  const lighten = (): void => {
    held.sort((a, b) => b.size - a.size)
    while (held.length && vertices > room * 0.8) { const h = held.pop()!; vertices -= h.vertices; limit = Math.max(limit, h.size); small++; light.push(h.id) }
  }
  // One by one: StreamAllMeshes of web-ifc 0.0.77 puts elements of some real files out of place (round-clash/read).
  const products = api.GetLineIDsWithType(m, IFCPRODUCT, true), cut = cutElements(api, m)
  /** Asked for by its name, or by the one of the whole that it is a part of. */
  const wanted = (id: number): boolean => { for (let at: number | undefined = id, k = 0; at !== undefined && k < 5; at = above.get(at), k++) if (o.only!.has(guidOf(at))) return true; return false }
  for (let p = 0, total = products.size(); p < total; p++) {
    if (p % 200 === 0) o.onProgress?.(p / total)
    const own = products.get(p), cls = classOf(own)
    if (!cls || PORT.test(cls)) continue
    if (NOT_SEEN.test(cls) || REBAR.test(cls)) { bare.push(own); continue }
    const id = cls === 'IFCBUILDINGELEMENTPART' ? above.get(own) ?? own : own
    if (o.only && !wanted(id)) continue
    let mesh: ReturnType<IfcAPI['GetFlatMesh']>
    try { mesh = api.GetFlatMesh(m, own) } catch { continue }
    const e: Held = { id, pieces: [], box: { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }, area: 0, vertices: 0, flag: 0, cls, size: 0 }
    for (let k = 0; k < mesh.geometries.size(); k++) {
      const pg = mesh.geometries.get(k), M = pg.flatTransformation
      let q = cut.has(own) ? undefined : cache.get(pg.geometryExpressID)
      if (q === undefined) {
        try {
          const g = api.GetGeometry(m, pg.geometryExpressID)
          q = shapeOf(Float32Array.from(api.GetVertexArray(g.GetVertexData(), g.GetVertexDataSize())), Uint32Array.from(api.GetIndexArray(g.GetIndexData(), g.GetIndexDataSize())))
          g.delete()
          if (!q.i.length || !isBox({ min: q.min, max: q.max })) q = null
        } catch { q = null }
        if (!cut.has(own)) cache.set(pg.geometryExpressID, q)
      }
      if (!q || !M.every(Number.isFinite)) continue
      origin ??= [Math.round(M[12] + q.min[0]), Math.round(M[13] + q.min[1]), Math.round(M[14] + q.min[2])]
      const b: Box = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }
      for (let c = 0; c < 8; c++) {
        const x = c & 1 ? q.max[0] : q.min[0], y = c & 2 ? q.max[1] : q.min[1], z = c & 4 ? q.max[2] : q.min[2]
        const at: V3 = [M[0] * x + M[4] * y + M[8] * z + M[12] - origin[0], M[1] * x + M[5] * y + M[9] * z + M[13] - origin[1], M[2] * x + M[6] * y + M[10] * z + M[14] - origin[2]]
        grow(b, { min: at, max: at })
      }
      const c = pg.color, byte = (x: number): number => Math.max(0, Math.min(255, Math.round(x * 255)))
      grow(e.box, b)
      e.vertices += q.v.length / 6
      e.pieces.push({ shape: q, m: Array.from(M), color: (byte(c.x) | (byte(c.y) << 8) | (byte(c.z) << 16) | (byte(c.w) << 24)) >>> 0 })
    }
    if (!e.pieces.length) { bare.push(own); continue }
    const s = e.box.max.map((x, k) => x - e.box.min[k])
    e.size = Math.hypot(...s)
    if (e.size < limit) { small++; light.push(id); continue }
    e.flag = (IS_GROUND.test(cls) ? GROUND : 0) | (IS_SERVICE.test(cls) ? SERVICE : 0) | (IS_RICH.test(cls) ? RICH : 0) | (IS_CORE.test(cls) ? CORE : 0) | (cls === 'IFCSPACE' ? SPACE : 0)
    held.push(e); vertices += e.vertices
    if (vertices > room) lighten()
  }
  cache.clear()

  // The layers of a wall are the wall.
  const elements = new Map<number, Held[]>()
  for (const h of held) { const l = elements.get(h.id); if (l) l.push(h); else elements.set(h.id, [h]) }
  const n = elements.size, storeyAt = new Map<number, number>(), storeys: Model['storeys'] = []
  const storeyOf = (id: number): number => {
    for (let at: number | undefined = id, k = 0; at !== undefined && k < 12; at = above.get(at), k++) if (classOf(at) === 'IFCBUILDINGSTOREY') {
      let i = storeyAt.get(at)
      if (i === undefined) { const l = lineOf(at); i = storeys.length; storeyAt.set(at, i); storeys.push({ guid: text(l.GlobalId), name: text(l.Name), z: Number((l.Elevation as { value?: unknown } | null)?.value ?? NaN) * (o.unit ?? 1) }) }
      return i
    }
    return -1
  }
  const positions = new Float32Array(vertices * 3), normals = new Int8Array(vertices * 4), part = new Uint32Array(vertices)
  const index = new Uint32Array(held.reduce((s, h) => s + h.pieces.reduce((t, x) => t + x.shape.i.length, 0), 0))
  const boxes = new Float32Array(n * 6), areas = new Float32Array(n), flags = new Uint8Array(n), storey = new Int32Array(n), guids: string[] = [], names: string[] = [], wholes: string[] = [], partElement: number[] = [], partColor: number[] = []
  const from: V3 = origin ?? [0, 0, 0], thin = thinShare(held) > 0.7 ? new Int8Array(vertices * 4) : undefined
  let v = 0, w = 0, e = 0
  for (const [id, l] of elements) {
    const box: Box = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }, mine = new Map<number, number>()
    let area = 0
    for (const h of l) {
      flags[e] |= h.flag
      for (const { shape: q, m: M, color } of h.pieces) {
        let at = mine.get(color)
        if (at === undefined) { at = partElement.length; mine.set(color, at); partElement.push(e); partColor.push(color & 255, (color >> 8) & 255, (color >> 16) & 255, color >>> 24) }
        // A mirrored piece looks inwards again.
        const det = M[0] * (M[5] * M[10] - M[6] * M[9]) - M[4] * (M[1] * M[10] - M[2] * M[9]) + M[8] * (M[1] * M[6] - M[2] * M[5]), flip = q.flip !== det < 0, first = v, sign = q.flip ? -1 : 1
        const wide = thin && swellOf(q)
        for (let k = 0; k < q.v.length; k += 6, v++) {
          const x = q.v[k], y = q.v[k + 1], z = q.v[k + 2], a = q.v[k + 3], b = q.v[k + 4], c = q.v[k + 5]
          const X = M[0] * x + M[4] * y + M[8] * z + M[12] - from[0], Y = M[1] * x + M[5] * y + M[9] * z + M[13] - from[1], Z = M[2] * x + M[6] * y + M[10] * z + M[14] - from[2]
          positions[v * 3] = X; positions[v * 3 + 1] = Y; positions[v * 3 + 2] = Z
          const nx = M[0] * a + M[4] * b + M[8] * c, ny = M[1] * a + M[5] * b + M[9] * c, nz = M[2] * a + M[6] * b + M[10] * c, len = (Math.hypot(nx, ny, nz) || 1) * sign
          normals[v * 4] = Math.round((nx / len) * 127); normals[v * 4 + 1] = Math.round((ny / len) * 127); normals[v * 4 + 2] = Math.round((nz / len) * 127)
          if (thin && wide) {
            const p = wide[k / 2], r = wide[k / 2 + 1], t = wide[k / 2 + 2], d: V3 = [M[0] * p + M[4] * r + M[8] * t, M[1] * p + M[5] * r + M[9] * t, M[2] * p + M[6] * r + M[10] * t], long = (Math.hypot(...d) || 1) * sign
            for (let a = 0; a < 3; a++) thin[v * 4 + a] = Math.round((d[a] / long) * 127)
          }
          part[v] = at
          if (X < box.min[0]) box.min[0] = X; if (X > box.max[0]) box.max[0] = X; if (Y < box.min[1]) box.min[1] = Y; if (Y > box.max[1]) box.max[1] = Y; if (Z < box.min[2]) box.min[2] = Z; if (Z > box.max[2]) box.max[2] = Z
        }
        for (let t = 0; t + 2 < q.i.length; t += 3) {
          const a = first + q.i[t], b = first + q.i[t + (flip ? 2 : 1)], c = first + q.i[t + (flip ? 1 : 2)]
          index[w++] = a; index[w++] = b; index[w++] = c
          const ux = positions[b * 3] - positions[a * 3], uy = positions[b * 3 + 1] - positions[a * 3 + 1], uz = positions[b * 3 + 2] - positions[a * 3 + 2], wx = positions[c * 3] - positions[a * 3], wy = positions[c * 3 + 1] - positions[a * 3 + 1], wz = positions[c * 3 + 2] - positions[a * 3 + 2]
          area += Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2
        }
      }
      h.pieces = []
    }
    boxes.set([...box.min, ...box.max], e * 6); areas[e] = area; storey[e] = storeyOf(id)
    guids.push(guidOf(id)); names.push(classOf(id)); e++
    { const l: string[] = []; for (let at = above.get(id), k = 0; at !== undefined && k < 4 && !SPATIAL.test(classOf(at)); at = above.get(at), k++) l.push(guidOf(at)); wholes.push(l.join('>')) }
  }
  // A stair that is only its flights has a shape: the one of its flights.
  const named = (l: number[]): string => (o.only ? '' : [...new Set(l)].map(guidOf).filter(Boolean).join('\n'))
  return { guids: guids.join('\n'), classes: names.join('\n'), wholes: wholes.join('\n'), bare: named(bare), light: named(light), storey, storeys, flags, boxes, areas, partElement: Uint32Array.from(partElement), partColor: Uint8Array.from(partColor), positions, normals, part, ...(thin ? { swell: thin } : {}), index: w === index.length ? index : index.slice(0, w), origin: from, small }
}
