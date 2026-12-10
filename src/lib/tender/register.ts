// ─── Tender Compliance: register file and sanitising (TC-1) ──────────────────
// A register arrives from outside (a .register.json someone sent): everything
// goes through sanitizeRegister. Unknown methods, bad rules and bad checks are
// dropped and reported, never silently kept.

import { isValidRule } from '../eir/eir-schema'
import { sanitizeGateChecks } from '../quality-gate/portable'
import { deriveStatus } from './status'
import {
  REGISTER_FORMAT, REGISTER_VERSION,
  type Evidence, type RequirementCategory, type RequirementRecord, type RequirementRegister,
  type SourceDoc, type StatusOverride, type VerificationMethod,
} from './types'

const CATEGORIES: RequirementCategory[] = ['model_data', 'naming', 'quality', 'coordination', 'delivery', 'document', 'other']
const MAX_RECORDS = 2000
const str = (v: unknown, max: number): string | undefined =>
  typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined
const iso = (v: unknown): string | undefined =>
  typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : undefined

export function newRegister(title: string, now: Date = new Date()): RequirementRegister {
  return {
    format: REGISTER_FORMAT, version: REGISTER_VERSION,
    id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `reg-${now.getTime()}`,
    title: title.trim().slice(0, 160) || 'Requirements', sources: [], records: [], updatedAt: now.toISOString(),
  }
}

/** Next free id in the R-001 series. */
export function nextRecordId(reg: Pick<RequirementRegister, 'records'>): string {
  let max = 0
  for (const r of reg.records) { const m = /^R-(\d+)$/.exec(r.id); if (m) max = Math.max(max, Number(m[1])) }
  return `R-${String(max + 1).padStart(3, '0')}`
}

/** Record ids are used as IDS name prefixes and gate check ids: keep them short and plain. */
export function isValidRecordId(id: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/.test(id)
}

function sanitizeMethod(raw: unknown): VerificationMethod | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  switch (o.kind) {
    case 'ids': return isValidRule(o.rule) ? { kind: 'ids', rule: o.rule } : null
    case 'gate': { const c = sanitizeGateChecks([o.check]); return c ? { kind: 'gate', check: c[0] } : null }
    case 'naming': case 'manual': case 'document': return { kind: o.kind }
    default: return null
  }
}

function sanitizeEvidence(raw: unknown): Evidence | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const at = iso(o.at)
  if (!at || !['ids', 'naming', 'gate', 'signoff'].includes(o.kind as string)) return null
  const passed = o.passed === true || o.passed === false ? o.passed : null
  const e: Evidence = { at, kind: o.kind as Evidence['kind'], passed }
  const fileName = str(o.fileName, 260); if (fileName) e.fileName = fileName
  if (typeof o.fileSha256 === 'string' && /^[0-9a-f]{64}$/.test(o.fileSha256)) e.fileSha256 = o.fileSha256
  const modelKey = str(o.modelKey, 260); if (modelKey) e.modelKey = modelKey
  if (typeof o.gateFingerprint === 'string' && /^[0-9a-f]{64}$/.test(o.gateFingerprint)) e.gateFingerprint = o.gateFingerprint
  if (Array.isArray(o.failing)) {
    const ids = o.failing.filter((g): g is string => typeof g === 'string' && /^[0-9A-Za-z_$]{22}$/.test(g)).slice(0, 500)
    if (ids.length) e.failing = ids
  }
  const detail = str(o.detail, 500); if (detail) e.detail = detail
  const by = str(o.by, 80); if (by) e.by = by
  return e
}

function sanitizeOverride(raw: unknown): StatusOverride | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const o = raw as Record<string, unknown>
  const reason = str(o.reason, 500), at = iso(o.at)
  if ((o.status !== 'waived' && o.status !== 'not_applicable') || !reason || !at) return undefined
  const by = str(o.by, 80)
  return { status: o.status, reason, at, ...(by ? { by } : {}) }
}

export interface SanitizeReport { register: RequirementRegister; dropped: Array<{ index: number; reason: string }> }

export function sanitizeRegister(raw: unknown): SanitizeReport | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  if (o.format !== REGISTER_FORMAT || o.version !== REGISTER_VERSION) return null
  const dropped: SanitizeReport['dropped'] = []
  const sources: SourceDoc[] = []
  for (const s of Array.isArray(o.sources) ? o.sources.slice(0, 200) : []) {
    const so = s as Record<string, unknown> | null
    const id = str(so?.id, 64), name = str(so?.name, 260)
    if (!id || !name || sources.some((x) => x.id === id)) continue
    const doc: SourceDoc = { id, name }
    if (typeof so!.sha256 === 'string' && /^[0-9a-f]{64}$/.test(so!.sha256)) doc.sha256 = so!.sha256
    const rev = str(so!.revision, 40); if (rev) doc.revision = rev
    sources.push(doc)
  }
  const records: RequirementRecord[] = []
  const ids = new Set<string>()
  const list = Array.isArray(o.records) ? o.records : []
  list.slice(0, MAX_RECORDS).forEach((x, index) => {
    const r = x as Record<string, unknown> | null
    const id = typeof r?.id === 'string' ? r.id.trim() : ''
    if (!isValidRecordId(id) || ids.has(id)) { dropped.push({ index, reason: 'id' }); return }
    // A record being written may still have no text: kept, so a reload never loses it.
    const text = str(r!.text, 2000) ?? ''
    const method = sanitizeMethod(r!.method)
    if (!method) { dropped.push({ index, reason: 'method' }); return }
    const rec: RequirementRecord = {
      id, text, method,
      category: CATEGORIES.includes(r!.category as RequirementCategory) ? (r!.category as RequirementCategory) : 'other',
      origin: r!.origin === 'proposed' || r!.origin === 'imported' ? r!.origin : 'manual',
      evidence: (Array.isArray(r!.evidence) ? r!.evidence.slice(0, 500) : []).map(sanitizeEvidence).filter((e): e is Evidence => !!e),
      status: 'open',
    }
    const ref = str(r!.ref, 40); if (ref) rec.ref = ref
    const owner = str(r!.owner, 80); if (owner) rec.owner = owner
    const due = str(r!.due, 40); if (due) rec.due = due
    const src = r!.source as Record<string, unknown> | undefined
    const doc = str(src?.doc, 64)
    if (doc && sources.some((s) => s.id === doc)) {
      rec.source = { doc }
      if (typeof src!.page === 'number' && Number.isInteger(src!.page) && src!.page > 0 && src!.page < 100_000) rec.source.page = src!.page
      const quote = str(src!.quote, 400); if (quote) rec.source.quote = quote
    }
    const ov = sanitizeOverride(r!.override); if (ov) rec.override = ov
    rec.status = deriveStatus(rec)
    ids.add(id)
    records.push(rec)
  })
  const register: RequirementRegister = {
    format: REGISTER_FORMAT, version: REGISTER_VERSION,
    id: str(o.id, 64) ?? newRegister('').id,
    title: str(o.title, 160) ?? 'Requirements',
    sources, records,
    updatedAt: iso(o.updatedAt) ?? new Date().toISOString(),
  }
  return { register, dropped }
}

export function registerToJson(reg: RequirementRegister): string {
  return JSON.stringify(reg, null, 2) + '\n'
}

export function parseRegisterJson(text: string): SanitizeReport | null {
  try { return sanitizeRegister(JSON.parse(text)) } catch { return null }
}
