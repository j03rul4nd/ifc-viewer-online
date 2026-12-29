// ─── A project or a client with a look of its own ────────────────────────────
// The company has one; the papers of one job may go with the one of the client,
// or with none (as when one works under the name of another). What is not said is
// from the company. Kept apart: what was saved is not written again.

import { COMPANY_BRAND_EVENT, normalizeBrand, type CompanyBrand, type KvStore } from './company-brand'

export const OWN_KEY = 'ifc-company-brand-own-v1'
export type Own = { is: 'none' } | { is: 'theirs'; brand: CompanyBrand }
export interface Owns { projects: Record<string, Own>; clients: Record<string, Own & { name: string }> }
const MOST = 200

export const clientKey = (name: string): string => name.normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase()
const record = (v: unknown): Array<[string, unknown]> => (v && typeof v === 'object' && !Array.isArray(v) ? Object.entries(v).filter(([k]) => k && k !== '__proto__').slice(0, MOST) : [])
function one(v: unknown): Own | null { const o = (v ?? {}) as { is?: unknown; brand?: unknown }; if (o.is === 'none') return { is: 'none' }; const brand = o.is === 'theirs' ? normalizeBrand(o.brand) : null; return brand ? { is: 'theirs', brand } : null }
export function readOwns(v: unknown): Owns {
  const o = (v ?? {}) as { projects?: unknown; clients?: unknown }
  return {
    projects: Object.fromEntries(record(o.projects).flatMap(([k, x]) => { const y = one(x); return y ? [[k, y]] : [] })),
    clients: Object.fromEntries(record(o.clients).flatMap(([k, x]) => { const y = one(x), name = (x as { name?: unknown })?.name; return y && typeof name === 'string' && clientKey(name) === k ? [[k, { ...y, name: name.slice(0, 200) }]] : [] })),
  }
}
const kv = (s?: KvStore): KvStore | null => { if (s) return s; try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null } }
export function loadOwns(s?: KvStore): Owns { try { return readOwns(JSON.parse(kv(s)?.getItem(OWN_KEY) ?? 'null')) } catch { return readOwns(null) } }
export const hasOwns = (o: Owns): boolean => !!(Object.keys(o.projects).length + Object.keys(o.clients).length)
/** False: it did not fit, and nothing changed. */
export function saveOwns(o: Owns, s?: KvStore): boolean {
  try { const store = kv(s); if (!store) return false; if (hasOwns(o)) store.setItem(OWN_KEY, JSON.stringify(readOwns(o))); else store.removeItem(OWN_KEY) } catch { return false }
  if (!s && typeof window !== 'undefined') window.dispatchEvent(new Event(COMPANY_BRAND_EVENT)); return true
}

export interface Whose { brand: CompanyBrand | null; /** Who it comes from. */ from: 'company' | 'project' | 'client' }
/** The brand of a paper: the project says first, then its client, then the company. The conditions and the signature go on being of who makes it. */
export function brandFor(company: CompanyBrand | null, owns: Owns, of?: { id?: string; client?: string } | null): Whose {
  const p = of?.id ? owns.projects[of.id] : undefined, c = p ? undefined : of?.client ? owns.clients[clientKey(of.client)] : undefined, own = p ?? c, from = p ? 'project' : c ? 'client' : 'company'
  if (!own) return { brand: company, from }
  return own.is === 'none' ? { brand: null, from } : { brand: { ...own.brand, ...(own.brand.look ? {} : company?.look ? { look: { ...company.look, inks: [], clear: false } } : {}), ...(own.brand.texts ?? company?.texts ? { texts: own.brand.texts ?? company?.texts } : {}), ...(own.brand.footer ?? company?.footer ? { footer: own.brand.footer ?? company?.footer } : {}) }, from }
}
