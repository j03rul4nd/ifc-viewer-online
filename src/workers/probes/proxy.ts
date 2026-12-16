// ─── Proxy probe (F4b, D-444) ─────────────────────────────────────────────────
// For each IfcBuildingElementProxy the preview needs: Name, ObjectType, the
// Revit Category/Family written in property sets ("Other", "Identity Data",
// Pset_*Common Reference), whether it already has a type, and — only for the
// ones neither the name nor the category explain — an axis-aligned bounding
// box so suggestProxyClass can try the shape heuristic.
//
// Small JSON out, never meshes: the bbox is reduced from the flat mesh and the
// geometry is freed straight away. Lean runs (phones) read at most
// PROBE_LEAN_LIMIT proxies and never compute a bbox.

import { IfcAPI, IFCBUILDINGELEMENTPROXY, IFCBUILDINGELEMENTPROXYTYPE, IFCRELDEFINESBYTYPE, IFCRELDEFINESBYPROPERTIES, IFCPROPERTYSET } from 'web-ifc'
import { suggestTarget } from '../../lib/autofix/proxy'
import { categoryTarget } from '../../lib/autofix/confirm/proxy-class'
import { PROBE_LEAN_LIMIT, type ProbeOptions } from './options'

export type ProxySchema = 'IFC2X3' | 'IFC4' | 'IFC4X3' | 'UNKNOWN'

export interface ProxyProbeItem {
  id: number
  name: string
  objectType: string
  /** Revit category ("Walls", "Structural Framing"…), when a pset carries it. */
  category?: string
  /** Revit family / "Family and Type" / Pset_*Common Reference. */
  family?: string
  /** Has an IfcRelDefinesByType. Reclassified only together with its type (see `types`). */
  typed: boolean
  /** The type object's expressID, when typed. */
  typeId?: number
  /** Extents [x, y (up), z] in model units; only for proxies nothing else explains. */
  bbox?: [number, number, number]
}

export interface ProxyProbeResult {
  kind: 'proxy'
  schema: ProxySchema
  proxies: ProxyProbeItem[]
  /** The type objects of the typed proxies. */
  types?: ProxyTypeInfo[]
  /** More proxies exist than were read (lean cap). */
  truncated: boolean
}

export interface ProxyTypeInfo {
  id: number
  name: string
  /** It is an IfcBuildingElementProxyType (the only kind we reclassify). */
  proxyType: boolean
  /** Every object this type defines, across all its IfcRelDefinesByType. */
  related: number[]
}

/** Most bounding boxes computed in one probe (desktop only). */
export const PROXY_BBOX_LIMIT = 2000

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyLine = any

const REF = 5

function vecIds(v: { size(): number; get(i: number): number }): number[] {
  const out: number[] = []
  for (let i = 0; i < v.size(); i++) out.push(v.get(i))
  return out
}

const refs = (arg: AnyLine): number[] =>
  Array.isArray(arg) ? arg.filter((r: AnyLine) => r?.type === REF).map((r: AnyLine) => r.value) : arg?.type === REF ? [arg.value] : []

const text = (arg: AnyLine): string => (arg && typeof arg.value === 'string' ? arg.value : '').trim()

function schemaOf(api: IfcAPI, modelId: number): ProxySchema {
  const s = (api.GetModelSchema(modelId) ?? '').toUpperCase()
  return s.startsWith('IFC2X3') ? 'IFC2X3' : s.startsWith('IFC4X3') ? 'IFC4X3' : s.startsWith('IFC4') ? 'IFC4' : 'UNKNOWN'
}

function raw(api: IfcAPI, modelId: number, id: number): { type: number; arguments: AnyLine[] } | null {
  try {
    const r = api.GetRawLineData(modelId, id)
    return r && Array.isArray(r.arguments) ? r : null
  } catch { return null }
}

const CATEGORY_PROPS = new Set(['category', 'categoría', 'categoria', 'kategorie', 'catégorie'])
const FAMILY_PROPS = new Set(['family', 'family and type', 'family name', 'familia', 'família', 'famille', 'familie', 'famiglia'])

/** Category / family per proxy from the property sets that point at it. */
function revitProps(api: IfcAPI, modelId: number, wanted: Set<number>): Map<number, { category?: string; family?: string }> {
  const out = new Map<number, { category?: string; family?: string }>()
  for (const relId of vecIds(api.GetLineIDsWithType(modelId, IFCRELDEFINESBYPROPERTIES))) {
    const rel = raw(api, modelId, relId)
    if (!rel) continue
    const targets = refs(rel.arguments[4]).filter((id) => wanted.has(id))
    if (targets.length === 0) continue
    const psetId = refs(rel.arguments[5])[0]
    const pset = psetId !== undefined ? raw(api, modelId, psetId) : null
    if (!pset || pset.type !== IFCPROPERTYSET) continue
    const psetName = text(pset.arguments[2])
    let category: string | undefined
    let family: string | undefined
    let reference: string | undefined
    for (const propId of refs(pset.arguments[4])) {
      const p = raw(api, modelId, propId)
      if (!p) continue
      const pname = text(p.arguments[0]).toLowerCase()
      const value = text(p.arguments[2])
      if (!value) continue
      if (CATEGORY_PROPS.has(pname)) category ??= value
      else if (FAMILY_PROPS.has(pname)) family ??= value
      else if (pname === 'reference' && /^Pset_\w*Common$/i.test(psetName)) reference ??= value
    }
    for (const id of targets) {
      const cur = out.get(id) ?? {}
      cur.category ??= category
      cur.family ??= family ?? reference
      out.set(id, cur)
    }
  }
  return out
}

/** Axis-aligned extents of one element's flat mesh, or undefined. Frees what it reads. */
function bboxOf(api: IfcAPI, modelId: number, id: number): [number, number, number] | undefined {
  let flat: AnyLine
  try { flat = api.GetFlatMesh(modelId, id) } catch { return undefined }
  const min = [Infinity, Infinity, Infinity]
  const max = [-Infinity, -Infinity, -Infinity]
  try {
    const geoms = flat?.geometries
    const n = geoms?.size?.() ?? 0
    for (let g = 0; g < n; g++) {
      const pg = geoms.get(g)
      const geo = api.GetGeometry(modelId, pg.geometryExpressID)
      try {
        const verts = api.GetVertexArray(geo.GetVertexData(), geo.GetVertexDataSize())
        const m: number[] = pg.flatTransformation
        for (let i = 0; i + 2 < verts.length; i += 6) {
          const x = verts[i], y = verts[i + 1], z = verts[i + 2]
          for (let a = 0; a < 3; a++) {
            const v = m[a] * x + m[4 + a] * y + m[8 + a] * z + m[12 + a]
            if (v < min[a]) min[a] = v
            if (v > max[a]) max[a] = v
          }
        }
      } finally { (geo as AnyLine)?.delete?.() }
    }
  } catch { return undefined } finally { flat?.delete?.() }
  if (!Number.isFinite(min[0])) return undefined
  return [max[0] - min[0], max[1] - min[1], max[2] - min[2]]
}

export function probeProxy(api: IfcAPI, modelId: number, opts: ProbeOptions): ProxyProbeResult {
  const schema = schemaOf(api, modelId)
  let ids = opts.ids ?? vecIds(api.GetLineIDsWithType(modelId, IFCBUILDINGELEMENTPROXY))
  let truncated = false
  if (opts.lean && ids.length > PROBE_LEAN_LIMIT) { ids = ids.slice(0, PROBE_LEAN_LIMIT); truncated = true }

  const proxies: ProxyProbeItem[] = []
  for (const id of ids) {
    const r = raw(api, modelId, id)
    if (!r || r.type !== IFCBUILDINGELEMENTPROXY) continue
    proxies.push({ id, name: text(r.arguments[2]), objectType: text(r.arguments[4]), typed: false })
  }
  const wanted = new Set(proxies.map((p) => p.id))

  const typeOf = new Map<number, number>()
  const relatedOf = new Map<number, Set<number>>()
  for (const relId of vecIds(api.GetLineIDsWithType(modelId, IFCRELDEFINESBYTYPE))) {
    const rel = raw(api, modelId, relId)
    if (!rel) continue
    const typeId = refs(rel.arguments[5])[0]
    const related = refs(rel.arguments[4])
    if (typeId === undefined) continue
    const set = relatedOf.get(typeId) ?? new Set<number>()
    for (const id of related) set.add(id)
    relatedOf.set(typeId, set)
    for (const id of related) if (wanted.has(id) && !typeOf.has(id)) typeOf.set(id, typeId)
  }
  const types: ProxyTypeInfo[] = []
  for (const typeId of new Set(typeOf.values())) {
    const t = raw(api, modelId, typeId)
    types.push({
      id: typeId,
      name: t ? text(t.arguments[2]) : '',
      proxyType: t?.type === IFCBUILDINGELEMENTPROXYTYPE,
      related: [...(relatedOf.get(typeId) ?? [])],
    })
  }
  const props = revitProps(api, modelId, wanted)

  let boxes = 0
  for (const p of proxies) {
    p.typed = typeOf.has(p.id)
    if (p.typed) p.typeId = typeOf.get(p.id)
    const pr = props.get(p.id)
    if (pr?.category) p.category = pr.category
    if (pr?.family) p.family = pr.family
    if (opts.lean || boxes >= PROXY_BBOX_LIMIT) continue
    if (suggestTarget(p.objectType || p.name) || (p.family && suggestTarget(p.family)) || categoryTarget(p.category)) continue
    const box = bboxOf(api, modelId, p.id)
    boxes++
    if (box) p.bbox = box
  }
  return { kind: 'proxy', schema, proxies, ...(types.length ? { types } : {}), truncated }
}
