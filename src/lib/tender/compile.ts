// ─── Tender Compliance: register → delivery package (TC-1) ───────────────────
// Verifiable records compile into the package the supplier already opens
// (`#r=` link / package JSON). No new format on the supplier's side.
//
//   ids    → one EIR profile → IDS (existing compiler + writer). The spec name
//            starts with "[<record id>] ", which is how results map back: the
//            identifier already carries the EIR severity, and the supplier sees
//            which requirement a failure belongs to.
//   naming → the package naming rule (given by the caller: one per package).
//   gate   → a check of the package gate, check id = record id. A min_score
//            check also sets the package minimum, so the score is measured.
//   manual / document → stay in the register only.
// Proposed records never compile.

import { compileEirToIds, defaultRuleName } from '../eir/eir-compiler'
import type { EirProfile, EirRule } from '../eir/eir-types'
import { writeIds } from '../ids/ids-writer'
import type { NamingRule } from '../requirements/iso-naming'
import { REQUIREMENTS_LINK_VERSION, type RequirementsPayload } from '../requirements/requirements-link'
import type { GateCheck } from '../quality-gate/gate'
import type { RequirementRegister } from './types'

export type CompiledTarget = 'ids' | 'naming' | 'gate'
export type SkipReason = 'proposed' | 'not_compiled' | 'ignored_severity' | 'no_naming_rule' | 'overridden'

export interface CompileOptions {
  /** Package title; defaults to the register title. */
  title?: string
  issuer?: string
  /** Naming rule the `naming` records point at. */
  naming?: NamingRule
}

export interface CompileResult {
  /** null when nothing in the register compiles. */
  payload: RequirementsPayload | null
  compiled: Map<string, CompiledTarget>
  skipped: Array<{ id: string; reason: SkipReason }>
}

const PREFIX = /^\[([A-Za-z0-9][A-Za-z0-9._-]{0,31})\] /

/** "[R-014] Doors have FireRating" → "R-014". */
export function recordIdFromSpecName(name: string): string | null {
  return PREFIX.exec(name)?.[1] ?? null
}

export function compileRegister(reg: RequirementRegister, opts: CompileOptions = {}): CompileResult {
  const compiled = new Map<string, CompiledTarget>()
  const skipped: CompileResult['skipped'] = []
  const rules: EirRule[] = []
  const checks: GateCheck[] = []
  let naming = false

  for (const r of reg.records) {
    if (r.origin === 'proposed') { skipped.push({ id: r.id, reason: 'proposed' }); continue }
    // A requirement waived or not applicable is not asked of the supplier.
    if (r.override) { skipped.push({ id: r.id, reason: 'overridden' }); continue }
    const m = r.method
    switch (m.kind) {
      case 'ids':
        if (m.rule.severity === 'ignored') { skipped.push({ id: r.id, reason: 'ignored_severity' }); break }
        rules.push({ ...m.rule, id: r.id, message: `[${r.id}] ${m.rule.message ?? defaultRuleName(m.rule)}` })
        compiled.set(r.id, 'ids')
        break
      case 'naming':
        if (!opts.naming) { skipped.push({ id: r.id, reason: 'no_naming_rule' }); break }
        naming = true
        compiled.set(r.id, 'naming')
        break
      case 'gate':
        checks.push({ ...m.check, id: r.id })
        compiled.set(r.id, 'gate')
        break
      default:
        skipped.push({ id: r.id, reason: 'not_compiled' })
    }
  }

  const title = (opts.title ?? reg.title).trim().slice(0, 120) || 'Requirements'
  const payload: RequirementsPayload = { v: REQUIREMENTS_LINK_VERSION, t: title }
  if (opts.issuer?.trim()) payload.i = opts.issuer.trim().slice(0, 80)
  if (rules.length) {
    const profile: EirProfile = { id: reg.id, name: reg.title, version: 1, rules }
    payload.x = writeIds(compileEirToIds(profile), { title: reg.title })
    payload.xn = `${reg.title}.ids`.slice(0, 120)
  }
  if (naming && opts.naming) payload.n = opts.naming
  if (checks.length) {
    // The score is only measured when the package asks for one: take the strictest minimum.
    const mins = checks.flatMap((c) => (c.kind === 'min_score' ? [c.min] : []))
    if (mins.length) payload.s = Math.max(...mins)
    payload.g = { nm: reg.title.slice(0, 80), c: checks }
  }
  const usable = typeof payload.s === 'number' || typeof payload.x === 'string' || !!payload.n || !!payload.g
  return { payload: usable ? payload : null, compiled, skipped }
}
