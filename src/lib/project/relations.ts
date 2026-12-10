// E-PROJECT P3: relations between federated models (design T-470 §3.3). Pure.

import type { ContextSummaryV2 } from '../context/types'
import type { Ev, ModelRelations, ModelRole } from './types'

type Box = [number, number, number, number, number, number]

/** Storeys at the same normalised name, or (no name match) within this elevation. */
export const STOREY_ELEV_TOL_M = 0.05
/** Boxes that do not overlap and are further apart than this are flagged. */
export const FAR_APART_M = 500

const r3 = (x: number) => Math.round(x * 1000) / 1000

export function normStoreyName(name: string): string {
  const n = name.toLowerCase()
    .replace(/\b(level|planta|nivel|storey|story|floor|piso|etage|geschoss|niveau|lvl)\b/g, '')
    .replace(/[^a-z0-9]+/g, '')
  // "01" ≡ "1", "ground" ≡ "00".
  return n.replace(/^0+(?=\d)/, '').replace(/^(ground|pb|bajo|baja|gf|rdc|eg)$/, '0')
}

/** Reference: pinned, else structure, else architecture, else largest. */
export function pickReference(models: ModelRole[], summaries: Map<string, ContextSummaryV2>, pinned?: string): string {
  if (pinned && summaries.has(pinned)) return pinned
  const by = (d: string) => models.find((m) => m.discipline === d)?.modelId
  return by('structure') ?? by('architecture')
    ?? [...models].sort((a, b) => (summaries.get(b.modelId)?.totalElements ?? 0) - (summaries.get(a.modelId)?.totalElements ?? 0))[0]?.modelId
    ?? ''
}

function majority(values: (string | undefined)[]): { value: string; count: number } | null {
  const c = new Map<string, number>()
  for (const v of values) if (v) c.set(v, (c.get(v) ?? 0) + 1)
  let best: { value: string; count: number } | null = null
  for (const [value, count] of c) if (!best || count > best.count) best = { value, count }
  return best
}

/** "Poblenou Pavilion - Structure" → "poblenou pavilion". */
const projectNameStem = (n?: string) => n?.split(/\s+[-–—|:]\s+/)[0].trim().toLowerCase() || undefined

/** ≥ 2 storeys and ≥ 80 % of the smaller list match by normalised name and elevation. */
function storeysAgree(a: ContextSummaryV2, b: ContextSummaryV2): boolean {
  const n = Math.min(a.storeys.length, b.storeys.length)
  if (n < 2) return false
  const byName = new Map(a.storeys.map((s) => [normStoreyName(s.name), s.elev]))
  const hits = b.storeys.filter((s) => {
    const e = byName.get(normStoreyName(s.name))
    return e != null && Math.abs(e - s.elev) <= STOREY_ELEV_TOL_M
  }).length
  return hits >= 2 && hits >= 0.8 * n
}

export function sameProject(sums: ContextSummaryV2[]): { ok: boolean; evidence: Ev[] } {
  const evidence: Ev[] = []
  if (sums.length < 2) return { ok: true, evidence: [{ signal: 'single', weight: 0, detail: 'single model', code: 'single' }] }
  let pro = 0
  let con = 0
  const check = (signal: string, weight: number, vals: (string | undefined)[]) => {
    const present = vals.filter(Boolean)
    if (present.length < 2) return
    const distinct = new Set(present)
    if (distinct.size === 1 && present.length === vals.length) { pro += weight; evidence.push({ signal, weight, detail: `all models share ${signal} "${present[0]}"`, code: 'share', params: { signal, value: present[0]! } }) }
    else if (distinct.size > 1) { con += weight; evidence.push({ signal, weight: -weight, detail: `${signal} differs: ${[...distinct].slice(0, 4).join(' / ')}`, code: 'differs', params: { signal, values: [...distinct].slice(0, 4).join(' / ') } }) }
  }
  check('projectGuid', 3, sums.map((s) => s.modelKey.projectGuid))
  check('isoProject', 3, sums.map((s) => s.modelKey.iso19650?.project?.toUpperCase()))
  check('projectName', 2, sums.map((s) => projectNameStem(s.modelKey.projectName)))
  check('epsg', 1, sums.map((s) => (s.georef.epsg ?? s.geo.epsg)?.toString()))
  // Shared site evidence counts in favour only (an absence or mismatch is already
  // covered above or is the job of X-01..X-03, not a "different project" signal).
  const favour = (signal: string, weight: number, ok: boolean, detail: string) => {
    if (ok) { pro += weight; evidence.push({ signal, weight, detail, code: `shared.${signal}` }) }
  }
  const geoKey = (s: ContextSummaryV2) => (s.georef.eastings != null && s.georef.northings != null
    ? `${Math.round(s.georef.eastings * 100)}/${Math.round(s.georef.northings * 100)}/${s.georef.rotationDeg ?? 0}` : undefined)
  const geo = sums.map(geoKey)
  favour('georef', 2, geo.every((g) => g && g === geo[0]), 'all models share the same map conversion')
  favour('storeys', 2, sums.every((s) => storeysAgree(sums[0], s)), 'storey names and elevations match')
  const boxes = sums.map((s) => s.placement.bboxM)
  favour('bbox', 1, boxes.every((b) => b && boxes[0] && boxGap(boxes[0], b) === 0), 'placement boxes overlap')
  // Separately authored models routinely carry different project GUIDs, so a GUID
  // disagreement alone is not a mismatch when the ISO code and name stem agree.
  return { ok: pro > 0 && pro >= con, evidence }
}

export function projectKeyOf(sums: ContextSummaryV2[]): string {
  const guid = majority(sums.map((s) => s.modelKey.projectGuid))
  if (guid && (guid.count >= 2 || sums.length === 1)) return `guid:${guid.value}`
  const iso = majority(sums.map((s) => s.modelKey.iso19650?.project?.toUpperCase()))
  if (iso) return `iso:${iso.value}`
  const names = sums.map((s) => s.modelKey.fileName).sort().join('|')
  let h = 0x811c9dc5
  for (let i = 0; i < names.length; i++) h = Math.imul(h ^ names.charCodeAt(i), 0x01000193) >>> 0
  return `files:${h.toString(16).padStart(8, '0')}`
}

function storeyRelations(ref: ContextSummaryV2, all: Map<string, ContextSummaryV2>): ModelRelations['storeys'] {
  const canonical = ref.storeys.map((s) => ({ name: s.name, elev: s.elev }))
  const byName = new Map(canonical.map((s) => [normStoreyName(s.name), s]))
  const byModel: ModelRelations['storeys']['byModel'] = {}
  for (const [id, s] of all) {
    let matched = 0
    const offsets: { name: string; deltaM: number }[] = []
    for (const st of s.storeys) {
      const hit = byName.get(normStoreyName(st.name)) ?? canonical.find((c) => Math.abs(c.elev - st.elev) <= STOREY_ELEV_TOL_M)
      if (!hit) continue
      matched++
      const d = r3(st.elev - hit.elev)
      if (Math.abs(d) > 1e-3) offsets.push({ name: st.name, deltaM: d })
    }
    byModel[id] = { matched, offsets }
  }
  return { canonical, byModel }
}

function gridRelations(ref: ContextSummaryV2, all: Map<string, ContextSummaryV2>): ModelRelations['grids'] {
  const refTags = new Set(ref.grids.axisTags)
  const withGrids = [...all.values()].filter((s) => s.grids.axisTags.length)
  const sharedTags = withGrids.length >= 2
    ? withGrids[0].grids.axisTags.filter((t) => withGrids.every((s) => s.grids.axisTags.includes(t)))
    : []
  const byModel: ModelRelations['grids']['byModel'] = {}
  for (const [id, s] of all) {
    const tags = new Set(s.grids.axisTags)
    const union = new Set([...refTags, ...tags]).size
    const inter = [...tags].filter((t) => refTags.has(t)).length
    const e: { jaccard: number; originDeltaM?: number } = { jaccard: union ? r3(inter / union) : 0 }
    const a = ref.grids.originM
    const b = s.grids.originM
    if (a && b) e.originDeltaM = r3(Math.hypot(b[0] - a[0], b[1] - a[1]))
    byModel[id] = e
  }
  return { sharedTags, byModel }
}

function georefRelations(refId: string, ref: ContextSummaryV2, all: Map<string, ContextSummaryV2>): ModelRelations['georef'] {
  const g0 = ref.georef
  const byModel: ModelRelations['georef']['byModel'] = {}
  for (const [id, s] of all) {
    const g = s.georef
    const e0 = g0.epsg ?? ref.geo.epsg
    const e1 = g.epsg ?? s.geo.epsg
    const e: ModelRelations['georef']['byModel'][string] = { epsgMatch: e0 != null && e1 != null ? e0 === e1 : null }
    if (g0.eastings != null && g.eastings != null) e.dE = r3(g.eastings - g0.eastings)
    if (g0.northings != null && g.northings != null) e.dN = r3(g.northings - g0.northings)
    if (g0.orthoHeight != null && g.orthoHeight != null) e.dH = r3(g.orthoHeight - g0.orthoHeight)
    if (g0.rotationDeg != null && g.rotationDeg != null) e.dRotDeg = r3(g.rotationDeg - g0.rotationDeg)
    byModel[id] = e
  }
  return { reference: refId, byModel }
}

export function bboxIoU(a: Box, b: Box): number {
  const vol = (x: Box) => Math.max(0, x[3] - x[0]) * Math.max(0, x[4] - x[1]) * Math.max(0, x[5] - x[2])
  const i: Box = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[2], b[2]), Math.min(a[3], b[3]), Math.min(a[4], b[4]), Math.min(a[5], b[5])]
  const iv = i[3] >= i[0] && i[4] >= i[1] && i[5] >= i[2] ? vol(i) : -1
  if (iv < 0) return 0
  const u = vol(a) + vol(b) - iv
  // Degenerate (flat / single-point) sampled boxes that touch: count as contained.
  return u > 0 ? r3(iv / u) : 1
}

function boxGap(a: Box, b: Box): number {
  const d = [0, 1, 2].map((k) => Math.max(0, a[k] - b[k + 3], b[k] - a[k + 3]))
  return Math.hypot(d[0], d[1], d[2])
}

function placementRelations(refId: string, ref: ContextSummaryV2, all: Map<string, ContextSummaryV2>): ModelRelations['placement'] {
  const overlap: Record<string, number> = {}
  const farApart: string[] = []
  const rb = ref.placement.bboxM
  for (const [id, s] of all) {
    const b = s.placement.bboxM
    if (!rb || !b) continue
    // A box fully inside the reference (e.g. an MEP riser in the building) is "contained".
    const inside = b[0] >= rb[0] && b[1] >= rb[1] && b[2] >= rb[2] && b[3] <= rb[3] && b[4] <= rb[4] && b[5] <= rb[5]
    overlap[id] = id === refId ? 1 : inside ? Math.max(bboxIoU(rb, b), 1e-3) : bboxIoU(rb, b)
    if (id !== refId && overlap[id] === 0 && boxGap(rb, b) > FAR_APART_M) farApart.push(id)
  }
  return { approximate: true, overlap, farApart }
}

export function buildRelations(models: ModelRole[], summaries: Map<string, ContextSummaryV2>, pinned?: string): ModelRelations {
  const reference = pickReference(models, summaries, pinned)
  const ref = summaries.get(reference)
  const sums = [...summaries.values()]
  if (!ref) {
    return {
      reference, sameProject: sameProject(sums), storeys: { canonical: [], byModel: {} }, grids: { sharedTags: [], byModel: {} },
      georef: { reference, byModel: {} }, placement: { approximate: true, overlap: {}, farApart: [] },
    }
  }
  return {
    reference,
    sameProject: sameProject(sums),
    storeys: storeyRelations(ref, summaries),
    grids: gridRelations(ref, summaries),
    georef: georefRelations(reference, ref, summaries),
    placement: placementRelations(reference, ref, summaries),
  }
}
