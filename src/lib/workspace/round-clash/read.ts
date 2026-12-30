// ─── One file, ready to be crossed with the others ───────────────────────────
// Triangles and identity of every element worth testing, read with web-ifc.
//
// Coordinates. A file with map coordinates has numbers of seven figures, and a
// Float32 keeps half a metre of them. So every element keeps its own origin in
// double precision and its triangles are relative to it; ./cross puts all the
// files around ONE shared origin before anything is rounded.
//
// Pure of the worker around it: the tests call it from Node.

import { IFCBUILDINGSTOREY, IFCELEMENT, IFCPRODUCT, IFCRELAGGREGATES, IFCRELCONTAINEDINSPATIALSTRUCTURE, IFCRELDEFINESBYTYPE, type IfcAPI } from 'web-ifc'
import { NEVER_TESTED } from '../../clash/model'
import { isAsking, readVoids } from '../round-holes/read-holes'
import type { Voids } from '../round-holes/types'
import { cutElements } from '../../ifc-cut-shapes'
import { MAX_FLOATS } from './basics'

export interface ReadElement {
  /** GlobalId; '' when the file gives none. */
  g: string
  n: string
  /** IFC class, upper case. */
  c: string
  /** What it is, when its class says too little and its file says more: a joint of a bridge is a "discrete accessory" there. */
  k?: 'EXPANSIONJOINT'
  /** Name of its type. */
  t: string
  /** Name of its storey. */
  s: string
  /** Height of that storey, metres; null when it is not known. */
  z: number | null
  /** What it belongs to where there are no storeys: the support, the span, the stretch of road; and the bridge or the road itself. */
  part?: string
  /** What that part is. */
  pk?: 'ABUTMENT' | 'PIER'
  of?: string
  /** Elements of one assembly (a stair and its flights) share it; -1 = none. */
  group: number
}
export interface ReadFile {
  elements: ReadElement[]
  /** Element i starts at float offsets[i]; its triangles are relative to origins[i]. Scene axes: x east, y up, z south. */
  positions: Float32Array
  offsets: Uint32Array
  origins: Float64Array
  /** Elements that should have a shape and do not, each once: a whole is said by its parts. */
  noShape: Array<{ g: string; c: string }>
  /** Bars and meshes inside the concrete that were left out because with them the file does not fit. Absent = everything was read. */
  steel?: string[]
  /** The holes of its walls and the ones it asks for, when they are wanted (round-holes). */
  voids?: Voids
}
export class TooBig extends Error { constructor() { super('too-big') } }

/**
 * Reinforcement. Every bar is a tube of thousands of triangles: in a real
 * structure of 26 MB they are 125 of its 127 million numbers, and the walls,
 * columns and slabs that hold them are 2. Without them it can be measured, and
 * whatever crosses a bar crosses its concrete too.
 */
const REBAR = /^IFC(REINFORCING(BAR|MESH|ELEMENT)|TENDON(ANCHOR|CONDUIT)?)$/
const SPATIAL = /^IFC(PROJECT|SITE|BUILDING|BUILDINGSTOREY|SPACE|ZONE|SPATIALZONE|FACILITY|FACILITYPART|ROAD|ROADPART|BRIDGE|BRIDGEPART|RAILWAY|RAILWAYPART|MARINEFACILITY|MARINEPART)$/
/** Holes, cuts and the like: they are in the shape of the element that has them, or they are not built. */
const NOT_BUILT = /^IFC(.*FEATURE|OPENING.*|PROJECTIONELEMENT|EARTHWORKSCUT|DISTRIBUTIONPORT|.*TYPE)$/

type Line = Record<string, { value?: unknown } | Array<{ value?: unknown }> | null | undefined>
const text = (v: unknown): string => String((v as { value?: unknown } | null | undefined)?.value ?? '')
const ref = (v: unknown): number => Number((v as { value?: unknown } | null | undefined)?.value ?? 0)
const refs = (v: unknown): number[] => (Array.isArray(v) ? v.map(ref).filter(Boolean) : [])

/** Revit names an element "Family:Type:id". Better than its type object, often missing or just "Standard". */
/** What a long work is divided in (IFC 4.3), and the work. */
const PIECE = /^IFC(BRIDGE|ROAD|RAILWAY|MARINE|FACILITY)PART/, WORK = /^IFC(BRIDGE|ROAD|RAILWAY|MARINEFACILITY|FACILITY)$/
const familyOf = (name: string): string => /^(.+:.+):\d{3,}$/.exec(name)?.[1] ?? ''

/** What the relations of the file say: storey, assembly and type of each element. */
function relations(api: IfcAPI, m: number, unit: number): { classOf: (id: number) => string; line: (id: number) => Line; parent: Map<number, number>; within: Map<number, number>; type: Map<number, string>; height: Map<number, number> } {
  const line = (id: number): Line => { try { return (api.GetLine(m, id) ?? {}) as Line } catch { return {} } }
  const classes = new Map<number, string>()
  const classOf = (id: number): string => {
    let c = classes.get(id)
    if (c === undefined) { try { c = String(api.GetNameFromTypeCode(api.GetLineType(m, id)) ?? '').toUpperCase() } catch { c = '' } classes.set(id, c) }
    return c
  }
  const each = (type: number, f: (l: Line) => void): void => {
    try { const ids = api.GetLineIDsWithType(m, type); for (let i = 0; i < ids.size(); i++) f(line(ids.get(i))) } catch { /* the file has none */ }
  }
  const parent = new Map<number, number>(), within = new Map<number, number>(), type = new Map<number, string>(), height = new Map<number, number>()
  each(IFCRELAGGREGATES, (l) => { const p = ref(l.RelatingObject); for (const c of refs(l.RelatedObjects)) parent.set(c, p) })
  each(IFCRELCONTAINEDINSPATIALSTRUCTURE, (l) => { const p = ref(l.RelatingStructure); for (const c of refs(l.RelatedElements)) within.set(c, p) })
  each(IFCRELDEFINESBYTYPE, (l) => { const n = text(line(ref(l.RelatingType)).Name); if (n) for (const c of refs(l.RelatedObjects)) type.set(c, n) })
  try {
    const ids = api.GetLineIDsWithType(m, IFCBUILDINGSTOREY)
    for (let i = 0; i < ids.size(); i++) {
      // From its placement and not from Elevation: with the height of the site in it, as the triangles have.
      try { const w = api.GetWorldTransformMatrix(m, ref(line(ids.get(i)).ObjectPlacement)); if (Number.isFinite(w[14])) height.set(ids.get(i), w[14] * unit) } catch { /* a storey without a place */ }
    }
  } catch { /* no storeys */ }
  return { classOf, line, parent, within, type, height }
}

/** `unit`: metres in one length unit of the file (`metresPerUnit`), for the heights of the storeys. */
export function readFile(api: IfcAPI, m: number, unit: number, o: { maxFloats?: number; /** With its holes: what asks for one is then a question and not a thing. */ voids?: boolean; onProgress?: (f: number) => void } = {}): ReadFile {
  const max = o.maxFloats ?? MAX_FLOATS, r = relations(api, m, unit)
  const above = (id: number): number | undefined => r.within.get(id) ?? r.parent.get(id)
  const storeyOf = (id: number): number | null => {
    for (let at: number | undefined = id, k = 0; at !== undefined && k < 12; at = above(at), k++) if (r.classOf(at) === 'IFCBUILDINGSTOREY') return at
    return null
  }
  /** Without a storey: the names, from the nearest, of what divides a bridge, a road or a railway. */
  const partsOf = (id: number): { part?: string; pk?: ReadElement['pk']; of?: string } => {
    let part = '', of = '', pk: ReadElement['pk']
    for (let at = above(id), k = 0; at !== undefined && k < 12 && !of; at = above(at), k++) { const c = r.classOf(at); if (PIECE.test(c)) { if (!part) { const l = r.line(at), is = text(l.PredefinedType); part = text(l.Name); if (part && (is === 'ABUTMENT' || is === 'PIER')) pk = is } } else if (WORK.test(c)) of = text(r.line(at).Name) }
    return { ...(part ? { part } : {}), ...(pk ? { pk } : {}), ...(of ? { of } : {}) }
  }
  /** The whole it is a part of, as far up as it is still something built. */
  const wholeOf = (id: number): number => {
    let at = id
    for (let k = 0; k < 8; k++) { const p = r.parent.get(at); if (p === undefined || SPATIAL.test(r.classOf(p))) break; at = p }
    return at
  }
  const storeyNames = new Map<number, string>()

  /** Pieces of an element, by element: the layers of a wall are the wall. */
  const pieces = new Map<number, { origin: [number, number, number]; tris: Float32Array[] }>()
  const cache = new Map<number, { v: Float32Array; i: Uint32Array }>()
  let floats = 0, light = false
  const steel = new Set<number>(), asks = new Set<number>()
  /** The bars go: the ones already read, and the ones to come. */
  const lighten = (): void => {
    light = true; cache.clear()
    for (const [id, e] of pieces) if (REBAR.test(r.classOf(id))) { for (const t of e.tris) floats -= t.length; pieces.delete(id); steel.add(id) }
  }
  // One by one with GetFlatMesh and not with StreamAllMeshes: web-ifc 0.0.77 streams
  // some real files (Revit MEP, the plumbing, fire and electrical models of a hospital)
  // with every element after the first out of place, up to 100 m, and no error.
  // One by one they are right whatever the order, and it takes the same time.
  const products = api.GetLineIDsWithType(m, IFCPRODUCT, true), cut = cutElements(api, m)
  for (let p = 0, total = products.size(); p < total; p++) {
    if (p % 200 === 0) o.onProgress?.(p / total)
    const own = products.get(p), c = r.classOf(own)
    if (!c || NEVER_TESTED.test(c) || SPATIAL.test(c)) continue
    if (light && REBAR.test(c)) { steel.add(own); continue }
    if (o.voids && c === 'IFCBUILDINGELEMENTPROXY' && isAsking(r.line(own))) { asks.add(own); continue }
    let mesh: ReturnType<IfcAPI['GetFlatMesh']>
    try { mesh = api.GetFlatMesh(m, own) } catch { continue }
    const id = c === 'IFCBUILDINGELEMENTPART' ? r.parent.get(own) ?? own : own
    for (let k = 0; k < mesh.geometries.size(); k++) {
      const pg = mesh.geometries.get(k)
      let q = cut.has(own) ? undefined : cache.get(pg.geometryExpressID)
      if (!q) {
        try {
          const gg = api.GetGeometry(m, pg.geometryExpressID)
          q = { v: Float32Array.from(api.GetVertexArray(gg.GetVertexData(), gg.GetVertexDataSize())), i: Uint32Array.from(api.GetIndexArray(gg.GetIndexData(), gg.GetIndexDataSize())) }
          gg.delete()
        } catch { continue }
        if (!cut.has(own)) cache.set(pg.geometryExpressID, q)
      }
      const n = q.i.length * 3
      if (!n) continue
      if (floats + n > max && !light) lighten()
      if (light && REBAR.test(c)) { steel.add(own); break }
      if (floats + n > max) throw new TooBig()
      floats += n
      const M = pg.flatTransformation, out = new Float32Array(n)
      let e = pieces.get(id)
      for (let t = 0, w = 0; t < q.i.length; t++) {
        const v = q.i[t] * 6, x = q.v[v], y = q.v[v + 1], z = q.v[v + 2]
        const X = M[0] * x + M[4] * y + M[8] * z + M[12], Y = M[1] * x + M[5] * y + M[9] * z + M[13], Z = M[2] * x + M[6] * y + M[10] * z + M[14]
        if (!e) { e = { origin: [X, Y, Z], tris: [] }; pieces.set(id, e) }
        out[w++] = X - e.origin[0]; out[w++] = Y - e.origin[1]; out[w++] = Z - e.origin[2]
      }
      e!.tris.push(out)
    }
  }
  cache.clear()

  const ids = [...pieces.keys()].sort((a, b) => a - b)
  const positions = new Float32Array(floats), offsets = new Uint32Array(ids.length + 1), origins = new Float64Array(ids.length * 3)
  const groups = new Map<number, number>(), members = new Map<number, number>()
  for (const id of ids) { const w = wholeOf(id); members.set(w, (members.get(w) ?? 0) + 1) }
  let at = 0
  const elements = ids.map((id, i): ReadElement => {
    const p = pieces.get(id)!
    offsets[i] = at; origins.set(p.origin, i * 3)
    for (const t of p.tris) { positions.set(t, at); at += t.length }
    pieces.delete(id)
    const l = r.line(id), st = storeyOf(id), whole = wholeOf(id)
    if (st !== null && !storeyNames.has(st)) storeyNames.set(st, text(r.line(st).Name))
    let group = -1
    if (members.get(whole)! > 1) { group = groups.get(whole) ?? groups.size; groups.set(whole, group) }
    return { g: text(l.GlobalId), n: text(l.Name), c: r.classOf(id), ...(r.classOf(id) === 'IFCDISCRETEACCESSORY' && text(l.PredefinedType) === 'EXPANSION_JOINT_DEVICE' ? { k: 'EXPANSIONJOINT' as const } : {}), t: familyOf(text(l.Name)) || (r.type.get(id) ?? ''), s: st === null ? '' : storeyNames.get(st) ?? '', z: st === null ? null : r.height.get(st) ?? null, group, ...(st === null ? partsOf(id) : {}) }
  })
  offsets[ids.length] = at

  // Everything built, wherever it hangs from: a storey, a curtain wall, a stair, an assembly.
  // A whole is measured in its parts, and a part in the shape of its whole when that has one:
  // what is left without either could not be compared.
  const drawn = new Set([...ids, ...steel, ...asks]), built: number[] = [], hasPart = new Set<number>(), all = api.GetLineIDsWithType(m, IFCELEMENT, true)
  for (let i = 0; i < all.size(); i++) {
    const id = all.get(i), c = r.classOf(id)
    if (c && !NEVER_TESTED.test(c) && !NOT_BUILT.test(c) && !(c === 'IFCBUILDINGELEMENTPART' && r.parent.has(id))) built.push(id)
  }
  const wholes = (id: number): number[] => { const out: number[] = []; for (let p = r.parent.get(id); p !== undefined && out.length < 12; p = r.parent.get(p)) out.push(p); return out }
  for (const id of built) for (const p of wholes(id)) hasPart.add(p)
  const noShape = built.filter((id) => !drawn.has(id) && !hasPart.has(id) && !wholes(id).some((p) => drawn.has(p))).map((id) => ({ g: text(r.line(id).GlobalId), c: r.classOf(id) }))
  return { elements, positions, offsets, origins, noShape, ...(steel.size ? { steel: [...steel].map((id) => text(r.line(id).GlobalId)) } : {}), ...(o.voids ? { voids: readVoids(api, m, new Map(ids.map((id, i) => [id, i])), [...asks], r.classOf) } : {}) }
}
