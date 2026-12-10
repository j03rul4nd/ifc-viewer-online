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
  try { kv(s)?.removeItem(KEY) } catch { /* ignore */ }
}
