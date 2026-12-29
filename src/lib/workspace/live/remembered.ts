// ─── The company as it was the last time that it answered ───────────────────
// With the server down when the page opens there would be nobody to pass
// something to, and no shared project would say that it is one. It is of one
// person: with another account in this browser, or none, it is not there.

import { devSession, type ApiShared } from '../../cloud/paid-client'
import type { ApiTogether } from '../../cloud/together-api'
import { COMPANY } from '../share/number'
import { useCloudAccountStore } from '../../../stores/cloudAccountStore'

interface Company { who: string; together?: ApiTogether; shared?: { company: string; projects: ApiShared[] } }
const who = (): string => devSession() ?? useCloudAccountStore.getState().userId ?? ''
export function companyThen(): Omit<Company, 'who'> {
  try { const v = JSON.parse(localStorage.getItem(COMPANY) ?? 'null') as Company | null, me = who(); return v && me && v.who === me ? v : {} } catch { return {} }
}
export function keepCompany(v: Omit<Company, 'who'>): void {
  const me = who(); if (!me) return
  try { localStorage.setItem(COMPANY, JSON.stringify({ ...companyThen(), ...v, who: me })) } catch { /* no room: it is asked again */ }
}
export function forgetCompany(): void { try { localStorage.removeItem(COMPANY) } catch { /* there is none */ } }
useCloudAccountStore.subscribe((s, was) => { if (s.status === 'anonymous' && was.status !== 'anonymous') forgetCompany() })
