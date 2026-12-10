// ─── Tender Compliance: the register kept in this browser (TC-2) ─────────────
// One working register per browser. It moves between people and machines as a
// .register.json file; everything read back goes through sanitizeRegister.

import type { KvStore } from '../quality-gate/policy-store'
import { sanitizeRegister } from './register'
import { refreshStatuses } from './status'
import type { RequirementRegister } from './types'

const KEY = 'ifc-tender-register'

function kv(s?: KvStore): KvStore | null {
  if (s) return s
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }
}

export function loadRegister(s?: KvStore): RequirementRegister | null {
  try {
    const raw = kv(s)?.getItem(KEY)
    return raw ? sanitizeRegister(JSON.parse(raw))?.register ?? null : null
  } catch { return null }
}

/** Stores the register with fresh statuses and timestamp; returns what was stored. */
export function saveRegister(reg: RequirementRegister, s?: KvStore, now: Date = new Date()): RequirementRegister {
  const stored = refreshStatuses({ ...reg, updatedAt: now.toISOString() })
  try { kv(s)?.setItem(KEY, JSON.stringify(stored)) } catch { /* private mode: session only */ }
  return stored
}

export function clearRegister(s?: KvStore): void {
  try { kv(s)?.removeItem(KEY); kv(s)?.removeItem(COMPILED) } catch { /* ignore */ }
}

const COMPILED = 'ifc-tender-compiled'
type Kind = 'ids' | 'naming' | 'gate'

/** Which records went into the package on the last "Use in package". */
export function saveCompiled(m: ReadonlyMap<string, Kind>, s?: KvStore): void {
  try { kv(s)?.setItem(COMPILED, JSON.stringify([...m])) } catch { /* ignore */ }
}

export function loadCompiled(s?: KvStore): Map<string, Kind> {
  try {
    const v: unknown = JSON.parse(kv(s)?.getItem(COMPILED) ?? '[]')
    if (!Array.isArray(v)) return new Map()
    return new Map(v.filter((e): e is [string, Kind] => Array.isArray(e) && typeof e[0] === 'string' && ['ids', 'naming', 'gate'].includes(e[1])))
  } catch { return new Map() }
}

/** Tells an open register panel that the stored register changed. */
export const REGISTER_EVENT = 'ifc-tender-register'
