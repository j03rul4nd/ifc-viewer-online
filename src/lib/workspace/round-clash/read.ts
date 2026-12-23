// ─── One file, ready to be crossed with the others ───────────────────────────
// Triangles and identity of every element worth testing, read with web-ifc.
//
// Coordinates. A file with map coordinates has numbers of seven figures, and a
// Float32 keeps half a metre of them. So every element keeps its own origin in
// double precision and its triangles are relative to it; ./cross puts all the
// files around ONE shared origin before anything is rounded.
//
// Pure of the worker around it: the tests call it from Node.

import { IFCBUILDINGSTOREY, IFCPRODUCT, IFCRELAGGREGATES, IFCRELCONTAINEDINSPATIALSTRUCTURE, IFCRELDEFINESBYTYPE, type IfcAPI } from 'web-ifc'
import { NEVER_TESTED } from '../../clash/model'

/** Triangle floats of all the files together (~240 MB). More than this and the tab dies: better to say so. */
export const MAX_FLOATS = 60_000_000

export interface ReadElement {
  /** GlobalId; '' when the file gives none. */
  g: string
  n: string
  /** IFC class, upper case. */
  c: string
  /** Name of its type. */
  t: string
  /** Name of its storey. */
  s: string
  /** Height of that storey, metres; null when it is not known. */
  z: number | null
  /** Elements of one assembly (a stair and its flights) share it; -1 = none. */
  group: number
}
export interface ReadFile {
  elements: ReadElement[]
  /** Element i starts at float offsets[i]; its triangles are relative to origins[i]. Scene axes: x east, y up, z south. */
  positions: Float32Array
  offsets: Uint32Array
  origins: Float64Array
  /** Elements that should have a shape and do not. */
  noShape: number
}
export class TooBig extends Error { constructor() { super('too-big') } }

const SPATIAL = /^IFC(PROJECT|SITE|BUILDING|BUILDINGSTOREY|SPACE|ZONE|SPATIALZONE|FACILITY|FACILITYPART|ROAD|ROADPART|BRIDGE|BRIDGEPART|RAILWAY|RAILWAYPART|MARINEFACILITY|MARINEPART)$/
/** Nothing of these is expected to have a shape of its own: it is in their parts, or they are not built. */
const NO_SHAPE_OK = /^IFC(ELEMENTASSEMBLY|CURTAINWALL|STAIR|RAMP|ROOF|DISTRIBUTIONPORT|GRID|ANNOTATION|.*TYPE)$/

type Line = Record<string, { value?: unknown } | Array<{ value?: unknown }> | null | undefined>
const text = (v: unknown): string => String((v as { value?: unknown } | null | undefined)?.value ?? '')
const ref = (v: unknown): number => Number((v as { value?: unknown } | null | undefined)?.value ?? 0)
const refs = (v: unknown): number[] => (Array.isArray(v) ? v.map(ref).filter(Boolean) : [])

/** Revit names an element "Family:Type:id". Better than its type object, often missing or just "Standard". */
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

/** `unit`: metres in one length unit of the file (`lengthUnitScale`), for the heights of the storeys. */
export function readFile(api: IfcAPI, m: number, unit: number, o: { maxFloats?: number; onProgress?: (f: number) => void } = {}): ReadFile {
  const max = o.maxFloats ?? MAX_FLOATS, r = relations(api, m, unit)
  const above = (id: number): number | undefined => r.within.get(id) ?? r.parent.get(id)
  const storeyOf = (id: number): number | null => {
    for (let at: number | undefined = id, k = 0; at !== undefined && k < 12; at = above(at), k++) if (r.classOf(at) === 'IFCBUILDINGSTOREY') return at
    return null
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
  let floats = 0, tooBig = false
  // One by one with GetFlatMesh and not with StreamAllMeshes: web-ifc 0.0.77 streams
  // some real files (Revit MEP, the plumbing, fire and electrical models of a hospital)
  // with every element after the first out of place, up to 100 m, and no error.
  // One by one they are right whatever the order, and it takes the same time.
  const products = api.GetLineIDsWithType(m, IFCPRODUCT, true)
  for (let q0 = 0, total = products.size(); q0 < total && !tooBig; q0++) {
    if (q0 % 200 === 0) o.onProgress?.(q0 / total)
    const own = products.get(q0), c = r.classOf(own)
    if (!c || NEVER_TESTED.test(c) || SPATIAL.test(c)) continue
    let mesh: ReturnType<IfcAPI['GetFlatMesh']>
    try { mesh = api.GetFlatMesh(m, own) } catch { continue }
    const id = c === 'IFCBUILDINGELEMENTPART' ? r.parent.get(own) ?? own : own
    for (let k = 0; k < mesh.geometries.size(); k++) {
      const pg = mesh.geometries.get(k)
      let q = cache.get(pg.geometryExpressID)
      if (!q) {
        try {
          const gg = api.GetGeometry(m, pg.geometryExpressID)
          q = { v: Float32Array.from(api.GetVertexArray(gg.GetVertexData(), gg.GetVertexDataSize())), i: Uint32Array.from(api.GetIndexArray(gg.GetIndexData(), gg.GetIndexDataSize())) }
          gg.delete()
        } catch { continue }
        cache.set(pg.geometryExpressID, q)
      }
      const n = q.i.length * 3
      if (!n) continue
      floats += n
      if (floats > max) { tooBig = true; return }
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
  if (tooBig) throw new TooBig()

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
    return { g: text(l.GlobalId), n: text(l.Name), c: r.classOf(id), t: familyOf(text(l.Name)) || (r.type.get(id) ?? ''), s: st === null ? '' : storeyNames.get(st) ?? '', z: st === null ? null : r.height.get(st) ?? null, group }
  })
  offsets[ids.length] = at

  // Placed in the building, not drawn, and not a thing whose shape is in its parts.
  const drawn = new Set(ids)
  let noShape = 0
  for (const id of r.within.keys()) { const c = r.classOf(id); if (!drawn.has(id) && !NEVER_TESTED.test(c) && !NO_SHAPE_OK.test(c)) noShape++ }
  return { elements, positions, offsets, origins, noShape }
}
