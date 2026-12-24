// Who has paid: ifc-cloud-api GET /entitlement, asked with the caller's own session
// token. The token goes in that one header and nowhere else (never stored or logged).
// The last answer per user is kept in D1 (table `entitlements`), so a short outage of
// the API does not turn a paying customer into a free one.

const MIN = 60_000
/** A paid answer is reused for 5 minutes; a free one for 1, so a new customer is let in soon. */
const FRESH_PAID_MS = 5 * MIN
const FRESH_FREE_MS = MIN
/** With no answer from the API, the last paid answer counts for this long. */
const LAST_KNOWN_MS = 72 * 60 * MIN
const TIMEOUT_MS = 2500

// Same rule as planIncludes(plan, 'pro') in ifc-cloud-api src/lib/plans.ts
// ('org' is the stored name of Team; Developer does not include Pro).
const INCLUDES_PRO = ['pro', 'org', 'team', 'reception', 'enterprise']
// A company is live while active or past_due, as in resolvePlan() of ifc-cloud-api
// src/lib/access.ts. /entitlement gives no grace date for it.
const COMPANY_LIVE = ['active', 'past_due']

/**
 * {paid, until} from an /entitlement body, or null when it is not one.
 * `until`: end of the grace period in ms, null while the plan is active.
 */
export function readEntitlement(body, now) {
  if (!body || typeof body !== 'object' || typeof body.plan !== 'string') return null
  const own = INCLUDES_PRO.includes(body.plan)
  if (own && body.planStatus === 'active') return { paid: true, until: null }
  if (INCLUDES_PRO.includes(body.org?.plan) && COMPANY_LIVE.includes(body.org.status)) return { paid: true, until: null }
  const grace = Date.parse(body.graceUntil ?? '')
  if (own && body.planStatus === 'past_due' && grace > now) return { paid: true, until: grace }
  return { paid: false, until: null }
}

async function ask(url, token, now, fetchFn) {
  try {
    const res = await fetchFn(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      redirect: 'manual', // never carry the token to another address
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const body = await res.json()
    if (res.status === 200) return readEntitlement(body, now)
    if (res.status === 403 && body?.error?.code === 'account_disabled') return { paid: false, until: null }
  } catch { /* down, slow or not JSON: no answer */ }
  return null
}

/** Whether the caller has a paid plan. False with ENTITLEMENT_URL empty. */
export async function hasPaidPlan(env, userId, token, { now, fetch: fetchFn }) {
  if (!env.ENTITLEMENT_URL) return false
  const last = await env.DB.prepare('SELECT paid, until, checked_at FROM entitlements WHERE user_id=?').bind(userId).first()
  const lastPaid = !!last?.paid && (last.until == null || last.until > now)
  const age = last ? now - last.checked_at : Infinity
  if (lastPaid ? age < FRESH_PAID_MS : last && !last.paid && age < FRESH_FREE_MS) return lastPaid
  const answer = await ask(env.ENTITLEMENT_URL, token, now, fetchFn)
  if (!answer) return lastPaid && age < LAST_KNOWN_MS
  await env.DB.prepare(`INSERT INTO entitlements (user_id, paid, until, checked_at) VALUES (?,?,?,?)
    ON CONFLICT(user_id) DO UPDATE SET paid=excluded.paid, until=excluded.until, checked_at=excluded.checked_at`)
    .bind(userId, answer.paid ? 1 : 0, answer.until, now).run()
  return answer.paid
}
