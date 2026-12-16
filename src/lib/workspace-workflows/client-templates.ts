// ─── Client templates ────────────────────────────────────────────────────────
// What a studio agrees with one client, bundled so the next project for that
// client (or a similar one) starts in minutes: the requirement register (its
// IDS rules included), the quality-gate checks, a checklist and the workflow.
// Built from what the user brings (IDS, EIR PDF, Excel/CSV list, an earlier
// template); duplicated, compared and pasted part by part between clients.
// Pure functions; the tender importers do the reading.

import { recordsFromIds } from '../tender/import'
import { extractClauses, recordsFromClauses } from '../tender/clauses'
import { recordsFromSheet } from '../tender/sheet'
import { newRegister, sanitizeRegister } from '../tender/register'
import type { RequirementRecord, RequirementRegister } from '../tender/types'
import { defaultPolicy, type GateCheck } from '../quality-gate/gate'
import { sanitizeGateChecks } from '../quality-gate/portable'
import type { WorkflowStep, WorkflowTemplate } from './templates'

export const CLIENT_TEMPLATE_FORMAT = 'ifc-client-template'

export type SourceKind = 'ids' | 'pdf' | 'sheet' | 'template'

export interface ClientChecklistItem { text: string; assignee?: string }

export interface ClientTemplate {
  format: typeof CLIENT_TEMPLATE_FORMAT
  id: string
  name: string
  client: string
  /** Register records as agreed: no evidence, status open. IDS rules travel inside them. */
  records: RequirementRecord[]
  gate: GateCheck[]
  checklist: ClientChecklistItem[]
  steps: WorkflowStep[]
  sources: SourceKind[]
  /** Template this one was duplicated from. */
  from?: string
  updatedAt: string
}

export interface TemplateInputs {
  ids?: { xml: string; name: string }[]
  pdf?: { pages: string[]; name: string }[]
  sheet?: { rows: string[][]; name: string }[]
  base?: ClientTemplate
}

let seq = 0
const newId = () => `ct-${Date.now().toString(36)}${(seq++).toString(36)}`

/** A record as it travels between projects: same wording and rule, no evidence. */
function clean(r: RequirementRecord): RequirementRecord {
  const { override: _o, ...rest } = r
  return { ...rest, status: 'open', evidence: [] }
}

/** Register records from everything the user brought; reports what could not be read. */
export function recordsFromInputs(inp: TemplateInputs, now = new Date()): { records: RequirementRecord[]; sources: SourceKind[]; warnings: string[] } {
  let reg: RequirementRegister = newRegister('', now)
  if (inp.base) reg = { ...reg, records: inp.base.records.map(clean) }
  const sources = new Set<SourceKind>(inp.base ? ['template'] : [])
  const warnings: string[] = []
  for (const f of inp.ids ?? []) {
    const r = recordsFromIds(reg, f.xml, f.name)
    if (!r) { warnings.push(f.name); continue }
    reg = r.register; sources.add('ids')
  }
  for (const f of inp.pdf ?? []) {
    const c = extractClauses(f.pages)
    if (c.length === 0) { warnings.push(f.name); continue }
    reg = recordsFromClauses(reg, c, f.name); sources.add('pdf')
  }
  for (const f of inp.sheet ?? []) {
    const r = recordsFromSheet(reg, f.rows, f.name)
    if (!r || r.added === 0) { warnings.push(f.name); continue }
    reg = r.register; sources.add('sheet')
  }
  return { records: reg.records.map(clean), sources: [...sources], warnings }
}

const hasIds = (recs: RequirementRecord[]) => recs.some((r) => r.method.kind === 'ids')

/** Gate checks that follow from the requirements: a score floor, plus the IDS when there is one. */
export function proposeGate(records: RequirementRecord[], base?: GateCheck[]): GateCheck[] {
  if (base?.length) return base.map((c) => ({ ...c }))
  const checks: GateCheck[] = defaultPolicy('client').checks.filter((c) => c.kind !== 'ids_pass')
  if (hasIds(records)) checks.push({ id: 'ids', kind: 'ids_pass', severity: 'blocking' })
  return checks
}

const D = { kind: 'url', href: '/delivery/' } as const

/**
 * The workflow for a new project from what was brought: one step per kind of
 * source to review, then gate, check, decide, client update. English text,
 * translated where shown (same catalogue rule as templates.ts).
 */
export function proposeSteps(sources: SourceKind[], records: RequirementRecord[]): WorkflowStep[] {
  const steps: WorkflowStep[] = []
  if (sources.includes('template')) steps.push({ id: 'reuse', title: 'Check what carries over from the earlier project', body: 'Requirements, gate and checklist came from the template. Drop what does not apply to this client.', label: 'Review the register', target: D, signal: 'register-saved' })
  if (sources.includes('ids')) steps.push({ id: 'ids', title: 'Confirm the rules from the client’s IDS', body: 'Each IDS specification is a requirement checked on every model.', label: 'Review the register', target: D, signal: 'register-saved' })
  if (sources.includes('pdf')) steps.push({ id: 'pdf', title: 'Review the clauses found in the EIR', body: 'Accept, edit or drop each one until nothing is left to review.', label: 'Review the register', target: D, signal: 'register-reviewed' })
  if (sources.includes('sheet')) steps.push({ id: 'sheet', title: 'Check the requirement list from Excel', body: 'Owners and due dates came from the sheet. Fill in what is missing.', label: 'Review the register', target: D, signal: 'register-reviewed' })
  if (steps.length === 0) steps.push({ id: 'import', title: 'Bring in the tender documents', body: 'PDF, Excel or IDS. The requirements are proposed for you to review.', label: 'Import the documents', target: D, signal: 'register-saved' })
  steps.push(
    { id: 'gate', title: hasIds(records) ? 'Use the register in the quality gate' : 'Set the quality gate for the package', body: 'Minimum score, profile and naming rules the delivery must pass.', label: 'Open the quality gate', target: D, signal: 'gate-policy-saved' },
    { id: 'check', title: 'Check the delivered models', body: 'Drop the files in. Nothing is uploaded; the check runs in this browser.', label: 'Check the models', target: D },
    { id: 'decide', title: 'Accept or reject the delivery', body: 'Record the decision so the supplier knows where they stand.', label: 'Record the decision', target: D, signal: 'delivery-decided' },
    { id: 'issues', title: 'Send the failures back as issues', body: 'Each failure as a BCF issue with the rule and the element.', label: 'Open issues', target: { kind: 'section', section: 'issues' } },
    { id: 'send', title: 'Send the update to the client', body: 'Score, accepted models and closed issues in one message.', label: 'Write the update', target: { kind: 'section', section: 'mail' } },
  )
  return steps
}

export function proposeChecklist(records: RequirementRecord[]): ClientChecklistItem[] {
  const owned = records.filter((r) => r.owner).slice(0, 10).map((r) => ({ text: r.text.slice(0, 160), assignee: r.owner }))
  return owned.length ? owned : [{ text: 'Kick-off: agree the delivery dates with the client' }, { text: 'Send the requirements to every supplier' }]
}

/** The whole proposal in one go: what the user sees before saving. */
export function buildClientTemplate(name: string, client: string, inp: TemplateInputs, now = new Date(), id = newId()): { template: ClientTemplate; warnings: string[] } {
  const { records, sources, warnings } = recordsFromInputs(inp, now)
  const b = inp.base
  return {
    warnings,
    template: {
      format: CLIENT_TEMPLATE_FORMAT, id, name: name.trim() || client.trim() || 'Client template', client: client.trim(),
      records, gate: proposeGate(records, b?.gate), checklist: b?.checklist.map((c) => ({ ...c })) ?? proposeChecklist(records),
      steps: proposeSteps(sources, records), sources, ...(b ? { from: b.id } : {}), updatedAt: now.toISOString(),
    },
  }
}

/** Copy for another client or project; the original is untouched. */
export function duplicateTemplate(t: ClientTemplate, client: string, name?: string, now = new Date(), id = newId()): ClientTemplate {
  return { ...structuredClone(t), id, client: client.trim(), name: (name ?? '').trim() || `${t.name} · ${client.trim()}`, from: t.id, updatedAt: now.toISOString() }
}

/** The runnable workflow of a template. */
export function workflowOf(t: ClientTemplate): WorkflowTemplate {
  return { id: `client-${t.id}`, title: t.name, summary: t.client, builtIn: false, steps: t.steps.map((s) => ({ ...s })) }
}

/** A register ready for /delivery/ from the template's records (all accepted, as agreed with the client). */
export function registerOf(t: ClientTemplate, title: string, now = new Date()): RequirementRegister {
  const reg = newRegister(title, now)
  const recs: RequirementRecord[] = t.records.map((r) => ({ ...clean(r), origin: r.origin === 'proposed' ? 'proposed' : 'imported' }))
  // Gate checks travel as gate records: "Use in package" in /delivery/ compiles them into the gate.
  const have = new Set(recs.flatMap((r) => (r.method.kind === 'gate' ? [gateKey(r.method.check)] : [])))
  for (const c of t.gate) {
    if (have.has(gateKey(c))) continue
    recs.push({ id: '', text: gateText(c), category: 'quality', method: { kind: 'gate', check: { ...c } }, status: 'open', evidence: [], origin: 'imported' })
  }
  return { ...reg, sources: [...new Set(recs.flatMap((r) => (r.source ? [r.source.doc] : [])))].map((d) => ({ id: d, name: d })), records: renumber(recs) }
}

/** Plain-language wording of a gate check (English; translated where shown). */
export function gateText(c: GateCheck): string {
  switch (c.kind) {
    case 'min_score': return `Health Score of at least ${c.min}`
    case 'ids_pass': return 'Every IDS requirement passes'
    case 'naming': return 'File names follow the naming convention'
    case 'clash_max': return `At most ${c.max} open clashes`
    case 'rule_max': return `${c.ruleId} fails at most ${c.max} times`
  }
}

// ── Compare and paste ────────────────────────────────────────────────────────

export type Part = 'records' | 'gate' | 'checklist' | 'steps'
export const PARTS: Part[] = ['records', 'gate', 'checklist', 'steps']

const recKey = (r: RequirementRecord) => (r.method.kind === 'ids' ? `ids:${JSON.stringify({ ...r.method.rule, id: undefined, message: undefined })}` : `txt:${r.text.trim().toLowerCase()}`)
const gateKey = (c: GateCheck) => (c.kind === 'rule_max' ? `rule_max:${c.ruleId}` : c.kind)
const keyOf = { records: recKey, gate: gateKey, checklist: (c: ClientChecklistItem) => c.text.trim().toLowerCase(), steps: (s: WorkflowStep) => s.id } as const
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const body = { records: (r: RequirementRecord) => ({ ...clean(r), id: '' }), gate: (c: GateCheck) => ({ ...c, id: '' }), checklist: (c: ClientChecklistItem) => c, steps: (s: WorkflowStep) => s }

export interface PartDiff { added: string[]; removed: string[]; changed: string[] }
export type TemplateDiff = Record<Part, PartDiff>

const label = { records: (r: RequirementRecord) => r.text, gate: (c: GateCheck) => gateText(c), checklist: (c: ClientChecklistItem) => c.text, steps: (s: WorkflowStep) => s.title }

/** What `other` has that `base` lacks (added), lacks that base has (removed), or has differently (changed). */
export function diffTemplates(base: ClientTemplate, other: ClientTemplate): TemplateDiff {
  const out = {} as TemplateDiff
  for (const p of PARTS) {
    const k = keyOf[p] as (x: unknown) => string, b = body[p] as (x: unknown) => unknown, l = label[p] as (x: unknown) => string
    const A = new Map((base[p] as unknown[]).map((x) => [k(x), x])), B = new Map((other[p] as unknown[]).map((x) => [k(x), x]))
    out[p] = {
      added: [...B].filter(([key]) => !A.has(key)).map(([, x]) => l(x)),
      removed: [...A].filter(([key]) => !B.has(key)).map(([, x]) => l(x)),
      changed: [...B].filter(([key, x]) => A.has(key) && !same(b(A.get(key)), b(x))).map(([, x]) => l(x)),
    }
  }
  return out
}

export const diffCount = (d: PartDiff) => d.added.length + d.removed.length + d.changed.length

/**
 * Pastes parts of `source` into `target`. 'replace' takes the source's part
 * as is; 'merge' keeps the target's and adds what only the source has
 * (records get fresh ids so the register stays consistent).
 */
export function pasteParts(target: ClientTemplate, source: ClientTemplate, parts: Part[], mode: 'merge' | 'replace' = 'merge', now = new Date()): ClientTemplate {
  const next = structuredClone(target)
  for (const p of parts) {
    if (mode === 'replace') { (next as unknown as Record<Part, unknown>)[p] = structuredClone(source[p]); continue }
    const k = keyOf[p] as (x: unknown) => string
    const have = new Set((next[p] as unknown[]).map(k))
    const extra = structuredClone((source[p] as unknown[]).filter((x) => !have.has(k(x))))
    ;(next as unknown as Record<Part, unknown[]>)[p] = [...(next[p] as unknown[]), ...extra]
  }
  next.records = renumber(next.records)
  next.updatedAt = now.toISOString()
  return next
}

function renumber(recs: RequirementRecord[]): RequirementRecord[] {
  return recs.map((r, i) => {
    const id = `R-${String(i + 1).padStart(3, '0')}`
    return { ...r, id, ...(r.method.kind === 'ids' ? { method: { ...r.method, rule: { ...r.method.rule, id } } } : {}) }
  })
}

// ── Clipboard / file ─────────────────────────────────────────────────────────

export function templateToText(t: ClientTemplate): string { return JSON.stringify(t, null, 2) }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '')

/** Untrusted text (clipboard, file) → a template with a fresh id, or null. */
export function parseTemplateText(text: string, now = new Date(), id = newId()): ClientTemplate | null {
  let v: unknown
  try { v = JSON.parse(text) } catch { return null }
  if (!isObj(v) || v.format !== CLIENT_TEMPLATE_FORMAT) return null
  return sanitizeTemplate({ ...v, id }, now)
}

export function sanitizeTemplate(v: unknown, now = new Date()): ClientTemplate | null {
  if (!isObj(v) || !str(v.id)) return null
  const raw = Array.isArray(v.records) ? v.records.slice(0, 2000) : []
  // Source documents travel by name; declare them so the sanitizer keeps the references.
  const docs = [...new Set(raw.map((r) => (isObj(r) && isObj(r.source) ? str(r.source.doc, 64) : '')).filter(Boolean))]
  const reg = { ...newRegister('', now), sources: docs.map((d) => ({ id: d, name: d })), records: raw }
  // The register's own sanitizer checks every record and rule.
  const records = sanitizeRegister(reg)?.register.records.map(clean) ?? []
  const steps = (Array.isArray(v.steps) ? v.steps : []).filter((s): s is WorkflowStep => isObj(s) && !!str(s.id) && !!str(s.title) && isObj(s.target)
    && ((s.target.kind === 'url' && typeof s.target.href === 'string' && s.target.href.startsWith('/')) || (s.target.kind === 'section' && typeof s.target.section === 'string')))
  const checklist = (Array.isArray(v.checklist) ? v.checklist : []).filter(isObj).map((c) => ({ text: str(c.text, 400), ...(str(c.assignee) ? { assignee: str(c.assignee) } : {}) })).filter((c) => c.text)
  const sources = (Array.isArray(v.sources) ? v.sources : []).filter((s): s is SourceKind => ['ids', 'pdf', 'sheet', 'template'].includes(s as string))
  return {
    format: CLIENT_TEMPLATE_FORMAT, id: str(v.id), name: str(v.name) || 'Client template', client: str(v.client),
    records, gate: sanitizeGateChecks(v.gate) ?? [], checklist, steps, sources,
    ...(str(v.from) ? { from: str(v.from) } : {}), updatedAt: str(v.updatedAt) || now.toISOString(),
  }
}
