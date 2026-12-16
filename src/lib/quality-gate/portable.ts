// ─── Quality Gate: a policy that travels ("house standard") ───────────────────
// No server: a gate policy moves as a file (export / import) or inside the
// delivery package itself (the `g` field of the link and the package JSON),
// so the subcontractor checks against the same gate the receiver will apply.
// Everything read from outside goes through sanitizeGateChecks.

import { GATE_POLICY_KIND, validatePolicy, type GateCheck, type GatePolicy, type GateSeverity } from './gate'

export const PORTABLE_GATE_FORMAT = 'ifc-quality-gate-policy-file'
const MAX_CHECKS = 20
const MAX_NAME = 80
const SEVERITIES: GateSeverity[] = ['blocking', 'observation', 'review']

/** Compact form carried in a package: name + checks. */
export interface PortableGate { nm?: string; c: GateCheck[] }

const int = (v: unknown, lo: number, hi: number): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : null

/** Untrusted → known check kinds only, clamped; null when nothing usable is left. */
export function sanitizeGateChecks(raw: unknown): GateCheck[] | null {
  if (!Array.isArray(raw)) return null
  const out: GateCheck[] = []
  const ids = new Set<string>()
  for (const r of raw.slice(0, MAX_CHECKS)) {
    if (!r || typeof r !== 'object') continue
    const o = r as Record<string, unknown>
    const id = typeof o.id === 'string' ? o.id.trim().slice(0, 40) : ''
    const severity = SEVERITIES.includes(o.severity as GateSeverity) ? (o.severity as GateSeverity) : null
    if (!id || ids.has(id) || !severity) continue
    let c: GateCheck | null = null
    switch (o.kind) {
      case 'min_score': { const min = int(o.min, 0, 100); if (min !== null) c = { id, kind: 'min_score', min, severity }; break }
      case 'ids_pass': c = { id, kind: 'ids_pass', severity }; break
      case 'naming': c = { id, kind: 'naming', severity }; break
      case 'rule_max': {
        const max = int(o.max, 0, 1_000_000)
        const ruleId = typeof o.ruleId === 'string' && /^[A-Z0-9_]{1,64}$/.test(o.ruleId) ? o.ruleId : null
        if (max !== null && ruleId) c = { id, kind: 'rule_max', ruleId, max, severity }
        break
      }
      case 'clash_max': { const max = int(o.max, 0, 1_000_000); if (max !== null) c = { id, kind: 'clash_max', max, severity }; break }
    }
    if (c) { out.push(c); ids.add(id) }
  }
  return out.length ? out : null
}

export function sanitizePortableGate(raw: unknown): PortableGate | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const c = sanitizeGateChecks(o.c)
  if (!c) return null
  const nm = typeof o.nm === 'string' && o.nm.trim() ? o.nm.trim().slice(0, MAX_NAME) : undefined
  return nm ? { nm, c } : { c }
}

export function gateToPortable(p: GatePolicy): PortableGate {
  return { nm: p.name, c: p.checks }
}

/** A policy built from a portable gate for package `pkg` (version 1; the store bumps on edit). */
export function policyFromPortable(pkg: string, g: PortableGate): GatePolicy | null {
  const p: GatePolicy = { kind: GATE_POLICY_KIND, id: pkg, version: 1, name: g.nm ?? 'Delivery gate', checks: g.c }
  return validatePolicy(p).length ? null : p
}

// ── standalone file ──────────────────────────────────────────────────────────

export function policyToJson(p: GatePolicy, now: Date = new Date()): string {
  return JSON.stringify({ format: PORTABLE_GATE_FORMAT, version: 1, exportedAt: now.toISOString(), name: p.name, checks: p.checks }, null, 2) + '\n'
}

/** Reads an exported policy file; null when it is not one. */
export function parsePolicyJson(text: string): PortableGate | null {
  try {
    const o = JSON.parse(text) as Record<string, unknown>
    if (o?.format !== PORTABLE_GATE_FORMAT) return null
    return sanitizePortableGate({ nm: o.name, c: o.checks })
  } catch { return null }
}
