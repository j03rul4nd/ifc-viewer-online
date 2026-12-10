// ─── Quality Gate: policies and waivers kept in this browser ─────────────────
// One policy per delivery package (keyed by package id). Saving a changed
// policy bumps its version, so results recorded earlier keep pointing at the
// policy they were judged with. Waivers are keyed by policy id + file sha256:
// a waiver is for this file, never for the next revision.

import { defaultPolicy, validatePolicy, GATE_POLICY_KIND, type GatePolicy, type GateWaiver } from './gate'
import { canonicalJson } from '../certify/canonical'
import { isSafeLogo, type GateBrand } from './report'
import { gateToPortable, policyFromPortable, type PortableGate } from './portable'

export interface KvStore { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

const policyKey = (pkg: string): string => `ifc-gate-policy:${pkg}`
const waiverKey = (policyId: string, sha: string): string => `ifc-gate-waivers:${policyId}:${sha}`

function store(s?: KvStore): KvStore | null {
  if (s) return s
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }
}

/** `minScore` seeds the default policy from the package's own minimum. */
export function loadPolicy(pkg: string, s?: KvStore, minScore?: number): GatePolicy {
  const kv = store(s)
  try {
    const raw = kv?.getItem(policyKey(pkg))
    if (raw) {
      const p = JSON.parse(raw) as GatePolicy
      if (p?.kind === GATE_POLICY_KIND && validatePolicy(p).length === 0) return p
    }
  } catch { /* corrupt or private mode: fall back */ }
  const d = defaultPolicy(pkg)
  if (minScore === undefined || !(minScore >= 0 && minScore <= 100)) return d
  return { ...d, checks: d.checks.map((c) => (c.kind === 'min_score' ? { ...c, min: Math.round(minScore) } : c)) }
}

/** Saves the policy; bumps the version when the checks or name changed. Returns what was stored. */
export function savePolicy(pkg: string, next: GatePolicy, s?: KvStore): GatePolicy {
  const prev = loadPolicy(pkg, s)
  const same = canonicalJson({ name: prev.name, checks: prev.checks }) === canonicalJson({ name: next.name, checks: next.checks })
  const stored: GatePolicy = { ...next, id: pkg, kind: GATE_POLICY_KIND, version: same ? prev.version : prev.version + 1 }
  if (validatePolicy(stored).length > 0) return prev
  try { store(s)?.setItem(policyKey(pkg), JSON.stringify(stored)) } catch { /* private mode */ }
  return stored
}

export function loadWaivers(policyId: string, sha: string, s?: KvStore): GateWaiver[] {
  try {
    const raw = store(s)?.getItem(waiverKey(policyId, sha))
    const v = raw ? JSON.parse(raw) : []
    return Array.isArray(v) ? v.filter((w) => w && typeof w.checkId === 'string' && typeof w.reason === 'string') : []
  } catch { return [] }
}

/** Adds or replaces the waiver for one check; an empty reason removes it. */
export function setWaiver(policyId: string, sha: string, w: GateWaiver, s?: KvStore): GateWaiver[] {
  const rest = loadWaivers(policyId, sha, s).filter((x) => x.checkId !== w.checkId)
  const next = w.reason.trim() ? [...rest, { ...w, reason: w.reason.trim() }] : rest
  try {
    const kv = store(s)
    if (next.length) kv?.setItem(waiverKey(policyId, sha), JSON.stringify(next))
    else kv?.removeItem(waiverKey(policyId, sha))
  } catch { /* private mode */ }
  return next
}

const BRAND_KEY = 'ifc-gate-brand'

/** Organisation name and logo printed on gate reports (this browser only). */
export function loadBrand(s?: KvStore): GateBrand {
  try {
    const v = JSON.parse(store(s)?.getItem(BRAND_KEY) ?? '{}') as GateBrand
    return { ...(typeof v.org === 'string' ? { org: v.org.slice(0, 120) } : {}), ...(isSafeLogo(v.logo) ? { logo: v.logo } : {}) }
  } catch { return {} }
}

/** Stores the brand; an unsafe logo is dropped. Returns what was stored. */
export function saveBrand(b: GateBrand, s?: KvStore): GateBrand {
  const clean: GateBrand = { ...(b.org?.trim() ? { org: b.org.trim().slice(0, 120) } : {}), ...(isSafeLogo(b.logo) ? { logo: b.logo } : {}) }
  try {
    const kv = store(s)
    if (clean.org || clean.logo) kv?.setItem(BRAND_KEY, JSON.stringify(clean))
    else kv?.removeItem(BRAND_KEY)
  } catch { /* private mode or quota */ }
  return clean
}

/** Whether this package has a policy of its own (edited here or seeded from a package). */
export function hasStoredPolicy(pkg: string, s?: KvStore): boolean {
  try { return !!store(s)?.getItem(policyKey(pkg)) } catch { return false }
}

/** Seeds the package's policy from one that travelled with it, unless one is already kept here. */
export function seedPolicy(pkg: string, g: PortableGate, s?: KvStore): boolean {
  if (hasStoredPolicy(pkg, s)) return false
  const p = policyFromPortable(pkg, g)
  if (!p) return false
  try { store(s)?.setItem(policyKey(pkg), JSON.stringify(p)) } catch { return false }
  return true
}

/** The package with its gate attached, when this browser keeps a policy for it. */
export function attachGate<T extends { g?: PortableGate }>(payload: T, pkg: string, s?: KvStore): T {
  if (!hasStoredPolicy(pkg, s)) return payload
  return { ...payload, g: gateToPortable(loadPolicy(pkg, s)) }
}
