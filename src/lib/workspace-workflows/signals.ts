// ─── Guided workflows: events that tick steps on their own ───────────────────
// Read from what the free tools already keep in this browser. Nothing new is
// written by them for this; a missing or unreadable key is simply "not yet".

import type { KvStore } from '../quality-gate/policy-store'
import type { SignalId } from './templates'

export interface KeyedStore extends KvStore { readonly length: number; key(i: number): string | null }

function keys(s: KeyedStore): string[] {
  const out: string[] = []
  for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k) out.push(k) }
  return out
}

export function readSignals(s?: KeyedStore | null): Set<SignalId> {
  const out = new Set<SignalId>()
  let st = s
  try { if (st === undefined) st = typeof localStorage === 'undefined' ? null : localStorage } catch { st = null }
  if (!st) return out
  try {
    const raw = st.getItem('ifc-tender-register')
    if (raw) {
      const reg = JSON.parse(raw) as { records?: { origin?: string }[] }
      const recs = Array.isArray(reg?.records) ? reg.records : []
      if (recs.length > 0) out.add('register-saved')
      if (recs.length > 0 && !recs.some((r) => r?.origin === 'proposed')) out.add('register-reviewed')
    }
  } catch { /* unreadable register: not yet */ }
  try {
    const ks = keys(st)
    if (ks.some((k) => k.startsWith('ifc-gate-policy:'))) out.add('gate-policy-saved')
    if (ks.some((k) => k.startsWith('ifc-delivery-decision:'))) out.add('delivery-decided')
  } catch { /* ignore */ }
  try {
    // Written by the OpenCDE panel (lib/opencde/status.ts keys).
    if (st.getItem('ifc-opencde-connection')) out.add('opencde-connected')
    const sync = JSON.parse(st.getItem('ifc-opencde-last-sync') ?? 'null') as { bcf?: string; documents?: string } | null
    if (sync?.bcf) out.add('opencde-bcf-synced')
    if (sync?.documents) out.add('opencde-documents')
  } catch { /* ignore */ }
  return out
}
