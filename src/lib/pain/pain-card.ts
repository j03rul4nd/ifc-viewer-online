// ─── Pain-point card ──────────────────────────────────────────────────────────
// A model just failed a check (Health Score under the bar, or IDS failures):
// the moment the person feels the cost of a bad delivery. One inline card
// offers delivery control, prefilled with what they just checked.
//
// Where: the same surfaces as feedback (top-level full viewer only — never an
// SDK/WordPress/Shopify/blog iframe, client mode, tour or studio). App.tsx
// publishes that verdict here on every render; panels read it.
// When: once per session. Showing it in one panel, or dismissing it, uses the
// session's single slot.

export type PainKind = 'ids_fail' | 'score_low'

/** Under this Health Score the model "fails"; also the delivery minimum we prefill. */
export const PAIN_SCORE_THRESHOLD = 70

let surfaceOk = false
export function setPainCardSurface(ok: boolean): void { surfaceOk = ok }
export function painCardSurfaceOk(): boolean { return surfaceOk }

const SLOT_KEY = 'ifc.pain.card'

/**
 * Claims the session's slot for `owner`. True when the slot was free or is
 * already this owner's (re-renders keep the card); false once another panel
 * took it or it was dismissed.
 */
export function claimPainSlot(owner: string, storage: Pick<Storage, 'getItem' | 'setItem'> | null = safeSession()): boolean {
  try {
    if (!storage) return false
    const cur = storage.getItem(SLOT_KEY)
    if (cur === owner) return true
    if (cur) return false
    storage.setItem(SLOT_KEY, owner)
    return true
  } catch { return false }
}

export function dismissPainSlot(storage: Pick<Storage, 'setItem'> | null = safeSession()): void {
  try { storage?.setItem(SLOT_KEY, 'dismissed') } catch { /* private mode */ }
}

export function scoreFails(score: number | null | undefined): boolean {
  return typeof score === 'number' && score < PAIN_SCORE_THRESHOLD
}

export function idsFails(failedSpecs: number | null | undefined): boolean {
  return typeof failedSpecs === 'number' && failedSpecs > 0
}

function safeSession(): Storage | null {
  try { return typeof sessionStorage === 'undefined' ? null : sessionStorage } catch { return null }
}
