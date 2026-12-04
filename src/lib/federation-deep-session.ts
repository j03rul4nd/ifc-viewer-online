// ─── Coordination check + clash run → manifest sections ─────────────────────
// Pure glue from in-memory state to the optional manifest sections saved in a
// .ifcfed.json (summary per model, alignment, clash). Model references are
// session model ids; buildManifest maps them to refIds.

import type { ScanFacts } from './federation-scan'
import { georefStatus, type PairDiagnosis, type AlignMethod, type SceneVec } from './federation-alignment'
import type { ManifestAlignment, ManifestClash, ModelSummary, Vec3 } from './federation-manifest'
import { MAX_MANIFEST_CLASHES } from './federation-manifest'
import type { ClashMatrix, ClashRecord, ClashResult } from './clash/model'

export function summaryFromScan(facts: ScanFacts | null, score?: number | null): ModelSummary {
  const s: ModelSummary = {}
  if (facts) {
    if (facts.unitName) s.unit = facts.unitName
    if (facts.app) s.app = facts.app.slice(0, 120)
    if (facts.organization) s.organization = facts.organization.slice(0, 120)
    s.elements = facts.elements
    s.storeys = facts.storeys.length
    s.georef = georefStatus(facts)
    if (facts.mapConversion?.crs) s.crs = facts.mapConversion.crs.slice(0, 60)
  }
  if (typeof score === 'number' && Number.isFinite(score)) s.score = Math.round(score)
  return s
}

const v3 = (v: SceneVec): Vec3 => [v.x, v.y, v.z]

export function alignmentSection(
  diagnoses: PairDiagnosis[], checkedAt: string | null, referenceId: string | null,
  applied: Array<{ modelId: string; against: string; method: AlignMethod; offset: SceneVec; at: string }>,
): ManifestAlignment | undefined {
  if (!checkedAt && applied.length === 0) return undefined
  return {
    checkedAt: checkedAt ?? new Date().toISOString(),
    ...(referenceId ? { referenceId } : {}),
    issues: diagnoses.flatMap((d) => d.issues.map((i) => ({ a: d.a, b: d.b, code: i.code, severity: i.severity, ...(i.value !== undefined ? { value: i.value } : {}) }))),
    applied: applied.map((a) => ({ refId: a.modelId, against: a.against, method: a.method, offset: v3(a.offset), at: a.at })),
  }
}

/** Distinct (model, model) pairs the clashes span. */
export function clashPairs(results: ClashResult[]): number {
  const s = new Set<string>()
  for (const r of results) s.add([r.a.modelId, r.b.modelId].sort().join('|'))
  return s.size
}

export function clashSection(
  results: ClashResult[], records: Record<string, ClashRecord>, matrix: ClashMatrix | null,
  run: { elements: number; ms: number; at: string } | null,
): ManifestClash | undefined {
  if (!run) return undefined
  const kept = results.slice(0, MAX_MANIFEST_CLASHES)
  const recs: ManifestClash['records'] = {}
  for (const r of kept) {
    const x = records[r.key]
    if (!x) continue
    const o: ManifestClash['records'][string] = { status: x.status, firstSeen: x.firstSeen, lastSeen: x.lastSeen }
    if (x.note) o.note = x.note
    if (x.assignee) o.assignee = x.assignee
    if (x.due) o.due = x.due
    if (x.updatedAt) o.updatedAt = x.updatedAt
    recs[r.key] = o
  }
  const side = (e: ClashResult['a']) => ({ refId: e.modelId, category: e.category, ...(e.guid ? { guid: e.guid } : {}), ...(e.storey ? { storey: e.storey } : {}), ...(e.name ? { name: e.name } : {}) })
  const r3 = (n: number) => Math.round(n * 1000) / 1000
  return {
    at: run.at,
    ...(matrix ? { matrix } : {}),
    stats: { elements: run.elements, clashes: results.length, ms: Math.round(run.ms), pairs: clashPairs(results) },
    results: kept.map((r) => ({
      key: r.key, test: r.test, kind: r.kind, distance: r3(r.distance), depth: r3(r.depth),
      point: [r3(r.point[0]), r3(r.point[1]), r3(r.point[2])] as Vec3, a: side(r.a), b: side(r.b),
    })),
    records: recs,
    ...(results.length > kept.length ? { truncated: true } : {}),
  }
}

/** Decisions saved in a manifest, back as clash records (status checked). */
export function recordsFromManifest(clash: ManifestClash | undefined): Record<string, ClashRecord> {
  const out: Record<string, ClashRecord> = {}
  if (!clash) return out
  const ok = new Set(['new', 'active', 'resolved', 'approved'])
  for (const [k, r] of Object.entries(clash.records)) {
    if (!ok.has(r.status)) continue
    const rec: ClashRecord = { status: r.status as ClashRecord['status'], firstSeen: r.firstSeen ?? clash.at, lastSeen: r.lastSeen ?? clash.at }
    if (r.note) rec.note = String(r.note).slice(0, 2000)
    if (r.assignee) rec.assignee = String(r.assignee).slice(0, 200)
    if (r.due) rec.due = String(r.due).slice(0, 40)
    rec.updatedAt = r.updatedAt ?? clash.at
    out[k] = rec
  }
  return out
}

/** One CSV row per clash; RFC 4180 quoting, formula-injection safe. */
export function clashesToCsv(results: ClashResult[], records: Record<string, ClashRecord>, testName: (id: string) => string): string {
  const q = (v: unknown): string => {
    let s = v === undefined || v === null ? '' : String(v)
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
    return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const head = ['key', 'test', 'kind', 'status', 'overlap_mm', 'gap_mm', 'storey', 'a_file', 'a_class', 'a_guid', 'a_name', 'b_file', 'b_class', 'b_guid', 'b_name', 'x', 'y', 'z', 'assignee', 'due', 'note']
  const rows = results.map((r) => {
    const rec = records[r.key]
    return [
      r.key, testName(r.test), r.kind, rec?.status ?? 'new',
      Math.round(r.depth * 1000), Math.round(r.distance * 1000), r.a.storey || r.b.storey,
      r.a.fileName, r.a.category, r.a.guid, r.a.name, r.b.fileName, r.b.category, r.b.guid, r.b.name,
      r.point[0].toFixed(3), r.point[1].toFixed(3), r.point[2].toFixed(3),
      rec?.assignee, rec?.due, rec?.note,
    ].map(q).join(',')
  })
  return [head.join(','), ...rows].join('\r\n') + '\r\n'
}
