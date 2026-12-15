// What a new workspace has already set up, read from what this browser keeps:
// files in Files, a workflow started or a client template saved, a tender
// register with requirements, a brand. The overview's "Get set up" list ticks
// itself from this instead of asking the user to remember what they did.

import type { KvStore } from '../quality-gate/policy-store'
import { loadRuns, loadClientTemplates, STORE_EVENT } from '../workspace-workflows/store'
import { loadRegister, REGISTER_EVENT } from '../tender/register-store'
import { loadCompanyBrand, COMPANY_BRAND_EVENT } from '../brand/company-brand'

export const CDE_KEY = 'ifc:workspace-cde:v1'

export interface SetupProgress {
  files: boolean
  workflow: boolean
  register: boolean
  brand: boolean
}

/** Events after which the progress may have changed. */
export const SETUP_EVENTS = [STORE_EVENT, REGISTER_EVENT, COMPANY_BRAND_EVENT, 'storage', 'focus'] as const

function hasFiles(s: KvStore | null): boolean {
  try {
    const raw = s?.getItem(CDE_KEY)
    if (!raw) return false
    const nodes = (JSON.parse(raw) as { nodes?: Record<string, { kind?: string }> }).nodes ?? {}
    return Object.values(nodes).some((n) => n?.kind === 'file')
  } catch { return false }
}

export function setupProgress(s?: KvStore): SetupProgress {
  const store = s ?? (typeof localStorage === 'undefined' ? null : localStorage)
  const kv = store ?? undefined
  return {
    files: hasFiles(store),
    workflow: loadRuns(kv).length > 0 || loadClientTemplates(kv).length > 0,
    register: (loadRegister(kv)?.records.length ?? 0) > 0,
    brand: !!loadCompanyBrand(kv),
  }
}
