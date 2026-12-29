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
// A service binding needs a full address, but only its path reaches the other Worker.
const BINDING_URL = 'https://ifc-api.internal/entitlement'
/**
 * Paying customers refused within a day that make it our mistake (a wrong address, a wrong
 * key) and not theirs. Two, because few ask on the same day, and a real refusal is rare:
 * the caller's session was already verified here.
 */
const MISTAKE_CUSTOMERS = 2
const MISTAKE_MS = 24 * 60 * MIN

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
  // A trial that ended or waits for its answers, or a plan that stopped, is still named
  // while the company may read its things: `cloudMonth` 0 says that it converts nothing.
  const converts = org?.cloudMonth === undefined || org.cloudMonth > 0
  if (INCLUDES_PRO.includes(org?.plan) && COMPANY_LIVE.includes(org.status) && converts) {
    const shared = COMPANY_ALLOWANCE.includes(org.plan) && typeof org.id === 'string' && org.id !== ''
    return { paid: true, until: null, company: shared ? org.id : null }
  }
  const own = INCLUDES_PRO.includes(body.plan)
  if (own && body.planStatus === 'active') return { paid: true, until: null, company: null }
  const grace = Date.parse(body.graceUntil ?? '')
  if (own && body.planStatus === 'past_due' && grace > now) return { paid: true, until: grace, company: null }
  return FREE
}

/** True when several paying customers were refused lately. The people of one company count as one. */
export async function refusedByMistake(env, now) {
  const r = await env.DB.prepare('SELECT COUNT(DISTINCT customer) AS n FROM entitlement_refusals WHERE at>?').bind(now - MISTAKE_MS).first()
  return (r?.n ?? 0) >= MISTAKE_CUSTOMERS
}

/**
 * Where to ask: the service binding IFC_API with ENTITLEMENT_BINDING = "on", else
 * ENTITLEMENT_URL; null = nobody is asked. Turned on without the binding, every ask
 * fails like an outage: it never falls back to the address.
 */
function whereToAsk(env, fetchFn) {
  if (env.ENTITLEMENT_BINDING === 'on') return { url: BINDING_URL, fetch: async (url, init) => env.IFC_API.fetch(url, init) }
  return env.ENTITLEMENT_URL ? { url: env.ENTITLEMENT_URL, fetch: fetchFn } : null
}

/** An answer, { refused: status }, or null when there was none. */
async function ask(url, token, now, fetchFn) {
  try {
    const res = await fetchFn(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      redirect: 'manual', // never carry the token to another address
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (res.status === 200) return readEntitlement(await res.json(), now)
    // Too many requests or a fault of its own: no answer. Any other status refuses this caller.
    if (res.status === 429 || res.status >= 500) return null
    const body = await res.json().catch(() => null)
    return res.status === 403 && body?.error?.code === 'account_disabled' ? FREE : { refused: res.status }
  } catch { /* down, slow or not JSON: no answer */ }
  return null
}

/**
 * The caller's paid plan: { paid, company }. Not paid while nobody is asked (whereToAsk).
 * A refusal ends a known paid plan at once, unless several customers get one: then it is
 * taken as an outage and `mistake` carries the status.
 * `orgId`: the company active in the session ('' = none). The answer depends on it, so
 * one kept for another company is never used.
 */
export async function paidPlan(env, { userId, orgId }, token, { now, fetch: fetchFn }) {
  const none = { paid: false, company: null }
  const api = whereToAsk(env, fetchFn)
  if (!api) return none
  const last = await env.DB.prepare('SELECT paid, until, company, checked_at FROM entitlements WHERE user_id=? AND org_id=?').bind(userId, orgId).first()
  const known = last?.paid && (last.until == null || last.until > now) ? { paid: true, company: last.company } : none
  const age = last ? now - last.checked_at : Infinity
  if (known.paid ? age < FRESH_PAID_MS : last && !last.paid && age < FRESH_FREE_MS) return known
  let answer = await ask(api.url, token, now, api.fetch)
  const lastKnown = known.paid && age < LAST_KNOWN_MS
  if (answer?.refused && !lastKnown) answer = FREE
  if (!answer || answer.refused) {
    if (!lastKnown) return none
    if (answer) {
      // The paid answer stays in its table: it counts again if this turns out to be our mistake.
      await env.DB.prepare('INSERT OR REPLACE INTO entitlement_refusals (user_id, org_id, customer, at) VALUES (?,?,?,?)')
        .bind(userId, orgId, last.company ?? userId, now).run()
    }
    const refusal = await env.DB.prepare('SELECT at FROM entitlement_refusals WHERE user_id=? AND org_id=?').bind(userId, orgId).first()
    if (!refusal) return known
    if (!(await refusedByMistake(env, now))) return none
    return answer ? { ...known, mistake: answer.refused } : known
  }
  await env.DB.prepare('DELETE FROM entitlement_refusals WHERE user_id=? AND org_id=?').bind(userId, orgId).run()
  await env.DB.prepare(`INSERT INTO entitlements (user_id, org_id, paid, until, company, checked_at) VALUES (?,?,?,?,?,?)
    ON CONFLICT(user_id, org_id) DO UPDATE SET paid=excluded.paid, until=excluded.until, company=excluded.company, checked_at=excluded.checked_at`)
    .bind(userId, orgId, answer.paid ? 1 : 0, answer.until, answer.company, now).run()
  return { paid: answer.paid, company: answer.company }
}
