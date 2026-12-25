// Who has paid: ifc-cloud-api GET /entitlement, asked with the caller's own session
// token. The token goes in that one header and nowhere else (never stored or logged).
// The last answer per user and active company is kept in D1 (table `entitlements`), so a
// short outage of the API does not turn a paying customer into a free one.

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
// Plans whose allowance belongs to the company, not to each person: Project (stored as
// 'reception'; 'org' and 'team' are its older names) and Enterprise.
const COMPANY_ALLOWANCE = ['org', 'team', 'reception', 'enterprise']

const FREE = { paid: false, until: null, company: null }

/**
 * {paid, until, company} from an /entitlement body, or null when it is not one.
 * `until`: end of the grace period in ms, null while the plan is active.
 * `company`: id of the active company whose shared allowance applies. It goes before
 * the person's own plan.
 */
export function readEntitlement(body, now) {
  if (!body || typeof body !== 'object' || typeof body.plan !== 'string') return null
  const org = body.org
  if (INCLUDES_PRO.includes(org?.plan) && COMPANY_LIVE.includes(org.status)) {
    const shared = COMPANY_ALLOWANCE.includes(org.plan) && typeof org.id === 'string' && org.id !== ''
    return { paid: true, until: null, company: shared ? org.id : null }
  }
  const own = INCLUDES_PRO.includes(body.plan)
  if (own && body.planStatus === 'active') return { paid: true, until: null, company: null }
  const grace = Date.parse(body.graceUntil ?? '')
  if (own && body.planStatus === 'past_due' && grace > now) return { paid: true, until: grace, company: null }
  return FREE
}

async function ask(url, token, now, fetchFn) {
  try {
    const res = await fetchFn(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      redirect: 'manual', // never carry the token to another address
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (res.status === 200) return readEntitlement(await res.json(), now)
    // Too many requests or a fault of its own: no answer. Any other status is one: not paid.
    if (res.status !== 429 && res.status < 500) return FREE
  } catch { /* down, slow or not JSON: no answer */ }
  return null
}

/**
 * The caller's paid plan: { paid, company }. Not paid with ENTITLEMENT_URL empty.
 * `orgId`: the company active in the session ('' = none). The answer depends on it, so
 * one kept for another company is never used.
 */
export async function paidPlan(env, { userId, orgId }, token, { now, fetch: fetchFn }) {
  const none = { paid: false, company: null }
  if (!env.ENTITLEMENT_URL) return none
  const last = await env.DB.prepare('SELECT paid, until, company, checked_at FROM entitlements WHERE user_id=? AND org_id=?').bind(userId, orgId).first()
  const known = last?.paid && (last.until == null || last.until > now) ? { paid: true, company: last.company } : none
  const age = last ? now - last.checked_at : Infinity
  if (known.paid ? age < FRESH_PAID_MS : last && !last.paid && age < FRESH_FREE_MS) return known
  const answer = await ask(env.ENTITLEMENT_URL, token, now, fetchFn)
  if (!answer) return age < LAST_KNOWN_MS ? known : none
  await env.DB.prepare(`INSERT INTO entitlements (user_id, org_id, paid, until, company, checked_at) VALUES (?,?,?,?,?,?)
    ON CONFLICT(user_id, org_id) DO UPDATE SET paid=excluded.paid, until=excluded.until, company=excluded.company, checked_at=excluded.checked_at`)
    .bind(userId, orgId, answer.paid ? 1 : 0, answer.until, answer.company, now).run()
  return { paid: answer.paid, company: answer.company }
}
