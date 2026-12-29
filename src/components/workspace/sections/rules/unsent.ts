// ─── Rules of the company that the server does not have yet ─────────────────
// Without connection a change was only on the screen, and closing the page lost
// it. It is kept here, with what the server had when it was made, until the
// server takes it. Each company has its own: with two accounts in one browser,
// nothing written for one goes to the other.

import { readRuleSets } from '../../../../lib/workspace/rules/store'
import type { Synced } from './library-sync'
import type { RuleSet } from './rules-lib'

const KEY = 'ifc:workspace-rules-unsent:v1'
export interface Unsent { set: RuleSet; /** As the server had it, and where. Missing: it is new. */ base?: RuleSet; at?: Synced }

/** Whose the session is, read from its token. '' = it cannot be told. */
export function companyOf(token: string | null): string {
  if (!token) return ''
  if (token.startsWith('dev:')) return token.split(':')[2] ?? ''
  try {
    const p = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { org_id?: unknown; o?: { id?: unknown }; sub?: unknown }
    return [p.org_id, p.o?.id, p.sub].find((x): x is string => typeof x === 'string' && !!x) ?? ''
  } catch { return '' }
}

const all = (): Record<string, unknown> => { try { const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {} } catch { return {} } }
export function readUnsent(company: string): Unsent[] {
  const l = all()[company]
  return !Array.isArray(l) ? [] : l.flatMap((x: { set?: unknown; base?: unknown; at?: Partial<Synced> } | null): Unsent[] => {
    const [set] = readRuleSets([x?.set]), [base] = readRuleSets([x?.base]), at = x?.at
    return !set ? [] : [{ set, ...(base && typeof at?.serverId === 'string' && typeof at.updatedAt === 'string' ? { base, at: { serverId: at.serverId, updatedAt: at.updatedAt } } : {}) }]
  })
}
/** False: this browser has no room. */
export function keepUnsent(company: string, list: readonly Unsent[]): boolean {
  const { [company]: _, ...rest } = all(), next = list.length ? { ...rest, [company]: list } : rest
  try { if (Object.keys(next).length) localStorage.setItem(KEY, JSON.stringify(next)); else localStorage.removeItem(KEY); return true } catch { return false }
}
