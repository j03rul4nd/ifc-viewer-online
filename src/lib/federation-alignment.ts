// ─── Federation alignment check ──────────────────────────────────────────────
// Given the coordination facts of each loaded file (federation-scan) and where
// the viewer draws it, say per PAIR of files whether they line up, why not, and
// by how much to move the second one so they do. Pure: no stores, no viewer.
//
// Scene axes are Y-up: an IFC point (x, y, z) in metres is drawn at
// (x, z, -y) + coordination + transform.position (viewer.getModelCoordination).
// The pivot's rotation is not modelled: a hand-rotated model is reported as
// such and only offered the bounding-box alignment.

import type { ScanFacts, V3 } from './federation-scan'
import { normDeg } from './federation-scan'

export interface SceneVec { x: number; y: number; z: number }

export interface AlignModel {
  id: string
  name: string
  facts: ScanFacts
  /** World AABB as drawn (viewer.getModelBounds). */
  bounds: { center: SceneVec; size: SceneVec } | null
  coordination: SceneVec | null
  transform: { position: SceneVec; rotation: SceneVec }
}

export type AlignMethod = 'base-point' | 'grid' | 'storey' | 'bounds'
export type IssueCode =
  | 'units' | 'georef-missing' | 'base-point' | 'rotation' | 'far-apart' | 'vertical'
  | 'storey-offset' | 'storey-set' | 'site-latlon' | 'hand-rotated'
export type Severity = 'error' | 'warning' | 'info'

export interface AlignIssue {
  code: IssueCode
  severity: Severity
  /** Numbers the message is built from (metres / degrees / counts). */
  value?: number
  detail?: string
}

export interface AlignFix { method: AlignMethod; offset: SceneVec }

export interface PairDiagnosis {
  a: string
  b: string
  issues: AlignIssue[]
  /** Ways to bring b onto a, best first. Empty when nothing can be computed. */
  fixes: AlignFix[]
  /** Best fix, if any of its components is larger than the tolerance. */
  suggested: AlignFix | null
}

/** Below this the pair counts as aligned. */
export const ALIGN_TOL_M = 0.02
const ROT_TOL_DEG = 0.05
const LATLON_TOL_M = 50

const toScene = (p: V3): SceneVec => ({ x: p[0], y: p[2], z: -p[1] })
const add = (a: SceneVec, b: SceneVec | null): SceneVec => (b ? { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z } : a)
const sub = (a: SceneVec, b: SceneVec): SceneVec => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })
const len = (v: SceneVec) => Math.hypot(v.x, v.y, v.z)
const round = (v: SceneVec): SceneVec => ({ x: r3(v.x), y: r3(v.y), z: r3(v.z) })
const r3 = (n: number) => Math.round(n * 1000) / 1000 || 0

/** Where an IFC point (metres, model coordinates) of model m is drawn. */
export function sceneOf(m: AlignModel, p: V3): SceneVec {
  return add(add(toScene(p), m.coordination), m.transform.position)
}

const handRotated = (m: AlignModel) => Math.abs(m.transform.rotation.x) + Math.abs(m.transform.rotation.y) + Math.abs(m.transform.rotation.z) > 1e-6

const mcRotationDeg = (f: ScanFacts): number | null =>
  f.mapConversion ? normDeg(Math.atan2(f.mapConversion.xAxisOrdinate, f.mapConversion.xAxisAbscissa) * 180 / Math.PI) : null

/** The shared survey point, in each model's own coordinates. */
export function basePoints(a: ScanFacts, b: ScanFacts): { pa: V3; pb: V3 } | null {
  const ma = a.mapConversion, mb = b.mapConversion
  if (ma && mb) {
    // World point = A's origin. In B: rotate (E_A - E_B) into B's axes.
    const dx = ma.eastings - mb.eastings, dy = ma.northings - mb.northings, dz = ma.height - mb.height
    const th = Math.atan2(mb.xAxisOrdinate, mb.xAxisAbscissa)
    const c = Math.cos(-th), s = Math.sin(-th)
    const k = mb.scale || 1
    return { pa: [0, 0, 0], pb: [(dx * c - dy * s) / k, (dx * s + dy * c) / k, dz / k] }
  }
  const la = a.site?.location, lb = b.site?.location
  if (la && lb) return { pa: la, pb: lb }
  return null
}

/** Plan intersection of two lines (p0→p1), or null when parallel. */
export function intersect(a0: [number, number], a1: [number, number], b0: [number, number], b1: [number, number]): [number, number] | null {
  const d1x = a1[0] - a0[0], d1y = a1[1] - a0[1], d2x = b1[0] - b0[0], d2y = b1[1] - b0[1]
  const den = d1x * d2y - d1y * d2x
  const l1 = Math.hypot(d1x, d1y), l2 = Math.hypot(d2x, d2y)
  if (l1 === 0 || l2 === 0 || Math.abs(den) / (l1 * l2) < 0.05) return null
  const t = ((b0[0] - a0[0]) * d2y - (b0[1] - a0[1]) * d2x) / den
  return [a0[0] + t * d1x, a0[1] + t * d1y]
}

/** A grid intersection both files share (same two axis tags), in each file's coordinates. */
export function sharedGridPoint(a: ScanFacts, b: ScanFacts): { pa: V3; pb: V3; tags: [string, string] } | null {
  const byTag = new Map(b.grid.map((x) => [x.tag.trim().toUpperCase(), x]))
  const common = a.grid.filter((x) => byTag.has(x.tag.trim().toUpperCase()))
  for (let i = 0; i < common.length; i++) {
    for (let j = i + 1; j < common.length; j++) {
      const ai = common[i], aj = common[j]
      const bi = byTag.get(ai.tag.trim().toUpperCase())!, bj = byTag.get(aj.tag.trim().toUpperCase())!
      const pa = intersect(ai.p0, ai.p1, aj.p0, aj.p1)
      const pb = intersect(bi.p0, bi.p1, bj.p0, bj.p1)
      if (pa && pb) return { pa: [pa[0], pa[1], 0], pb: [pb[0], pb[1], 0], tags: [ai.tag, aj.tag] }
    }
  }
  return null
}

const normName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '')

/** Storey pairs: by name first, then the nearest unmatched elevation within 1.5 m. */
export function matchStoreys(a: ScanFacts['storeys'], b: ScanFacts['storeys']): Array<{ a: number; b: number }> {
  const out: Array<{ a: number; b: number }> = []
  const used = new Set<number>()
  const byName = new Map<string, number>()
  b.forEach((s, i) => { const k = normName(s.name); if (k && !byName.has(k)) byName.set(k, i) })
  const rest: number[] = []
  a.forEach((s, i) => {
    const j = byName.get(normName(s.name))
    if (j !== undefined && !used.has(j)) { used.add(j); out.push({ a: s.elevation, b: b[j].elevation }) } else rest.push(i)
  })
  for (const i of rest) {
    let best = -1, bd = 1.5
    b.forEach((s, j) => { const d = Math.abs(s.elevation - a[i].elevation); if (!used.has(j) && d < bd) { bd = d; best = j } })
    if (best >= 0) { used.add(best); out.push({ a: a[i].elevation, b: b[best].elevation }) }
  }
  return out
}

const median = (xs: number[]) => { const s = [...xs].sort((p, q) => p - q); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }

/** Vertical offset between storey sets (a − b, metres), or null. */
export function storeyOffset(a: ScanFacts['storeys'], b: ScanFacts['storeys']): { offset: number; matched: number; unmatched: number } | null {
  const pairs = matchStoreys(a, b)
  if (pairs.length === 0) return null
  const offset = median(pairs.map((p) => p.a - p.b))
  const unmatched = Math.min(a.length, b.length) - pairs.filter((p) => Math.abs(p.a - p.b - offset) < 0.05).length
  return { offset, matched: pairs.length, unmatched: Math.max(0, unmatched) }
}

function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000, toR = Math.PI / 180
  const dLat = (lat2 - lat1) * toR, dLon = (lon2 - lon1) * toR
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * toR) * Math.cos(lat2 * toR) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

function boxes(m: AlignModel) {
  if (!m.bounds) return null
  const { center: c, size: s } = m.bounds
  return { min: { x: c.x - s.x / 2, y: c.y - s.y / 2, z: c.z - s.z / 2 }, max: { x: c.x + s.x / 2, y: c.y + s.y / 2, z: c.z + s.z / 2 }, diag: Math.hypot(s.x, s.y, s.z) }
}

/** Diagnose how model b sits against reference model a. */
export function diagnosePair(a: AlignModel, b: AlignModel): PairDiagnosis {
  const issues: AlignIssue[] = []
  const fixes: AlignFix[] = []
  const fa = a.facts, fb = b.facts
  const rotated = handRotated(a) || handRotated(b)
  if (rotated) issues.push({ code: 'hand-rotated', severity: 'info' })

  if (fa.unitName && fb.unitName && Math.abs(fa.toMetres - fb.toMetres) > 1e-9) {
    issues.push({ code: 'units', severity: 'info', detail: `${fa.unitName} / ${fb.unitName}` })
  }
  if (!!fa.mapConversion !== !!fb.mapConversion) issues.push({ code: 'georef-missing', severity: 'warning', detail: fa.mapConversion ? b.name : a.name })

  const ra = mcRotationDeg(fa) ?? 0, rb = mcRotationDeg(fb) ?? 0
  const na = fa.trueNorthDeg ?? 0, nb = fb.trueNorthDeg ?? 0
  const dRot = Math.max(Math.abs(normDeg(ra - rb)), Math.abs(normDeg(na - nb)))
  if (dRot > ROT_TOL_DEG) issues.push({ code: 'rotation', severity: 'warning', value: Math.round(dRot * 100) / 100 })

  const sa = fa.site, sb = fb.site
  if (sa?.lat != null && sa.lon != null && sb?.lat != null && sb.lon != null) {
    const d = haversine(sa.lat, sa.lon, sb.lat, sb.lon)
    if (d > LATLON_TOL_M) issues.push({ code: 'site-latlon', severity: 'warning', value: Math.round(d) })
  }

  if (!rotated) {
    const bp = basePoints(fa, fb)
    if (bp) fixes.push({ method: 'base-point', offset: round(sub(sceneOf(a, bp.pa), sceneOf(b, bp.pb))) })
    const gp = sharedGridPoint(fa, fb)
    if (gp) {
      const d = sub(sceneOf(a, gp.pa), sceneOf(b, gp.pb))
      fixes.push({ method: 'grid', offset: round({ x: d.x, y: 0, z: d.z }) })
    }
  }
  const so = storeyOffset(fa.storeys, fb.storeys)
  if (so) {
    const dy = so.offset + (a.coordination?.y ?? 0) + a.transform.position.y - (b.coordination?.y ?? 0) - b.transform.position.y
    if (!rotated) fixes.push({ method: 'storey', offset: round({ x: 0, y: dy, z: 0 }) })
    if (Math.abs(so.offset) > ALIGN_TOL_M) issues.push({ code: 'storey-offset', severity: 'warning', value: r3(so.offset) })
    if (so.unmatched > 0) issues.push({ code: 'storey-set', severity: 'info', value: so.unmatched })
  }
  const ba = boxes(a), bb = boxes(b)
  if (ba && bb) {
    const gap = Math.hypot(
      Math.max(0, ba.min.x - bb.max.x, bb.min.x - ba.max.x),
      Math.max(0, ba.min.y - bb.max.y, bb.min.y - ba.max.y),
      Math.max(0, ba.min.z - bb.max.z, bb.min.z - ba.max.z),
    )
    const far = Math.max(50, 0.5 * Math.max(ba.diag, bb.diag))
    if (gap > far) issues.push({ code: 'far-apart', severity: 'error', value: Math.round(gap) })
    else {
      const ox = Math.max(0, Math.min(ba.max.x, bb.max.x) - Math.max(ba.min.x, bb.min.x))
      const oz = Math.max(0, Math.min(ba.max.z, bb.max.z) - Math.max(ba.min.z, bb.min.z))
      const plan = ox * oz
      const smaller = Math.min((ba.max.x - ba.min.x) * (ba.max.z - ba.min.z), (bb.max.x - bb.min.x) * (bb.max.z - bb.min.z))
      const yGap = Math.max(ba.min.y - bb.max.y, bb.min.y - ba.max.y)
      if (smaller > 0 && plan / smaller > 0.3 && yGap > 2) issues.push({ code: 'vertical', severity: 'warning', value: Math.round(yGap * 10) / 10 })
    }
    fixes.push({ method: 'bounds', offset: round({ x: ba.min.x + (ba.max.x - ba.min.x) / 2 - (bb.min.x + (bb.max.x - bb.min.x) / 2), y: ba.min.y - bb.min.y, z: ba.min.z + (ba.max.z - ba.min.z) / 2 - (bb.min.z + (bb.max.z - bb.min.z) / 2) }) })
  }

  const bpFix = fixes.find((f) => f.method === 'base-point')
  if (bpFix && len(bpFix.offset) > ALIGN_TOL_M) {
    const d = len(bpFix.offset)
    issues.push({ code: 'base-point', severity: d > 1 ? 'error' : 'warning', value: r3(d) })
  }

  // Best fix: the file's own survey data first, then the grid, then storeys.
  // Bounding boxes are only suggested when the boxes are clearly apart.
  const order: AlignMethod[] = ['base-point', 'grid', 'storey']
  let suggested: AlignFix | null = null
  for (const m of order) {
    const f = fixes.find((x) => x.method === m)
    if (f) { suggested = len(f.offset) > ALIGN_TOL_M ? f : null; break }
  }
  if (!suggested && issues.some((i) => i.code === 'far-apart' || i.code === 'vertical')) suggested = fixes.find((x) => x.method === 'bounds') ?? null

  const rank: Record<Severity, number> = { error: 0, warning: 1, info: 2 }
  issues.sort((p, q) => rank[p.severity] - rank[q.severity])
  return { a: a.id, b: b.id, issues, fixes, suggested }
}

/** Every model against the reference (the first, or `refId`). */
export function diagnoseFederation(models: AlignModel[], refId?: string): PairDiagnosis[] {
  const ref = models.find((m) => m.id === refId) ?? models[0]
  if (!ref) return []
  return models.filter((m) => m !== ref).map((m) => diagnosePair(ref, m))
}

/** Issues that need action (errors + warnings). */
export const actionable = (d: PairDiagnosis[]): number => d.reduce((n, x) => n + x.issues.filter((i) => i.severity !== 'info').length, 0)

/** Georeference status for the summary. */
export function georefStatus(f: ScanFacts): 'map' | 'site' | 'none' {
  if (f.mapConversion) return 'map'
  if (f.site?.lat != null && f.site.lon != null && (f.site.lat !== 0 || f.site.lon !== 0)) return 'site'
  return 'none'
}
