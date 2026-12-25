/**
 * Weekly PQL report (docs-planning/50-honey-funnel.md §6 scoring, §8 attribution).
 *
 * Reads PostHog (EU) through the HogQL query API and prints markdown to stdout:
 *   (a) sessions per campaign ref, parsed from `$session_entry_url`
 *       (`$current_url` drops query values; the session entry URL keeps them)
 *   (b) PQL table per account (anonymous persons do not score), threshold 60.
 *
 * Usage:
 *   POSTHOG_PERSONAL_API_KEY=phx_... POSTHOG_PROJECT_ID=12345 node scripts/pql-report.mjs [--days 30]
 */

export const POSTHOG_HOST = 'https://eu.posthog.com'
export const PQL_THRESHOLD = 60

const CAMPAIGN_KEYS = ['ref', 'utm_source', 'utm_medium', 'utm_campaign', 'tour']

/** Parse campaign params from an entry URL. Returns {} for unparsable input. */
export function parseCampaign(url) {
  if (!url || typeof url !== 'string') return {}
  let u
  try {
    u = new URL(url, 'https://ifcvieweronline.eu')
  } catch {
    return {}
  }
  const out = {}
  for (const k of CAMPAIGN_KEYS) {
    const v = u.searchParams.get(k)
    if (v) out[k] = v.trim()
  }
  return out
}

/** Campaign label for a session: ref, else utm_source[/utm_campaign], else tour, else '(none)'. */
export function campaignLabel(url) {
  const c = parseCampaign(url)
  if (c.ref) return `ref=${c.ref}`
  if (c.utm_source) return `utm=${c.utm_source}${c.utm_campaign ? '/' + c.utm_campaign : ''}`
  if (c.tour) return `tour=${c.tour}`
  return '(none)'
}

/** Group of a ref, e.g. rr-abc -> rr, edu-x -> edu, noam-2 -> noam. */
export function refGroup(ref) {
  const m = /^([a-z0-9]+)-/i.exec(ref ?? '')
  return m ? m[1].toLowerCase() : (ref ?? '').toLowerCase()
}

/** rows: [{ entry_url, sessions }] → sorted [{ label, sessions }]. */
export function aggregateSessionsByRef(rows) {
  const map = new Map()
  for (const r of rows) {
    const label = campaignLabel(r.entry_url)
    map.set(label, (map.get(label) ?? 0) + Number(r.sessions ?? 0))
  }
  return [...map.entries()]
    .map(([label, sessions]) => ({ label, sessions }))
    .sort((a, b) => b.sessions - a.sessions || a.label.localeCompare(b.label))
}

/**
 * Score one account (§6). `s` is the per-person aggregate:
 * { corporate, dfy, paidIntent, delivered, sharedOpen, compared, limitHit,
 *   federation3, sessions14d, waitlist, bigFile, proAuthoring, eduRef }
 * Booleans / counts; missing = 0.
 */
export function scorePql(s) {
  const reasons = []
  let score = 0
  const add = (cond, pts, why) => {
    if (cond) { score += pts; reasons.push(`${why} +${pts}`) }
  }
  add(s.corporate, 20, 'corporate')
  add((s.dfy ?? 0) > 0, 20, 'dfy')
  const intents = Math.min(Number(s.paidIntent ?? 0), 2)
  add(intents > 0, 15 * intents, 'paid_intent')
  add((s.delivered ?? 0) > 0, 15, 'delivered')
  add((s.sharedOpen ?? 0) > 0, 15, 'shared_open')
  add((s.compared ?? 0) > 0, 15, 'compared')
  add((s.limitHit ?? 0) > 0, 10, 'limit_hit')
  add((s.federation3 ?? 0) > 0, 10, 'federation>=3')
  add((s.sessions14d ?? 0) >= 3, 10, 'sessions>=3/14d')
  add((s.waitlist ?? 0) > 0, 10, 'waitlist')
  add((s.bigFile ?? 0) > 0, 5, 'ifc>100MB')
  add((s.proAuthoring ?? 0) > 0, 5, 'pro_authoring')
  return { score, reasons, pql: score >= PQL_THRESHOLD, edu: (s.eduRef ?? 0) > 0 }
}

/** HogQL: sessions per entry URL. */
export function sessionsQuery(days) {
  return `SELECT properties.$session_entry_url AS entry_url, count(DISTINCT properties.$session_id) AS sessions
FROM events
WHERE timestamp > now() - INTERVAL ${Number(days)} DAY AND properties.$session_id IS NOT NULL
GROUP BY entry_url
LIMIT 10000`
}

/** HogQL: per-account signal aggregates. Accounts = persons with account_created (anonymous never score). */
export function pqlQuery(days) {
  const d = Number(days)
  return `SELECT person_id,
  any(person.properties.email) AS email,
  countIf(event = 'account_created' AND properties.email_domain_type = 'corporate') AS corporate,
  countIf(event = 'dfy_requested') AS dfy,
  countIf(event IN ('paid_notice_clicked', 'paid_intent', 'pricing_intent')) AS paidIntent,
  countIf(event = 'honey_delivered') AS delivered,
  countIf(event = 'honey_shared_open') AS sharedOpen,
  countIf(event IN ('compare_completed', 'version_revalidated')) AS compared,
  countIf(event = 'limit_hit') AS limitHit,
  countIf(event = 'feature_used' AND properties.feature = 'federation_save' AND properties.models IN ('3-5', '6-10', '11+')) AS federation3,
  uniqIf(properties.$session_id, timestamp > now() - INTERVAL 14 DAY) AS sessions14d,
  countIf(event = 'waitlist_joined') AS waitlist,
  countIf(event IN ('file_opened', 'file_loaded') AND toFloat(properties.file_size_mb) > 100) AS bigFile,
  countIf(event IN ('file_opened', 'file_loaded') AND properties.authoring_tool_pro = true) AS proAuthoring,
  countIf(properties.$session_entry_url LIKE '%ref=edu-%' OR event LIKE 'edu_%') AS eduRef
FROM events
WHERE timestamp > now() - INTERVAL ${d} DAY
GROUP BY person_id
HAVING countIf(event = 'account_created') > 0
LIMIT 5000`
}

/** HogQL API response {columns, results} → array of objects. */
export function rowsToObjects(res) {
  const cols = res?.columns ?? []
  return (res?.results ?? []).map((row) => Object.fromEntries(cols.map((c, i) => [c, row[i]])))
}

export function renderMarkdown({ days, sessions, accounts }) {
  const lines = [`# PQL report — last ${days} days`, '', '## Sessions per campaign ref', '', '| Campaign | Sessions |', '|---|---:|']
  for (const r of sessions) lines.push(`| ${r.label} | ${r.sessions} |`)
  const scored = accounts
    .map((a) => ({ ...a, ...scorePql(a) }))
    .sort((a, b) => b.score - a.score)
  lines.push('', `## PQL accounts (threshold ${PQL_THRESHOLD})`, '', '| Account | Score | PQL | Edu | Signals |', '|---|---:|:-:|:-:|---|')
  for (const a of scored) {
    lines.push(`| ${a.email ?? a.person_id} | ${a.score} | ${a.pql ? 'yes' : ''} | ${a.edu ? 'edu' : ''} | ${a.reasons.join(', ')} |`)
  }
  lines.push('', `${scored.filter((a) => a.pql).length} PQL of ${scored.length} accounts.`)
  return lines.join('\n')
}

async function hogql(query, { key, projectId }) {
  const res = await fetch(`${POSTHOG_HOST}/api/projects/${projectId}/query/`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: { kind: 'HogQLQuery', query } }),
  })
  if (!res.ok) throw new Error(`PostHog query failed: HTTP ${res.status} ${await res.text()}`)
  return rowsToObjects(await res.json())
}

async function main() {
  const key = process.env.POSTHOG_PERSONAL_API_KEY
  const projectId = process.env.POSTHOG_PROJECT_ID
  if (!key || !projectId) {
    console.error(
      'pql-report: missing ' +
        [!key && 'POSTHOG_PERSONAL_API_KEY', !projectId && 'POSTHOG_PROJECT_ID'].filter(Boolean).join(' and ') +
        '.\nCreate a personal API key (scope: query read) at https://eu.posthog.com/settings/user-api-keys and set both env vars.',
    )
    process.exit(1)
  }
  const i = process.argv.indexOf('--days')
  const days = i > 0 ? Math.max(1, Number(process.argv[i + 1]) || 30) : 30
  const [sessionRows, accounts] = await Promise.all([
    hogql(sessionsQuery(days), { key, projectId }),
    hogql(pqlQuery(days), { key, projectId }),
  ])
  console.log(renderMarkdown({ days, sessions: aggregateSessionsByRef(sessionRows), accounts }))
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())
if (isMain) main().catch((e) => { console.error(e.message ?? e); process.exit(1) })
