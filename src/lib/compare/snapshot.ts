// ─── compare/snapshot.ts ──────────────────────────────────────────────────────
// One read of an open web-ifc model → a ModelSnapshot. Reuses the IDS gather
// (same normalization the IDS engine checks against) with a document that asks
// for every relationship pass, then adds the two things a diff also needs: the
// spatial container name and a geometry fingerprint.
//
// ⚠ Imports web-ifc at runtime (through ids-gather) — only the snapshot worker
//   and tests may import this module. Main-thread code imports types.ts.

import { IFCMAPCONVERSION, IFCOPENINGELEMENT, IFCOPENINGSTANDARDCASE, IFCPRODUCT, IFCPROJECT, IFCRELDEFINESBYTYPE, IFCSITE } from 'web-ifc'
import type { FlatMesh, IfcAPI } from 'web-ifc'
import { num, numArray } from '../geo/ifc-value'
import { gatherIdsElements, type GatherHooks } from '../ids/ids-gather'
import { cutElements } from '../ifc-cut-shapes'
import type { IdsDocument } from '../ids/ids-types'
import type { GeoFingerprint, ModelSnapshot, SnapElement } from './types'

/**
 * A document that gathers EVERYTHING: no entity in the applicability, so every
 * element + spatial entity is collected, and one requirement of each
 * relationship kind, so the classification / material / partOf passes run.
 */
const GATHER_ALL: IdsDocument = {
  specifications: [{
    name: '__snapshot__',
    applicability: [],
    requirements: [
      { cardinality: 'optional', facet: { kind: 'classification' } },
      { cardinality: 'optional', facet: { kind: 'material' } },
      { cardinality: 'optional', facet: { kind: 'partOf' } },
    ],
  }],
}

const CONTAINED = 'IFCRELCONTAINEDINSPATIALSTRUCTURE'
const AGGREGATES = 'IFCRELAGGREGATES'
const SPATIAL = /^IFC(SITE|BUILDING|BUILDINGSTOREY|SPACE|FACILITY|FACILITYPART|BRIDGE|ROAD|RAILWAY|MARINEFACILITY)/

/** FNV-1a 32-bit — a fingerprint, not a security hash. */
export function fnv1a(s: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

/**
 * Container name for every element: its own spatial containment, or — for a
 * part (a stair flight, a curtain-wall panel) — the containment of the whole
 * it is aggregated into, a few levels up.
 */
export function resolveStoreys(elements: SnapElement[]): void {
  const byId = new Map(elements.map((e) => [e.expressId, e]))
  const direct = (e: SnapElement): number | undefined => e.partOf?.find((p) => p.relation === CONTAINED)?.parentExpressId
  const parentWhole = (e: SnapElement): number | undefined => e.partOf?.find((p) => p.relation === AGGREGATES)?.parentExpressId
  const label = (id: number): string | null => {
    const s = byId.get(id)
    if (!s) return null
    return (s.name || (s.attributes.LongName as string | null) || s.ifcClass) ?? null
  }
  for (const e of elements) {
    let cur: SnapElement | undefined = e
    let storey: string | null = null
    for (let depth = 0; cur && depth < 6; depth++) {
      const c = direct(cur)
      if (c != null) { storey = label(c); break }
      const up = parentWhole(cur)
      if (up == null) break
      const parent = byId.get(up)
      // A storey aggregated into a building: the element IS spatial — label it by its parent.
      if (parent && SPATIAL.test(parent.ifcClass) && SPATIAL.test(cur.ifcClass)) { storey = label(up); break }
      if (parent && SPATIAL.test(parent.ifcClass)) { storey = label(up); break }
      cur = parent
    }
    e.storey = storey
  }
}

export interface SnapshotHooks extends GatherHooks {
  /** Geometry pass progress, 0–1. */
  onGeometryProgress?: (fraction: number) => void
}

interface GeomStats {
  /** "vertexSize/indexSize" — the tessellation fingerprint. */
  sz: string
  /** Local-space AABB, or null when the geometry has no vertices. */
  min: [number, number, number] | null
  max: [number, number, number] | null
  /** Local-space mesh volume (absolute signed-volume sum), m³. */
  vol: number
  /** Centre of that volume, local. */
  mid: [number, number, number] | null
}

/** Local AABB + volume of one tessellated geometry (interleaved xyz + normal). */
export function meshStats(verts: ArrayLike<number>, index: ArrayLike<number>, stride = 6): Omit<GeomStats, 'sz'> {
  const n = Math.floor(verts.length / stride)
  if (n === 0) return { min: null, max: null, vol: 0, mid: null }
  const min: [number, number, number] = [Infinity, Infinity, Infinity]
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) {
      const v = verts[i * stride + k]
      if (v < min[k]) min[k] = v
      if (v > max[k]) max[k] = v
    }
  }
  // Signed volume about the box corner, not the origin: float32 vertices far
  // from the origin would otherwise cancel into noise.
  const [ox, oy, oz] = min
  let vol = 0, mx = 0, my = 0, mz = 0
  for (let t = 0; t + 2 < index.length; t += 3) {
    const a = index[t] * stride, b = index[t + 1] * stride, c = index[t + 2] * stride
    const ax = verts[a] - ox, ay = verts[a + 1] - oy, az = verts[a + 2] - oz
    const bx = verts[b] - ox, by = verts[b + 1] - oy, bz = verts[b + 2] - oz
    const cx = verts[c] - ox, cy = verts[c + 1] - oy, cz = verts[c + 2] - oz
    const six = ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)
    vol += six; mx += six * (ax + bx + cx); my += six * (ay + by + cy); mz += six * (az + bz + cz)
  }
  // A hole that goes to another place of its slab leaves the box and the volume as they were; this is what it moves.
  return { min, max, vol: Math.abs(vol) / 6, mid: Math.abs(vol) > 1e-9 ? [ox + mx / vol / 4, oy + my / vol / 4, oz + mz / vol / 4] : null }
}

const round = (v: number, step: number): number => Math.round(v / step) * step

/**
 * Per-element geometry fingerprint from web-ifc's mesh stream.
 * `h` hashes tessellation sizes + placement (as before), `c` is the first
 * placement origin, `s` the world AABB size and `v` the mesh volume. Vertex
 * data is read once per geometry (instanced geometry is cached).
 */
export function fingerprintGeometry(api: IfcAPI, modelId: number, onProgress?: (f: number) => void, oneByOne = false):
  Map<number, GeoFingerprint> {
  const stats = new Map<number, GeomStats>() // geometryExpressID → stats
  const cut = cutElements(api, modelId)
  const out = new Map<number, GeoFingerprint>()
  const read = (mesh: FlatMesh, index: number, total: number): void => {
    const parts: string[] = []
    let c: [number, number, number] | null = null
    let ax: [number, number, number] | null = null
    const wmin = [Infinity, Infinity, Infinity], wmax = [-Infinity, -Infinity, -Infinity]
    let vol = 0, whole = true, again = 0
    const drawn = new Set<string>()
    const mid = [0, 0, 0]
    const n = mesh.geometries.size()
    for (let i = 0; i < n; i++) {
      const pg = mesh.geometries.get(i)
      let st = cut.has(mesh.expressID) ? undefined : stats.get(pg.geometryExpressID)
      if (st === undefined) {
        try {
          const g = api.GetGeometry(modelId, pg.geometryExpressID)
          const verts = api.GetVertexArray(g.GetVertexData(), g.GetVertexDataSize())
          const idx = api.GetIndexArray(g.GetIndexData(), g.GetIndexDataSize())
          st = { sz: `${g.GetVertexDataSize()}/${g.GetIndexDataSize()}`, ...meshStats(verts, idx) }
          g.delete()
        } catch { st = { sz: '?', min: null, max: null, vol: 0, mid: null } }
        if (!cut.has(mesh.expressID)) stats.set(pg.geometryExpressID, st)
      }
      const m = pg.flatTransformation
      // Rotation to 1e-4, translation to the millimetre: stable across
      // re-exports, sensitive to anything a person would call a change.
      const rot = [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]].map((v) => Math.round(v * 1e4)).join(',')
      const tr = [m[12], m[13], m[14]].map((v) => Math.round(v * 1000)).join(',')
      parts.push(`${st.sz}@${rot};${tr}`)
      if (!c) {
        c = [m[12], m[13], m[14]]
        // Orientation: local X axis of the first placement (rotation, V2.5).
        const len = Math.hypot(m[0], m[1], m[2])
        if (len > 1e-9) ax = [m[0], m[1], m[2]].map((v) => round(v / len, 1e-6)) as [number, number, number]
      }
      if (st.min && st.max) {
        // World box of the transformed local box (8 corners): exact for
        // axis-aligned placements, a stable over-estimate for rotated ones.
        for (let corner = 0; corner < 8; corner++) {
          const x = corner & 1 ? st.max[0] : st.min[0]
          const y = corner & 2 ? st.max[1] : st.min[1]
          const z = corner & 4 ? st.max[2] : st.min[2]
          const w = [
            m[0] * x + m[4] * y + m[8] * z + m[12],
            m[1] * x + m[5] * y + m[9] * z + m[13],
            m[2] * x + m[6] * y + m[10] * z + m[14],
          ]
          for (let k = 0; k < 3; k++) { if (w[k] < wmin[k]) wmin[k] = w[k]; if (w[k] > wmax[k]) wmax[k] = w[k] }
        }
        const det = m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2])
        const its = st.vol * Math.abs(det), p = st.mid
        vol += its
        // Some programs write a pane of glass twice, one on the other: it is one pane, and its metres are in the file twice.
        const same = `${st.sz}@${rot};${tr};${st.vol.toPrecision(5)};${[...st.min, ...st.max].map((x) => Math.round(x * 1000)).join(',')}`
        if (its > 1e-9 && drawn.has(same)) again += its; else drawn.add(same)
        if (p) for (let k = 0; k < 3; k++) mid[k] += its * (m[k] * p[0] + m[4 + k] * p[1] + m[8 + k] * p[2] + m[12 + k])
        else if (its > 0) whole = false
      }
    }
    parts.sort()
    const fp: GeoFingerprint = { h: fnv1a(parts.join('|')), c: c ?? [0, 0, 0] }
    if (wmin[0] !== Infinity) {
      fp.s = [0, 1, 2].map((k) => round(wmax[k] - wmin[k], 1e-4)) as [number, number, number]
      fp.v = Number(vol.toPrecision(6))
      fp.m = [0, 1, 2].map((k) => round(wmin[k], 1e-4)) as [number, number, number]
      if (again > 0) fp.t = Number(again.toPrecision(6))
      if (whole && vol > 1e-9) fp.w = [0, 1, 2].map((k) => round(mid[k] / vol - wmin[k], 1e-5)) as [number, number, number]
    }
    if (ax) fp.x = ax
    out.set(mesh.expressID, fp)
    if (onProgress && index % 500 === 0) onProgress(total ? index / total : 0)
  }
  if (!oneByOne) { api.StreamAllMeshes(modelId, read); return out }
  // web-ifc 0.0.77 leaves the rooms out of its stream, and streams some real files
  // (services from Revit) with elements out of place: one by one both are right.
  const products = api.GetLineIDsWithType(modelId, IFCPRODUCT, true), total = products.size()
  const holes = new Set<number>()
  for (const t of [IFCOPENINGELEMENT, IFCOPENINGSTANDARDCASE]) { const l = api.GetLineIDsWithType(modelId, t); for (let i = 0; i < l.size(); i++) holes.add(l.get(i)) }
  for (let i = 0; i < total; i++) {
    const id = products.get(i)
    if (holes.has(id)) continue
    try { const mesh = api.GetFlatMesh(modelId, id); if (mesh.geometries.size()) read(mesh, i, total) } catch { /* it has no shape that can be read */ }
  }
  return out
}

/** expressId → relating type name, from IfcRelDefinesByType. */
function typeNames(api: IfcAPI, modelId: number): Map<number, string | null> {
  const out = new Map<number, string | null>()
  try {
    const rels = api.GetLineIDsWithType(modelId, IFCRELDEFINESBYTYPE)
    for (let i = 0; i < rels.size(); i++) {
      const rel = api.GetLine(modelId, rels.get(i)) as {
        RelatedObjects?: Array<{ value: number }>; RelatingType?: { value: number }
      }
      if (!rel.RelatingType) continue
      let name: string | null = null
      try {
        const t = api.GetLine(modelId, rel.RelatingType.value) as { Name?: { value?: string } }
        name = t.Name?.value ?? null
      } catch { /* unreadable type */ }
      for (const o of rel.RelatedObjects ?? []) out.set(o.value, name)
    }
  } catch { /* no type relations */ }
  return out
}

/** Where on Earth the file says it is, as numbers: its site, and its map coordinates. '' when it says nothing. */
function placeOf(api: IfcAPI, modelId: number): string {
  const all = (type: number): Array<Record<string, unknown>> => {
    try { const ids = api.GetLineIDsWithType(modelId, type); return Array.from({ length: Math.min(ids.size(), 8) }, (_, k) => api.GetLine(modelId, ids.get(k)) as Record<string, unknown>) } catch { return [] }
  }
  const sites = all(IFCSITE).map((s) => [numArray(s.RefLatitude), numArray(s.RefLongitude)].map((x) => x?.join(',') ?? '')).filter((x) => x.some(Boolean)).map((x) => x.join(';'))
  const maps = all(IFCMAPCONVERSION).map((c) => ['Eastings', 'Northings', 'OrthogonalHeight', 'XAxisAbscissa', 'XAxisOrdinate', 'Scale'].map((k) => num(c[k]) ?? '').join(';'))
  return [...sites.map((x) => `site ${x}`), ...maps.map((x) => `map ${x}`)].sort().join('|')
}

export interface SnapshotMeta {
  id: string
  fileName: string
  sourceBytes: number
  geometry: boolean
  /** Read the shapes one by one, rooms too, and write down which elements have no type. Off by default. */
  exact?: boolean
  /** Metres in one length unit of the file, when it is known. */
  unit?: number
}

export async function buildSnapshot(
  api: IfcAPI, modelId: number, meta: SnapshotMeta, hooks: SnapshotHooks = {},
): Promise<ModelSnapshot> {
  let unreadable = 0
  const gathered = await gatherIdsElements(api, modelId, GATHER_ALL, {
    ...hooks, noQuantities: true,
    onUnreadable: () => { unreadable++; hooks.onUnreadable?.() },
  })
  // psetTypes are only used by dataType checks, which match leniently without
  // them; dropping them roughly halves a stored baseline.
  const elements: SnapElement[] = gathered.map(({ psetTypes: _t, ...rest }) => rest)
  resolveStoreys(elements)
  const types = typeNames(api, modelId)
  // Without it written down, an element that loses its type looks like one read before types were kept.
  for (const e of elements) { const t = types.get(e.expressId) ?? (meta.exact ? null : undefined); if (t !== undefined) e.typeName = t }

  if (meta.geometry) {
    const geo = fingerprintGeometry(api, modelId, hooks.onGeometryProgress, meta.exact)
    for (const e of elements) e.geo = geo.get(e.expressId) ?? null
  }

  let schema: string | null = null
  try { schema = String(api.GetModelSchema(modelId)) || null } catch { /* unreadable header */ }
  let projectGid: string | null = null
  try {
    const ids = api.GetLineIDsWithType(modelId, IFCPROJECT)
    if (ids.size() > 0) {
      const p = api.GetLine(modelId, ids.get(0)) as { GlobalId?: { value?: string } }
      projectGid = p.GlobalId?.value ?? null
    }
  } catch { /* no project line */ }

  return {
    id: meta.id, fileName: meta.fileName, schema, projectGid,
    capturedAt: Date.now(), sourceBytes: meta.sourceBytes, geometry: meta.geometry,
    unreadable, elements, place: placeOf(api, modelId), ...(meta.unit ? { unit: meta.unit } : {}),
  }
}
