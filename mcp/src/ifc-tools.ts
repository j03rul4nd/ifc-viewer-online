// ─── ifc-tools.ts ─────────────────────────────────────────────────────────────
// What the model tools read out of an open IFC: a summary, element queries and
// a steel takeoff. Built on the viewer's own pure readers (ifc-item-data,
// steel/takeoff, steel/profiles) so the numbers match the browser app.

import { IFCPROJECT, IFCSITE, IFCBUILDING, IFCBUILDINGSTOREY } from 'web-ifc'
import { readIfcHeader } from '../../src/lib/ifc-header'
import { normalizeIfcSchema } from '../../src/lib/ifc-schema-version'
import { parseItemData, parseProjectUnits, type ProjectUnits, type IFCItemData } from '../../src/lib/ifc-item-data'
import { extractSteelPart, groupByProfile, NO_PROFILE, type SteelTakeoffRow } from '../../src/lib/steel/takeoff'
import { geometryFromStep } from '../../src/lib/steel/profiles'
import type { ValidationIssue } from '../../src/types'
import type { OpenModel } from './model'

type Raw = Record<string, unknown>

const val = (r: Raw | null | undefined, k: string): unknown => {
  const a = r?.[k]
  return a && typeof a === 'object' && !Array.isArray(a) ? (a as { value?: unknown }).value : undefined
}
const str = (r: Raw | null | undefined, k: string): string | null => { const v = val(r, k); return typeof v === 'string' && v ? v : null }
const num = (r: Raw | null | undefined, k: string): number | null => { const v = val(r, k); return typeof v === 'number' && Number.isFinite(v) ? v : null }
const first = (r: Raw | null | undefined, k: string): Raw | null => { const a = r?.[k]; return Array.isArray(a) && a.length ? a[0] as Raw : null }
const round = (n: number, d = 3) => Math.round(n * 10 ** d) / 10 ** d

/** IfcCompoundPlaneAngleMeasure [deg, min, sec, millionths] → decimal degrees. */
export function compoundAngle(v: unknown): number | null {
  if (!Array.isArray(v) || v.length < 1 || !v.every((x) => typeof x === 'number')) return null
  const [d, m = 0, s = 0, u = 0] = v as number[]
  const neg = [d, m, s, u].some((x) => x < 0)
  const abs = Math.abs(d) + Math.abs(m) / 60 + Math.abs(s) / 3600 + Math.abs(u) / 3.6e9
  return round(neg ? -abs : abs, 7)
}

function projectUnits(m: OpenModel): ProjectUnits {
  const p = m.ids(IFCPROJECT)[0]
  return p ? parseProjectUnits(m.record(p)) : {}
}

// ── ifc_summary ───────────────────────────────────────────────────────────────

export function ifcSummary(m: OpenModel, bytes: Uint8Array, topClasses: number) {
  const header = readIfcHeader(bytes)
  const rawSchema = m.schema() ?? header?.schema[0] ?? null
  const names = (code: number) => m.ids(code).map((id) => { const r = m.record(id, 0); return str(r, 'Name') ?? str(r, 'LongName') ?? `#${id}` })
  const units = projectUnits(m)

  // Georeference: IfcMapConversion (IFC4+), else the site's lat/lon.
  let georeference: Record<string, unknown> | null = null
  const mc = m.typeCode('IFCMAPCONVERSION')
  const conv = mc ? m.ids(mc)[0] : undefined
  if (conv) {
    const r = m.record(conv, 2)
    const crs = first(r, 'TargetCRS')
    georeference = {
      kind: 'IfcMapConversion', crs: str(crs, 'Name'), eastings: num(r, 'Eastings'), northings: num(r, 'Northings'),
      orthogonalHeight: num(r, 'OrthogonalHeight'), xAxisAbscissa: num(r, 'XAxisAbscissa'), xAxisOrdinate: num(r, 'XAxisOrdinate'), scale: num(r, 'Scale'),
    }
  }
  const siteId = m.ids(IFCSITE)[0]
  if (siteId) {
    const s = m.record(siteId, 0)
    const lat = compoundAngle(val(s, 'RefLatitude')), lon = compoundAngle(val(s, 'RefLongitude'))
    if (lat !== null && lon !== null) {
      const site = { latitude: lat, longitude: lon, elevation: num(s, 'RefElevation') }
      georeference = georeference ? { ...georeference, site } : { kind: 'IfcSite', ...site }
    }
  }

  const elements = m.elementIds()
  const perStorey = new Map<number, number>()
  const perClass = new Map<string, number>()
  for (const id of elements) {
    const s = m.storeyOf(id)
    if (s !== null) perStorey.set(s, (perStorey.get(s) ?? 0) + 1)
    const c = m.className(id)
    perClass.set(c, (perClass.get(c) ?? 0) + 1)
  }
  const storeys = m.ids(IFCBUILDINGSTOREY).map((id) => {
    const r = m.record(id, 0)
    return { name: str(r, 'Name') ?? `#${id}`, elevation: num(r, 'Elevation'), elements: perStorey.get(id) ?? 0 }
  }).sort((a, b) => (a.elevation ?? 0) - (b.elevation ?? 0))
  const classes = [...perClass].sort((a, b) => b[1] - a[1])

  return {
    schema: rawSchema ? normalizeIfcSchema(rawSchema) : null,
    header: header?.name ? {
      application: header.name.originatingSystem || header.name.preprocessorVersion || null,
      author: header.name.author.filter(Boolean).join(', ') || null,
      organization: header.name.organization.filter(Boolean).join(', ') || null,
      date: header.name.timestamp || null,
      fileName: header.name.name || null,
      viewDefinition: header.description.join(' ') || null,
    } : null,
    project: names(IFCPROJECT)[0] ?? null,
    sites: names(IFCSITE),
    buildings: names(IFCBUILDING),
    units,
    georeference,
    storeys,
    elements: elements.length,
    entityLines: m.totalLines(),
    topClasses: classes.slice(0, topClasses).map(([ifcClass, count]) => ({ ifcClass, count })),
    otherClasses: Math.max(0, classes.length - topClasses),
    fileSizeBytes: bytes.byteLength,
  }
}

// ── query_elements ────────────────────────────────────────────────────────────

export interface ElementQuery {
  ifcClass?: string
  guids?: string[]
  storey?: string
  nameContains?: string
  offset: number
  limit: number
  includeProperties: boolean
}

/** IfcBeam matches IFCBEAM and its …STANDARDCASE twin. */
const classMatch = (want: string) => { const w = want.toUpperCase(); return (c: string) => c === w || c === `${w}STANDARDCASE` }

export function queryElements(m: OpenModel, q: ElementQuery) {
  const isClass = q.ifcClass ? classMatch(q.ifcClass) : null
  const guids = q.guids?.length ? new Set(q.guids) : null
  const storeyWant = q.storey?.toLowerCase()
  const nameWant = q.nameContains?.toLowerCase()
  const storeyName = new Map<number, string | null>()
  let total = 0
  const pageIds: number[] = []
  for (const id of m.elementIds()) {
    if (isClass && !isClass(m.className(id))) continue
    if (guids || nameWant) {
      const l = m.record(id, 0)
      if (guids && !guids.has(str(l, 'GlobalId') ?? '')) continue
      if (nameWant && !(str(l, 'Name') ?? '').toLowerCase().includes(nameWant)) continue
    }
    if (storeyWant) {
      const s = m.storeyOf(id)
      if (s === null) continue
      if (!storeyName.has(s)) storeyName.set(s, str(m.record(s, 0), 'Name'))
      if ((storeyName.get(s) ?? '').toLowerCase() !== storeyWant) continue
    }
    if (total >= q.offset && pageIds.length < q.limit) pageIds.push(id)
    total++
  }
  const units = q.includeProperties ? projectUnits(m) : {}
  const page = pageIds.map((id) => {
    const raw = m.elementRecord(id)
    if (!raw) return { expressId: id, unreadable: true }
    const d = parseItemData(raw, units)
    return {
      expressId: id, globalId: d.globalId, ifcClass: m.className(id), name: d.name, objectType: d.objectType, tag: d.tag,
      typeName: d.typeName, typeClass: d.typeClass, storey: d.storey,
      ...(q.includeProperties ? {
        materials: d.materials.map((x) => x.name),
        propertySets: compactSets(d.effectivePropertySets),
        quantities: Object.fromEntries(d.quantitySets.map((s) => [s.name, Object.fromEntries(s.quantities.map((x) => [x.name, x.unit ? `${x.value} ${x.unit}` : x.value]))])),
      } : {}),
    }
  })
  return { total, offset: q.offset, returned: page.length, nextOffset: q.offset + page.length < total ? q.offset + page.length : null, elements: page }
}

function compactSets(sets: IFCItemData['effectivePropertySets']) {
  return Object.fromEntries(sets.map((s) => [s.name, Object.fromEntries(s.properties.map((p) => [p.name, p.unit && p.value !== null ? `${p.value} ${p.unit}` : p.value]))]))
}

// ── steel_takeoff ─────────────────────────────────────────────────────────────

export const GEOMETRY_TEXT_MAX = 200 * 1024 * 1024
const STEEL = /^IFC(BEAM|COLUMN|MEMBER|PLATE|MECHANICALFASTENER)(STANDARDCASE)?$/

export function steelTakeoff(m: OpenModel, bytes: Uint8Array) {
  const units = projectUnits(m)
  let geo = new Map<number, { profile: string | null; length: number | null; area: number | null }>()
  // The geometry fallback reads the whole STEP text: skipped on very large files.
  let geometryFallback = false
  if (bytes.byteLength <= GEOMETRY_TEXT_MAX) {
    try { geo = geometryFromStep(new TextDecoder().decode(bytes)); geometryFallback = true } catch { /* fallback unavailable */ }
  }
  const parts = []
  let assemblies = 0
  for (const id of m.elementIds()) {
    const cls = m.className(id)
    if (cls === 'IFCELEMENTASSEMBLY') { assemblies++; continue }
    if (!STEEL.test(cls)) continue
    const raw = m.elementRecord(id)
    if (!raw) continue
    const g = geo.get(id)
    parts.push(extractSteelPart(parseItemData(raw, units), units, { geometryProfile: g?.profile, geometryLength: g?.length, geometryArea: g?.area }))
  }
  // Fasteners and assemblies may also be aggregated outside the spatial tree.
  const rows = groupByProfile(parts)
  const totals = rows.reduce((t, r) => ({ parts: t.parts + r.count, lengthM: t.lengthM + r.totalLength, weightKg: t.weightKg + r.totalWeight, missingWeight: t.missingWeight + r.missingWeight }), { parts: 0, lengthM: 0, weightKg: 0, missingWeight: 0 })
  const sources: Record<string, number | boolean> = { geometryFallback }
  for (const p of parts) sources[`weight:${p.weightSource}`] = ((sources[`weight:${p.weightSource}`] as number | undefined) ?? 0) + 1
  return {
    rows: rows.map((r) => ({ profile: profileLabel(r.profile), ifcClass: r.ifcClass, count: r.count, totalLengthM: round(r.totalLength), totalWeightKg: round(r.totalWeight, 1), missingWeight: r.missingWeight, materials: r.materials })),
    totals: { parts: totals.parts, lengthM: round(totals.lengthM), weightKg: round(totals.weightKg, 1), tonnes: round(totals.weightKg / 1000, 3), missingWeight: totals.missingWeight, assemblies },
    sources,
    rawRows: rows,
  }
}

const profileLabel = (p: string) => (p === NO_PROFILE ? '(no profile)' : p)

/** A CSV cell, quoted when needed; text that a spreadsheet would run as a formula is defused. */
export function csvCell(v: unknown): string {
  if (v === null || v === undefined) return ''
  let s = typeof v === 'number' ? String(v) : String(v)
  if (typeof v !== 'number' && /^[=+\-@\t\r\n\uFF1D\uFF0B\uFF0D\uFF20]/.test(s.trimStart())) s = `'${s}`
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

const csv = (rows: unknown[][]) => rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'

export function steelRowsCsv(rows: SteelTakeoffRow[]): string {
  return csv([
    ['Profile', 'Class', 'Count', 'Length_m', 'Weight_kg', 'Material', 'MissingWeight'],
    ...rows.map((r) => [profileLabel(r.profile), r.ifcClass ?? '', r.count, round(r.totalLength), round(r.totalWeight, 1), r.materials.join(' | '), r.missingWeight]),
  ])
}

export function issuesCsv(issues: ValidationIssue[]): string {
  return csv([
    ['RuleId', 'Severity', 'IfcClass', 'ExpressId', 'GlobalId', 'ElementName', 'Message', 'Path'],
    ...issues.map((i) => [i.ruleId, i.severity, i.ifcClass, i.expressId, i.globalId ?? '', i.elementName, i.message, (i.path ?? []).join(' / ')]),
  ])
}
