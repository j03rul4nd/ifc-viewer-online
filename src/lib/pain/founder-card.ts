// ─── Founder-price email card ─────────────────────────────────────────────────
// Right under the Health Score: "Pro opens in January 2027 — leave your email
// and we keep −30 % on your first year for you" (D-441). Same surfaces as the
// pain card (top-level full viewer only: never iframe, ?embed=1, client mode,
// tour, studio or quiet). `founder_card_shown` fires once per session; once an
// email is stored the card only says "you're on the list".

export type ScoreBand = 'good' | 'fair' | 'poor'

/** good ≥ 80, fair ≥ 50, poor below (or no score). */
export function scoreBand(score: number | null | undefined): ScoreBand {
  if (typeof score !== 'number' || !Number.isFinite(score)) return 'poor'
  if (score >= 80) return 'good'
  if (score >= 50) return 'fair'
  return 'poor'
}

export function founderSource(score: number | null | undefined): string {
  return `validation_founder:${scoreBand(score)}`
}

/** Pure gate: the host surface verdict plus our own iframe / ?embed=1 belt-and-braces. */
export function founderCardAllowed(opts: { surfaceOk: boolean; embedded: boolean; search: string }): boolean {
  if (!opts.surfaceOk || opts.embedded) return false
  const p = new URLSearchParams(opts.search)
  const embed = p.get('embed')
  if (embed != null && embed !== '0' && embed !== 'false') return false
  return true
}

type Store = Pick<Storage, 'getItem' | 'setItem'> | null

const SHOWN_KEY = 'ifc.founder.shown'
const DONE_KEY = 'ifc.founder.subscribed'

/** True the first time in this session (the caller then tracks `founder_card_shown`). */
export function claimFounderShown(storage: Store = safe('session')): boolean {
  try {
    if (!storage || storage.getItem(SHOWN_KEY)) return false
    storage.setItem(SHOWN_KEY, '1')
    return true
  } catch { return false }
}

export function founderSubscribed(storage: Store = safe('local')): boolean {
  try { return storage?.getItem(DONE_KEY) === '1' } catch { return false }
}

export function markFounderSubscribed(storage: Store = safe('local')): void {
  try { storage?.setItem(DONE_KEY, '1') } catch { /* private mode */ }
}

function safe(kind: 'session' | 'local'): Storage | null {
  try {
    if (kind === 'session') return typeof sessionStorage === 'undefined' ? null : sessionStorage
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch { return null }
}
