// ─── billing/guest-claim.ts ───────────────────────────────────────────────────
// Pro paid without an account (T-499): what /billing/return does until the
// purchase is on one. No React, no Clerk.
//
// The link mailed to the buyer carries a one-use token (?claim=…). It is taken
// out of the address as soon as the page opens, so it never reaches analytics,
// a referrer or the sign-in page, and waits in this tab until it is used.

import type { Result } from '../result'
import type { ApiError } from '../cloud/api-client'
import type { EntitlementResponse, GuestSession, claimPurchase } from '../cloud/account-client'
import { POLL_INTERVAL_MS, POLL_TIMEOUT_MS } from './billing-return'

export const CLAIM_KEY = 'ifc.billing.claim'
export const SESSION_KEY = 'ifc.billing.session'
/** Long enough to create an account; after that the mailed link opens it again. */
export const CLAIM_TTL_MS = 2 * 60 * 60 * 1000
/** As the Worker makes it: 32 random bytes, base64url. */
const TOKEN = /^[A-Za-z0-9_-]{43}$/
const SESSION = /^cs_(test|live)_[A-Za-z0-9]+$/

type KV = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
const tabStorage = (): KV | null => { try { return typeof sessionStorage === 'undefined' ? null : sessionStorage } catch { return null } }

/** The same address without the token or the payment session. */
export function withoutClaim(search: string): string {
  const p = new URLSearchParams(search)
  p.delete('claim')
  p.delete('session_id')
  const s = p.toString()
  return s ? `?${s}` : ''
}

// Without storage (private mode) they live as long as the page.
const inMemory: Record<string, string | undefined> = {}

/**
 * One value of this visit: from the address (and then out of it), or the one
 * this tab kept while the buyer signed in. `ours` false: out of the address, and not kept.
 */
function take(param: 'claim' | 'session_id', key: string, valid: RegExp, storage: KV | null, now: number, ours = true): string | null {
  const raw = new URLSearchParams(window.location.search).get(param)
  if (raw !== null) {
    try {
      const p = new URLSearchParams(window.location.search)
      p.delete(param)
      const rest = p.toString()
      history.replaceState(history.state, '', window.location.pathname + (rest ? `?${rest}` : '') + window.location.hash)
    } catch { /* sandboxed */ }
    if (ours && valid.test(raw)) {
      inMemory[key] = raw
      try { storage?.setItem(key, JSON.stringify({ token: raw, at: now })) } catch { /* private mode */ }
      return raw
    }
  }
  const here = inMemory[key]
  if (here) return here
  try {
    const kept = JSON.parse(storage?.getItem(key) ?? 'null') as { token?: unknown; at?: unknown } | null
    if (kept && typeof kept.token === 'string' && valid.test(kept.token) && typeof kept.at === 'number' && now >= kept.at && now - kept.at < CLAIM_TTL_MS) return kept.token
  } catch { /* unreadable: as if there were none */ }
  return null
}

export const takeClaimToken = (storage: KV | null = tabStorage(), now = Date.now()): string | null => take('claim', CLAIM_KEY, TOKEN, storage, now)

/** Stripe's session of a purchase made without an account (guest=1). Of any other purchase it only leaves the address: the API would say `pending` for ever. */
export const takeGuestSession = (storage: KV | null = tabStorage(), now = Date.now()): string | null =>
  take('session_id', SESSION_KEY, SESSION, storage, now, new URLSearchParams(window.location.search).get('guest') === '1')

/**
 * Run before analytics starts: its SDK sends the first address it sees in
 * requests that before_send never touches (/flags).
 */
export function takeReturnSecrets(): void {
  if (!window.location.pathname.startsWith('/billing/return')) return
  takeClaimToken()
  takeGuestSession()
}

/** Claimed, or of no more use: the token and the session. */
export function forgetClaimToken(storage: KV | null = tabStorage(), keys = [CLAIM_KEY, SESSION_KEY]): void {
  for (const key of keys) {
    delete inMemory[key]
    try { storage?.removeItem(key) } catch { /* private mode */ }
  }
}

/** The API knows no paid guest purchase by it. */
export const forgetGuestSession = (): void => forgetClaimToken(tabStorage(), [SESSION_KEY])

type GetSession = (id: string) => Promise<Result<GuestSession, ApiError>>

/** Ask until the payment has arrived (`ready` or `claimed`), or null when it takes too long. */
export async function waitForGuestSession(
  id: string,
  deps: { getSession: GetSession; cancelled?: () => boolean; sleep?: (ms: number) => Promise<void>; now?: () => number },
  opts: { timeoutMs?: number; intervalMs?: number } = {},
): Promise<GuestSession | null> {
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  const now = deps.now ?? Date.now
  const deadline = now() + (opts.timeoutMs ?? POLL_TIMEOUT_MS)
  for (;;) {
    if (deps.cancelled?.()) return null
    const r = await deps.getSession(id)
    if (r.ok && r.value.status !== 'pending') return r.value
    if (now() >= deadline) return null
    await sleep(opts.intervalMs ?? POLL_INTERVAL_MS)
  }
}

export type ClaimOutcome =
  | { kind: 'claimed'; entitlement: EntitlementResponse | null; plan: EntitlementResponse['plan'] }
  /** It was already on this very account (a second visit, the link opened after claiming). */
  | { kind: 'already_yours'; entitlement: EntitlementResponse }
  | { kind: 'different_email' | 'already_claimed' | 'conflict' | 'rate_limited' | 'signed_out' }
  /** `nothing`: the API answered, and there is no paid purchase for this person yet. */
  | { kind: 'error'; nothing?: true }

/**
 * Put the purchase on the signed-in account. `claimed: false` says only "nothing
 * here for you", so the plan and the purchase tell which of the reasons it is.
 */
export async function claimGuestPurchase(deps: {
  getToken: () => Promise<string | null>
  claim: typeof claimPurchase
  getEntitlement: (token: string) => Promise<Result<EntitlementResponse, ApiError>>
  getSession: GetSession
}, opts: { sessionId: string | null; claimToken: string | null }): Promise<ClaimOutcome> {
  const token = await deps.getToken()
  if (!token) return { kind: 'signed_out' }
  const r = await deps.claim(token, opts.claimToken, opts.sessionId)
  if (!r.ok) {
    const code = r.error.code as string
    if (code === 'conflict' || code === 'rate_limited') return { kind: code }
    return { kind: code === 'unauthorized' ? 'signed_out' : 'error' }
  }
  const e = await deps.getEntitlement(token)
  if (r.value.claimed) return { kind: 'claimed', entitlement: e.ok ? e.value : null, plan: r.value.plan ?? 'pro' }

  const s = opts.sessionId ? await deps.getSession(opts.sessionId) : null
  // Not known is not "somebody else's": ask to try again.
  if (!e.ok || (s && !s.ok)) return { kind: 'error' }
  // Paid, and a different purchase still open elsewhere: that one is not theirs yet.
  const open = s?.ok && s.value.status === 'ready'
  if (!open && e.value.plan !== 'free' && e.value.planStatus !== 'canceled') return { kind: 'already_yours', entitlement: e.value }
  if (s?.ok && s.value.status === 'pending') return { kind: 'error', nothing: true }
  // No purchase named: there is nothing to say about it, only to try again.
  if (!s && !opts.claimToken) return { kind: 'error', nothing: true }
  return { kind: open ? 'different_email' : 'already_claimed' }
}
