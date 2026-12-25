// ifc-viewer-jobs — deliverable jobs for IFC Viewer Online (docs-planning/51-home-worker.md, D-386).
// honey_compare / honey_fix_report: the browser uploads outputs it already generated.
// large_frag: the home runner claims it, converts, uploads model.frag.
// Free plan only. Files never pass through this Worker: presigned PUT/GET straight to R2.
//
// Allowance model (Joel, 2026-12-07): server jobs are a conversion tool, not a
// recurring free tier. The trial only unlocks zero-cost capacity (free-tier
// Cloudflare + the home runner); it is never a paid plan for any paid backend.
// Guards (all env): FREE_DAILY_JOB_CAP, PAID_DAILY_JOB_CAP, STORAGE_CAP_BYTES (checked before any upload
// URL is issued), MAX_TRIALS_PER_DAY, MAX_ACTIVE_TRIALS -> 503 capacity. Each account has lifetime taste credits per kind; the
// first taste opens a trial window (TRIAL_DAYS) capped at TRIAL_JOB_CAP jobs.
// Without credits or trial: 402 { reason: 'upgrade' }.
//
// Paid plans (entitlement.js asks ifc-cloud-api, T-502): no credits; large_frag takes
// files up to 600 MB, PRO_MONTHLY_JOBS a month. They have a daily cap of their own; free and
// paid each keep a part of the storage (PAID_/FREE_STORAGE_RESERVE_BYTES).

import { presignR2 } from './presign.js'
import { paidPlan, refusedByMistake } from './entitlement.js'
import { readyEmail, expiryEmail, lifecycleEmail, pickLang } from './emails.js'

export const KINDS = {
  honey_compare: { roles: ['pdf', 'bcf', 'diff_json'], client: true },
  honey_fix_report: { roles: ['ifc', 'cert_pdf', 'report_json'], client: true },
  large_frag: { roles: ['ifc_in'], client: false },
}
const MB = 1024 * 1024
export const ROLE_MAX_BYTES = {
  pdf: 25 * MB, cert_pdf: 25 * MB, bcf: 25 * MB,
  diff_json: 5 * MB, report_json: 5 * MB,
  ifc: 150 * MB, ifc_in: 600 * MB,
}
/** ifc_in without a paid plan. The hard cap above must match MAX_IFC_BYTES of the runner. */
const FREE_IFC_IN_MAX_BYTES = 150 * MB
const MAX_FRAG_OUT = 300 * MB
const HOUR = 3_600_000
const DAY = 24 * HOUR
const LEASE_MS = 15 * 60_000
const MAX_ATTEMPTS = 2
// Lifetime of the upload URLs. 600 MB on a slow line takes well over 15 minutes.
const UPLOAD_S = 900
const IFC_UPLOAD_S = 2 * 3600
/** After its address has ended, an upload has this long to finish. Then it holds nothing and cannot be completed. */
const UPLOAD_GRACE_MS = 15 * 60_000
const uploadLifeMs = (kind) => (kind === 'large_frag' ? IFC_UPLOAD_S : UPLOAD_S) * 1000 + UPLOAD_GRACE_MS
const UPLOAD_LIFE_SQL = `CASE kind WHEN 'large_frag' THEN ${uploadLifeMs('large_frag')} ELSE ${uploadLifeMs('')} END`
// The home server was short of memory or disk: wait longer each time, then give up (about 4.5 h).
const MAX_PRESSURE = 8
const pressureWait = (n) => Math.min(n * 10, 60) * 60_000
const OUT_UPLOAD_S = 2 * 3600
/** For this long after a job ends without a result, the cron looks for files that arrived late. */
const LATE_SWEEP_MS = DAY
/** The file asked for more than one conversion may use: a second try would end the same way. */
const TOO_HEAVY = ['timeout', 'oom']
const PAID = ['pro', 'founder']
const IS_PAID_SQL = "tier IN ('pro','founder')"
export const PLANS = ['free', 'trial', 'founder', 'pro']
const ALLOWED_ORIGINS = [
  'https://www.ifcvieweronline.eu',
  'https://ifcvieweronline.eu',
  'http://localhost:5173',
  'http://localhost:4173',
]
const CLOCK_SKEW_S = 60

// Injectable for tests.
export const deps = {
  now: () => Date.now(),
  verify: (token, env) => verifyClerkToken(token, env),
  sendMail: (env, to, subject, text, extra) => sendMail(env, to, subject, text, extra),
  fetchEntitlement: (url, init) => fetch(url, init),
}

// ---- helpers ----------------------------------------------------------------
const b64urlBytes = (s) => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4))
  return Uint8Array.from(b, (c) => c.charCodeAt(0))
}
const b64urlJson = (s) => JSON.parse(new TextDecoder().decode(b64urlBytes(s)))
const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export const randomId = (nBytes = 16) => b64url(crypto.getRandomValues(new Uint8Array(nBytes)))
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const admins = (env) => String(env.ADMIN_USER_IDS ?? '').split(',').map((s) => s.trim()).filter(Boolean)
const num = (v, d) => (v !== '' && v != null && Number.isFinite(Number(v)) ? Number(v) : d)

/** "Hospital.ifc" → "Hospital.frag": the converted model keeps the user's file name. */
export const fragName = (ifcName) => `${String(ifcName ?? '').replace(/\.ifc$/i, '').trim() || 'model'}.frag`
/** ASCII fallback plus the real name (RFC 6266), so accents and CJK survive the header. */
export function attachment(name) {
  const utf8 = encodeURIComponent(name.replace(/\p{Surrogate}/gu, '_')).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
  return `attachment; filename="${name.replace(/[^\w.\- ]/g, '_')}"; filename*=UTF-8''${utf8}`
}

function cors(request) {
  const origin = request.headers.get('Origin') ?? ''
  return ALLOWED_ORIGINS.includes(origin)
    ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS', 'Access-Control-Expose-Headers': 'Content-Disposition', Vary: 'Origin' }
    : {}
}
const json = (request, body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors(request) } })

function bearer(request) {
  const auth = request.headers.get('Authorization') ?? ''
  return auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
}

// ---- Clerk (same as cf-worker/worker.js) ------------------------------------
let jwksCache = { issuer: '', at: 0, keys: [] }
async function clerkKeys(issuer) {
  if (jwksCache.issuer === issuer && Date.now() - jwksCache.at < HOUR) return jwksCache.keys
  const res = await fetch(`${issuer}/.well-known/jwks.json`)
  if (!res.ok) throw new Error(`jwks ${res.status}`)
  const { keys } = await res.json()
  jwksCache = { issuer, at: Date.now(), keys: Array.isArray(keys) ? keys : [] }
  return jwksCache.keys
}

/** Verifies a Clerk session JWT (RS256). Returns its claims, or null. */
export async function verifyClerkToken(token, env) {
  if (typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  try {
    const header = b64urlJson(parts[0])
    const claims = b64urlJson(parts[1])
    if (header.alg !== 'RS256') return null
    const issuer = env.CLERK_ISSUER
    if (!issuer || claims.iss !== issuer) return null
    const now = Math.floor(Date.now() / 1000)
    if (typeof claims.exp !== 'number' || claims.exp < now - CLOCK_SKEW_S) return null
    if (typeof claims.nbf === 'number' && claims.nbf > now + CLOCK_SKEW_S) return null
    if (claims.azp && !ALLOWED_ORIGINS.includes(claims.azp)) return null
    if (typeof claims.sub !== 'string' || !claims.sub.startsWith('user_')) return null
    const jwk = (await clerkKeys(issuer)).find((k) => k.kid === header.kid)
    if (!jwk) return null
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'])
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64urlBytes(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`))
    return ok ? claims : null
  } catch {
    return null
  }
}

/** Length-checked constant-time compare for the runner secret (>= 32 chars). */
function sameSecret(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length || b.length < 32) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

// ---- kill-switch (KV read, 60 s memory cache) -------------------------------
let flagCache = new Map()
export function resetCaches() { flagCache = new Map(); jwksCache = { issuer: '', at: 0, keys: [] } }
async function flag(env, key) {
  const hit = flagCache.get(key)
  const now = deps.now()
  if (hit && now - hit.at < 60_000) return hit.v
  let v = false
  try { v = env.JOBS_FLAGS ? (await env.JOBS_FLAGS.get(key)) != null : false } catch { v = false }
  flagCache.set(key, { v, at: now })
  return v
}
const killed = async (env, kind) => (await flag(env, 'jobs:off')) || (await flag(env, `jobs:off:${kind}`))

async function limited(binding, key) {
  if (!binding?.limit) return false
  try { return !(await binding.limit({ key })).success } catch { return false }
}

// ---- mail (T-410b: templates in emails.js) ----------------------------------
// extra: { html, unsubUrl } -> HTML alternative + List-Unsubscribe headers.
export async function sendMail(env, to, subject, text, extra = {}) {
  if (!env.RESEND_API_KEY || !env.JOBS_MAIL_FROM) return false
  const body = { from: env.JOBS_MAIL_FROM, to: [to], subject, text }
  if (extra.html) body.html = extra.html
  if (extra.unsubUrl) body.headers = { 'List-Unsubscribe': `<${extra.unsubUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return res.ok
}
const shareBase = (env, request) => (request ? new URL(request.url).origin : String(env.JOBS_URL || '').replace(/\/$/, ''))
const unsubSecret = (env) => env.JOBS_UNSUB_SECRET || ''
const normEmail = (e) => String(e ?? '').trim().toLowerCase()
export async function unsubToken(secret, email) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return b64url(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(normEmail(email)))))
}
async function unsubUrl(env, base, email) {
  const secret = unsubSecret(env)
  if (!secret) return null
  return `${base}/u?e=${encodeURIComponent(normEmail(email))}&t=${await unsubToken(secret, email)}`
}
const isUnsubscribed = async (env, email) => !!(await env.DB.prepare('SELECT 1 AS x FROM unsubscribes WHERE email=?').bind(normEmail(email)).first())

/** Emails sent since UTC midnight (ready + expiry notices + lifecycle). */
async function mailsToday(env) {
  const d = new Date(deps.now()); const dayStart = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
  const r = await env.DB.prepare(`SELECT
    (SELECT COUNT(*) FROM jobs WHERE email_sent_at>=?) + (SELECT COUNT(*) FROM jobs WHERE expiry_notice_at>=?) +
    (SELECT COUNT(*) FROM mail_log WHERE sent_at>=?) AS n`).bind(dayStart, dayStart, dayStart).first()
  return r?.n ?? 0
}
const underCap = async (env) => (await mailsToday(env)) < num(env.DAILY_MAIL_CAP, 50)
const parseSummary = (s) => { try { return s ? JSON.parse(s) : null } catch { return null } }

async function mailReady(env, job, base) {
  if (!(await underCap(env))) return false
  const u = await unsubUrl(env, base, job.email)
  if (!u) return false // never send without an unsubscribe link
  if (await isUnsubscribed(env, job.email)) return false
  const m = readyEmail({ lang: job.locale, shareUrl: `${base}/s/${job.share_id}`, expiresAt: job.expires_at, summary: parseSummary(job.summary), unsubUrl: u,
    modelName: job.kind === 'large_frag' ? parseFiles(job)[0]?.name : null })
  const ok = await deps.sendMail(env, job.email, m.subject, m.text, { html: m.html, unsubUrl: u })
  if (ok) await env.DB.prepare('UPDATE jobs SET email_sent_at=? WHERE id=?').bind(deps.now(), job.id).run()
  return ok
}

/** Trial lifecycle: day 3, 10, 14 (ended + founder offer), 30. Each stage once (mail_log PK). */
const STAGE_DAYS = { trial_d3: 3, trial_d10: 10, trial_d30: 30 }
const STAGES = ['trial_d3', 'trial_d10', 'trial_d14', 'trial_d30']
export async function trialMails(env, base) {
  const now = deps.now()
  const trialDays = num(env.TRIAL_DAYS, 14)
  const rows = (await env.DB.prepare(`SELECT a.user_id, a.plan, a.trial_until,
      (SELECT email FROM jobs j WHERE j.user_id=a.user_id ORDER BY created_at DESC LIMIT 1) AS email,
      (SELECT locale FROM jobs j WHERE j.user_id=a.user_id ORDER BY created_at DESC LIMIT 1) AS locale
    FROM accounts a WHERE a.trial_until IS NOT NULL AND a.plan NOT IN ('pro','founder') AND a.trial_until>?
      AND a.user_id NOT IN (SELECT user_id FROM entitlements WHERE paid=1)`)
    .bind(now - (30 - trialDays + 2) * DAY).all()).results ?? []
  const offer = Date.parse(env.FOUNDER_OFFER_UNTIL ?? '')
  let sent = 0
  for (const a of rows) {
    if (!a.email) continue
    const start = a.trial_until - trialDays * DAY
    const at = (s) => (s === 'trial_d14' ? a.trial_until : start + STAGE_DAYS[s] * DAY)
    // Latest due stage only: earlier unsent ones are skipped, never sent late.
    let due = null
    for (let i = 0; i < STAGES.length; i++) {
      const next = i + 1 < STAGES.length ? at(STAGES[i + 1]) : Infinity
      if (now >= at(STAGES[i]) && now < next) due = STAGES[i]
    }
    if (!due) continue
    const done = await env.DB.prepare('SELECT 1 AS x FROM mail_log WHERE user_id=? AND kind=?').bind(a.user_id, due).first()
    if (done || (await isUnsubscribed(env, a.email))) continue
    if (!(await underCap(env))) break
    const u = await unsubUrl(env, base, a.email)
    if (!u) break
    const lang = pickLang(a.locale)
    const m = lifecycleEmail(due, {
      lang, trialUntil: a.trial_until, offerUntil: Number.isFinite(offer) && offer > now ? offer : null,
      pricingUrl: new URL(`${lang === 'en' ? '' : lang + '/'}pricing/`, env.APP_URL || 'https://www.ifcvieweronline.eu/').href, unsubUrl: u,
    })
    // Claim first: a crash between send and mark can never double-send.
    const claim = await env.DB.prepare('INSERT OR IGNORE INTO mail_log (user_id, kind, sent_at) VALUES (?,?,?)').bind(a.user_id, due, now).run()
    if ((claim.meta?.changes ?? 0) !== 1) continue
    const ok = await deps.sendMail(env, a.email, m.subject, m.text, { html: m.html, unsubUrl: u }).catch(() => false)
    if (ok) sent++
    else await env.DB.prepare('DELETE FROM mail_log WHERE user_id=? AND kind=?').bind(a.user_id, due).run()
  }
  return sent
}

// GET only shows a confirm form (link scanners must not unsubscribe); POST
// (form or RFC 8058 one-click) unsubscribes.
async function unsubscribeRoute(request, env, url) {
  const email = normEmail(url.searchParams.get('e'))
  const token = url.searchParams.get('t') ?? ''
  const secret = unsubSecret(env)
  const want = secret && email ? await unsubToken(secret, email) : ''
  const page = (inner, status) => new Response(`<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width">${inner}`, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } })
  if (!want || !sameSecret(token, want)) return page('<p>This unsubscribe link is not valid. Reply to any of our emails and we will remove you by hand.</p>', 400)
  if (request.method === 'GET') {
    return page(`<p>Stop emails from IFC Viewer Online to ${escapeHtml(email)}?</p><form method="post" action="${escapeHtml(url.pathname + url.search)}"><button type="submit">Unsubscribe</button></form>`, 200)
  }
  await env.DB.prepare('INSERT OR IGNORE INTO unsubscribes (email, at) VALUES (?,?)').bind(email, deps.now()).run()
  return page('<p>Done. You will not get more emails from IFC Viewer Online.</p>', 200)
}

// ---- accounts / allowance ---------------------------------------------------
async function account(env, userId) {
  await env.DB.prepare("INSERT OR IGNORE INTO accounts (user_id, plan, trial_jobs, created_at) VALUES (?, 'free', 0, ?)").bind(userId, deps.now()).run()
  return env.DB.prepare('SELECT * FROM accounts WHERE user_id=?').bind(userId).first()
}
const trialActive = (acc, now) => acc?.trial_until != null && acc.trial_until > now
/** Effective plan: a lapsed trial is free again; admins (done-for-you) count as pro. */
function effectivePlan(env, acc, userId, now) {
  if (admins(env).includes(userId)) return 'pro'
  if (PAID.includes(acc?.plan)) return acc.plan
  return trialActive(acc, now) ? 'trial' : 'free'
}
/** The company active in a verified Clerk session: `o.id` in v2 tokens, `org_id` in v1. '' = none. */
const sessionOrg = (claims) => [claims.o?.id, claims.org_id].find((id) => typeof id === 'string' && id) ?? ''
/**
 * The caller's account row, plan now, and `company`: the Project company whose shared
 * month applies while it is active in the session, even for someone with a paid plan of
 * their own. A plan found by the API is never written to accounts, so it ends when it lapses.
 */
async function callerPlan(env, claims, token) {
  const now = deps.now()
  const userId = claims.sub, orgId = sessionOrg(claims)
  const acc = await account(env, userId)
  const known = effectivePlan(env, acc, userId, now)
  const marked = PAID.includes(known)
  if (marked && (admins(env).includes(userId) || !orgId)) return { acc, plan: known, company: null }
  const { paid, company, mistake } = await paidPlan(env, { userId, orgId }, token, { now, fetch: deps.fetchEntitlement })
  if (mistake) {
    await tellOwner(env, 'plans_refused', 'Paid plans are not being recognised',
      `The API (/entitlement) refuses several paying customers (last status: ${mistake}). Probably a wrong address or settings, not the customers. They keep their last known plan for up to 72 hours. Check ENTITLEMENT_BINDING or ENTITLEMENT_URL, and the API.`)
  }
  return { acc, plan: paid && !marked ? 'pro' : known, company }
}
const maxIfcIn = (plan) => (PAID.includes(plan) ? ROLE_MAX_BYTES.ifc_in : FREE_IFC_IN_MAX_BYTES)

// Paid conversions this calendar month (UTC): the jobs that still hold charge='monthly'.
// A refund clears it (failJob, revoke), so a later change of status cannot count the job again.
// jobs.org_id is set when a company's plan applied: the job counts for the whole company
// and not for the person who sent it.
const ofPayer = (company) => (company ? 'org_id=?' : 'user_id=? AND org_id IS NULL')
const monthlyUsedSql = (company) => `SELECT COUNT(*) AS n FROM jobs WHERE ${ofPayer(company)} AND created_at>=? AND charge='monthly'`
// Jobs a payer created today, whatever became of them, and what its live results take.
const payerDaySql = (company) => `SELECT COUNT(*) AS n FROM jobs WHERE ${ofPayer(company)} AND created_at>=?`
const payerStoredSql = (company, now) => `SELECT COALESCE(SUM(out_bytes),0) AS n FROM jobs WHERE ${ofPayer(company)} AND ${holdsSql(now)}`
const payerOpenSql = (company, now) => `SELECT COUNT(*) AS n FROM jobs WHERE ${ofPayer(company)} AND ${openSql(now)}`
/** The month that applies: `payer` (company or person) and its limit. */
function month(env, { company }, userId, now) {
  const d = new Date(now)
  return {
    company, payer: company ?? userId,
    limit: company ? num(env.PROJECT_MONTHLY_JOBS, 150) : num(env.PRO_MONTHLY_JOBS, 20),
    start: Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1), resetsAt: Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1),
  }
}
const monthlyUsed = async (env, m) => (await env.DB.prepare(monthlyUsedSql(m.company)).bind(m.payer, m.start).first())?.n ?? 0
/** Marks an answer whose count is the company's, so the web does not say "you have used". */
const shared = (m) => (m.company ? { company: true } : {})
const shareDays = (env, tier) => (PAID.includes(tier) ? num(env.PRO_SHARE_DAYS, 90) : num(env.FREE_SHARE_DAYS, 7))

/**
 * Consumes the right allowance atomically. Order: paid plan (large_frag counts
 * against the month when the job row is inserted; admins: no limit) -> active trial
 * (cap) -> lifetime taste credit for this kind (the first one opens the trial,
 * counting as one of its jobs). Otherwise { error: 'upgrade' }.
 */
export async function chargeJob(env, { acc, plan }, userId, kind, jobId) {
  const now = deps.now()
  if (PAID.includes(plan)) return { tier: plan, charge: kind === 'large_frag' && !admins(env).includes(userId) ? 'monthly' : null }
  if (plan === 'trial') {
    const r = await env.DB.prepare('UPDATE accounts SET trial_jobs=trial_jobs+1 WHERE user_id=? AND trial_until>? AND trial_jobs<?')
      .bind(userId, now, num(env.TRIAL_JOB_CAP, 3)).run()
    if ((r.meta?.changes ?? 0) === 1) return { tier: 'trial', charge: 'trial' }
  }
  if (acc.trial_until == null) {
    // Opening a trial: global budget guards first, so a rush of sign-ups never spends.
    const dayStart = now - (now % DAY)
    const t = await env.DB.prepare('SELECT SUM(trial_until-?>=?) AS today, SUM(trial_until>?) AS active FROM accounts WHERE trial_until IS NOT NULL')
      .bind(num(env.TRIAL_DAYS, 14) * DAY, dayStart, now).first()
    if ((t?.today ?? 0) >= num(env.MAX_TRIALS_PER_DAY, 5) || (t?.active ?? 0) >= num(env.MAX_ACTIVE_TRIALS, 30)) return { error: 'capacity' }
  }
  const r = await env.DB.prepare(`INSERT INTO taste (user_id, kind, job_id, used_at)
    SELECT ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM taste WHERE user_id=? AND kind=?) < ?`)
    .bind(userId, kind, jobId, now, userId, kind, num(env.TASTE_CREDITS, 1)).run()
  if ((r.meta?.changes ?? 0) !== 1) return { error: 'upgrade' }
  if (acc.trial_until == null) {
    await env.DB.prepare("UPDATE accounts SET plan='trial', trial_until=?, trial_jobs=1 WHERE user_id=? AND trial_until IS NULL")
      .bind(now + num(env.TRIAL_DAYS, 14) * DAY, userId).run()
    return { tier: 'trial', charge: 'taste' }
  }
  return { tier: trialActive(acc, now) ? 'trial' : 'free', charge: 'taste' }
}

/** Gives back what chargeJob took for a job that was then not created. */
async function refund(env, job) {
  if (job.charge === 'taste') await env.DB.prepare('DELETE FROM taste WHERE job_id=?').bind(job.id).run()
  if (job.charge === 'trial') await env.DB.prepare('UPDATE accounts SET trial_jobs=MAX(trial_jobs-1,0) WHERE user_id=?').bind(job.user_id).run()
}

async function quota(env, claims, token) {
  const userId = claims.sub
  const caller = await callerPlan(env, claims, token)
  const { acc, plan } = caller
  let monthly = null
  if (PAID.includes(plan) && !admins(env).includes(userId)) {
    const m = month(env, caller, userId, deps.now())
    const n = await monthlyUsed(env, m)
    monthly = { used: n, limit: m.limit, remaining: Math.max(m.limit - n, 0), resetsAt: m.resetsAt, ...shared(m) }
  }
  const rows = (await env.DB.prepare('SELECT kind, COUNT(*) AS n FROM taste WHERE user_id=? GROUP BY kind').bind(userId).all()).results ?? []
  const used = Object.fromEntries(rows.map((r) => [r.kind, r.n]))
  const credits = num(env.TASTE_CREDITS, 1)
  const taste = (kind) => ({ used: used[kind] ?? 0, limit: credits, remaining: Math.max(credits - (used[kind] ?? 0), 0) })
  return {
    plan,
    trial: { until: acc?.trial_until ?? null, active: plan === 'trial', used: acc?.trial_jobs ?? 0, limit: num(env.TRIAL_JOB_CAP, 3), days: num(env.TRIAL_DAYS, 14) },
    taste: { compare: taste('honey_compare'), fix: taste('honey_fix_report'), frag: taste('large_frag') },
    // large_frag: conversions left this month (null = not counted by month) and largest file.
    monthly: { frag: monthly },
    maxBytes: { frag: maxIfcIn(plan) },
    retentionDays: shareDays(env, plan),
    killed: {
      all: await flag(env, 'jobs:off'),
      compare: await flag(env, 'jobs:off:honey_compare'),
      fix: await flag(env, 'jobs:off:honey_fix_report'),
      frag: await flag(env, 'jobs:off:large_frag'),
    },
  }
}

async function deleteKeys(env, files) {
  const keys = [...new Set((files ?? []).map((f) => f.key).filter(Boolean))]
  if (keys.length && env.BUCKET) { try { await env.BUCKET.delete(keys) } catch { /* lifecycle rules are the backstop */ } }
}
const parseFiles = (job) => { try { return JSON.parse(job.files || '[]') } catch { return [] } }

export function validateFiles(kind, files) {
  const spec = KINDS[kind]
  if (!spec) return 'bad_kind'
  if (!Array.isArray(files) || files.length === 0 || files.length > spec.roles.length) return 'bad_files'
  const seen = new Set()
  for (const f of files) {
    if (!f || !spec.roles.includes(f.role) || seen.has(f.role)) return 'bad_role'
    seen.add(f.role)
    if (!Number.isInteger(f.bytes) || f.bytes <= 0 || f.bytes > ROLE_MAX_BYTES[f.role]) return 'bad_size'
    if (typeof f.name !== 'string' || !f.name || f.name.length > 200) return 'bad_name'
    if (typeof f.type !== 'string' || !/^[\w.+-]+\/[\w.+-]+$/.test(f.type)) return 'bad_type'
  }
  return null
}

const CAPACITY_MESSAGE = 'We are at capacity for free deliverables right now. Join the waitlist and we will email you as soon as a slot opens.'
// Budget guard tripped: refuse honestly, never spend.
const PAID_CAPACITY_MESSAGE = 'We are at capacity right now. This does not use up your monthly allowance. Try again in a few hours.'
const capacity = (request, paid = false) => json(request, { reason: 'capacity', message: paid ? PAID_CAPACITY_MESSAGE : CAPACITY_MESSAGE }, 503)
// An upload that never arrives stops holding space at its end, without waiting for the cron.
const openSql = (now) => `(status='uploading' AND created_at>${Math.trunc(now)}-${UPLOAD_LIFE_SQL})`
const holdsSql = (now) => `(status IN ('queued','running','done') OR ${openSql(now)})`
const storedSql = (now) => `SELECT COALESCE(SUM(in_bytes+out_bytes),0) AS n FROM jobs WHERE ${holdsSql(now)}`

// ---- user routes ------------------------------------------------------------
async function createJob(request, env, claims, token) {
  let body
  try { body = await request.json() } catch { return json(request, { error: 'bad_json' }, 400) }
  const { kind, files, meta } = body ?? {}
  const bad = validateFiles(kind, files)
  if (bad) return json(request, { error: bad }, 400)
  if (await killed(env, kind)) return json(request, { reason: 'paused' }, 503)
  if (typeof claims.email !== 'string' || !claims.email.includes('@')) return json(request, { error: 'no_email' }, 400)
  if (await limited(env.JOBS_LIMITER, claims.sub)) return json(request, { reason: 'rate' }, 429)

  const now = deps.now()
  const caller = await callerPlan(env, claims, token)
  const isPaid = PAID.includes(caller.plan)
  // Before anything is charged: a file over the limit costs no credit and opens no trial.
  const maxBytes = maxIfcIn(caller.plan)
  if (files.some((f) => f.role === 'ifc_in' && f.bytes > maxBytes)) return json(request, { reason: 'upgrade', maxBytes }, 402)

  const dayStart = now - (now % DAY)
  const total = files.reduce((s, f) => s + f.bytes, 0)
  const client = KINDS[kind].client
  const company = isPaid ? caller.company : null
  const payer = company ?? claims.sub
  const admin = admins(env).includes(claims.sub)
  const m = month(env, { company }, claims.sub, now)

  // Free and paid jobs have a day of their own, and a part of the storage the other cannot take.
  const side = isPaid ? IS_PAID_SQL : `NOT ${IS_PAID_SQL}`
  const storageCap = num(env.STORAGE_CAP_BYTES, 8 * 1024 * MB)
  const sideCap = storageCap - (isPaid ? num(env.FREE_STORAGE_RESERVE_BYTES, Math.floor(storageCap / 4)) : num(env.PAID_STORAGE_RESERVE_BYTES, Math.floor(storageCap / 2)))
  const whose = shared({ company })
  const busy = () => capacity(request, isPaid)
  // Each limit: what is used now, what this job adds, the most there may be, and the answer.
  const limits = [
    ...(isPaid && kind === 'large_frag' && !admin
      ? [{ sql: monthlyUsedSql(company), args: [payer, m.start], add: 1, max: m.limit, refuse: () => json(request, { reason: 'monthly_cap', limit: m.limit, resetsAt: m.resetsAt, ...whose }, 429) }] : []),
    // One payer (a person, or a company as a whole) cannot take the day or the storage of the rest.
    ...(admin ? [] : [
      { sql: payerDaySql(company), args: [payer, dayStart], add: 1, max: num(env.PAYER_DAILY_JOB_CAP, 10),
        refuse: (_used, max) => json(request, { reason: 'daily_cap', limit: max, resetsAt: dayStart + DAY, ...whose }, 429) },
      { sql: payerOpenSql(company, now), args: [payer], add: 1, max: num(env.PAYER_OPEN_UPLOADS, 2),
        refuse: async (_used, max) => {
          const first = await env.DB.prepare(`SELECT MIN(created_at+${UPLOAD_LIFE_SQL}) AS at FROM jobs WHERE ${ofPayer(company)} AND ${openSql(now)}`).bind(payer).first()
          return json(request, { reason: 'uploads_open', limit: max, resetsAt: first?.at ?? now, ...whose }, 429)
        } },
    ]),
    // A conversion's result has no size yet: it needs some room left.
    ...(isPaid && !admin
      ? [{ sql: payerStoredSql(company, now), args: [payer], add: client ? total : 1, max: company ? num(env.COMPANY_STORAGE_BYTES, 2048 * MB) : num(env.PAYER_STORAGE_BYTES, 1024 * MB),
          refuse: (used, max) => json(request, { reason: 'storage_full', usedBytes: used, limitBytes: max, ...whose }, 409) }] : []),
    { sql: `SELECT COUNT(*) AS n FROM jobs WHERE created_at>=? AND ${side}`, args: [dayStart], add: 1, max: isPaid ? num(env.PAID_DAILY_JOB_CAP, 60) : num(env.FREE_DAILY_JOB_CAP, 20), refuse: busy },
    { sql: `${storedSql(now)} AND ${side}`, args: [], add: total, max: sideCap, refuse: busy },
    { sql: storedSql(now), args: [], add: total, max: storageCap, refuse: busy },
  ]
  const refusal = async () => {
    const used = await env.DB.prepare(`SELECT ${limits.map((l, i) => `(${l.sql}) AS n${i}`).join(', ')}`).bind(...limits.flatMap((l) => l.args)).first()
    const i = limits.findIndex((l, k) => used[`n${k}`] + l.add > l.max)
    return i < 0 ? null : limits[i].refuse(used[`n${i}`], limits[i].max)
  }
  const refused = await refusal()
  if (refused) return refused

  const id = randomId(12)
  const paid = await chargeJob(env, caller, claims.sub, kind, id)
  if (paid.error === 'capacity') return capacity(request)
  if (paid.error) return json(request, { reason: 'upgrade' }, 402)

  const storedFiles = files.map((f) => ({
    role: f.role, name: f.name, bytes: f.bytes, type: f.type,
    key: `${client ? 'out' : 'in'}/${id}/${f.role}`,
  }))
  const ref = typeof meta?.ref === 'string' ? meta.ref.slice(0, 64) : null
  const locale = typeof meta?.locale === 'string' ? meta.locale.slice(0, 8) : null
  const summary = meta?.summary && typeof meta.summary === 'object'
    ? JSON.stringify(Object.fromEntries(['elements', 'issues', 'changes'].filter((k) => Number.isFinite(Number(meta.summary[k]))).map((k) => [k, Number(meta.summary[k])])))
    : null
  // One statement checks and inserts, so parallel requests cannot pass a limit together.
  const ins = await env.DB.prepare(`INSERT INTO jobs (id,user_id,email,kind,status,created_at,updated_at,attempts,files,in_bytes,out_bytes,ref,locale,tier,charge,summary,org_id)
    SELECT ?,?,?,?,'uploading',?,?,0,?,?,?,?,?,?,?,?,?
    WHERE ${limits.map((l) => `(${l.sql})+?<=?`).join(' AND ')}`)
    .bind(id, claims.sub, claims.email, kind, now, now, JSON.stringify(storedFiles), client ? 0 : total, client ? total : 0, ref, locale, paid.tier, paid.charge, summary, company,
      ...limits.flatMap((l) => [...l.args, l.add, l.max])).run()
  if ((ins.meta?.changes ?? 0) !== 1) {
    await refund(env, { id, user_id: claims.sub, charge: paid.charge })
    return (await refusal()) ?? busy()
  }
  const uploads = await Promise.all(storedFiles.map(async (f) => ({
    role: f.role, key: f.key,
    url: await presignR2(env, 'PUT', f.key, { expiresIn: f.role === 'ifc_in' ? IFC_UPLOAD_S : UPLOAD_S, headers: { 'content-length': f.bytes, 'content-type': f.type }, date: new Date(now) }),
  })))
  return json(request, { jobId: id, tier: paid.tier, uploads }, 201)
}

async function ownedJob(env, id, userId) {
  const job = await env.DB.prepare('SELECT * FROM jobs WHERE id=?').bind(id).first()
  return job && job.user_id === userId ? job : null
}

const changed = (r) => (r?.meta?.changes ?? 0) === 1

// Failed jobs from before this mark were all given back, and still say taste or trial.
const KEPT = ':kept'

/**
 * Final failure, only from the status the caller read; false when the job has moved on.
 * One transaction gives the allowance back and closes the job, so it is given back once.
 * A free job that was too heavy keeps its charge, marked KEPT: the conversion was done in full.
 */
async function failJob(env, job, errorKind, { lapsed = false } = {}) {
  const keep = TOO_HEAVY.includes(errorKind) && !PAID.includes(job.tier)
  // `lapsed` (cron): and only while the runner has not renewed its lease.
  const at = `id=? AND status=?${lapsed ? ' AND lease_until<?' : ''}`
  const from = [job.id, job.status, ...(lapsed ? [deps.now()] : [])]
  const close = env.DB.prepare(`UPDATE jobs SET status='failed', charge=${keep ? `charge||'${KEPT}'` : 'NULL'}, error_kind=?, updated_at=?, lease_until=NULL WHERE ${at}`).bind(errorKind, deps.now(), ...from)
  const done = await env.DB.batch(keep ? [close] : [
    env.DB.prepare(`DELETE FROM taste WHERE job_id=(SELECT id FROM jobs WHERE ${at} AND charge='taste')`).bind(...from),
    env.DB.prepare(`UPDATE accounts SET trial_jobs=MAX(trial_jobs-1,0) WHERE user_id=(SELECT user_id FROM jobs WHERE ${at} AND charge='trial')`).bind(...from),
    close,
  ])
  return changed(done.at(-1))
}

/** The job is no longer in the state this request started from. */
async function movedOn(request, env, id) {
  const now = await env.DB.prepare('SELECT status FROM jobs WHERE id=?').bind(id).first()
  return json(request, { error: 'bad_state', status: now?.status ?? null }, 409)
}

async function completeJob(request, env, claims, id) {
  const job = await ownedJob(env, id, claims.sub)
  if (!job) return json(request, { error: 'not_found' }, 404)
  if (job.status !== 'uploading') return json(request, { error: 'bad_state', status: job.status }, 409)
  const files = parseFiles(job)
  if (deps.now() >= job.created_at + uploadLifeMs(job.kind)) {
    // Its space was given to others when its time ended.
    if (!(await failJob(env, job, 'upload_abandoned'))) return movedOn(request, env, id)
    await deleteAll(env, job)
    return json(request, { error: 'upload_expired' }, 400)
  }
  for (const f of files) {
    const head = await env.BUCKET.head(f.key)
    if (!head || head.size !== f.bytes) {
      if (!(await failJob(env, job, 'upload_mismatch'))) return movedOn(request, env, id)
      await deleteKeys(env, files)
      return json(request, { error: 'upload_mismatch', role: f.role }, 400)
    }
  }
  const now = deps.now()
  if (KINDS[job.kind].client) {
    const shareId = randomId(16)
    const expires = now + shareDays(env, job.tier) * DAY
    const done = await env.DB.prepare("UPDATE jobs SET status='done', share_id=?, expires_at=?, updated_at=? WHERE id=? AND status='uploading'").bind(shareId, expires, now, id).run()
    if (!changed(done)) return movedOn(request, env, id)
    await mailReady(env, { ...job, share_id: shareId, expires_at: expires }, shareBase(env, request)).catch(() => false)
    return json(request, { jobId: id, status: 'done', shareId, expiresAt: expires })
  }
  const queued = await env.DB.prepare("UPDATE jobs SET status='queued', updated_at=? WHERE id=? AND status='uploading'").bind(now, id).run()
  if (!changed(queued)) return movedOn(request, env, id)
  return json(request, { jobId: id, status: 'queued' })
}

const publicJob = (j) => ({
  id: j.id, kind: j.kind, status: j.status, tier: j.tier, createdAt: j.created_at, expiresAt: j.expires_at,
  shareId: j.status === 'done' ? j.share_id : null, opens: j.opens, errorKind: j.error_kind,
  // Whether this job used up a free conversion or send (false once it is given back).
  // A failed job counts only when marked KEPT, also after its owner deletes it.
  counted: String(j.charge).endsWith(KEPT) || (j.status !== 'failed' && (j.charge === 'taste' || j.charge === 'trial')),
  files: parseFiles(j).map((f) => ({ role: f.role, name: f.name, bytes: f.bytes, ...(f.role === 'frag' ? { revision: f.revision ?? null } : {}) })),
})

const fragKey = (id) => `out/${id}/model.frag`
/** Every place a job may have a file in R2, whatever its row says now. */
function allKeys(job) {
  const spec = KINDS[job.kind]
  const roles = (spec?.roles ?? []).map((role) => ({ key: `${spec.client ? 'out' : 'in'}/${job.id}/${role}` }))
  return [...parseFiles(job), ...roles, ...(job.kind === 'large_frag' ? [{ key: fragKey(job.id) }] : [])]
}
const deleteAll = (env, job) => deleteKeys(env, allKeys(job))

async function revoke(env, job) {
  // Cancelled before converting: it was not a conversion, so the month gets it back.
  await env.DB.prepare(`UPDATE jobs SET status='revoked', updated_at=?, lease_until=NULL,
    charge=CASE WHEN charge='monthly' AND status IN ('uploading','queued') THEN NULL ELSE charge END
    WHERE id=? AND status IN ('uploading','queued','running','done','failed')`).bind(deps.now(), job.id).run()
  await deleteAll(env, job)
}

// ---- runner routes ----------------------------------------------------------
async function runnerRoute(request, env, parts) {
  if (!sameSecret(bearer(request), env.RUNNER_TOKEN)) return json(request, { error: 'unauthorized' }, 401)
  const now = deps.now()
  if (parts[0] === 'claim' && request.method === 'POST') {
    if (await killed(env, 'large_frag')) return new Response(null, { status: 204 })
    // Atomic claim; priority pro/founder, then trial, then free; oldest first.
    // On a queued job, lease_until is "not before" (see host_pressure).
    const job = await env.DB.prepare(`UPDATE jobs SET status='running', lease_until=?, updated_at=?
      WHERE id=(SELECT id FROM jobs WHERE kind='large_frag' AND status='queued' AND attempts<? AND (lease_until IS NULL OR lease_until<=?)
        ORDER BY CASE tier WHEN 'pro' THEN 0 WHEN 'founder' THEN 0 WHEN 'trial' THEN 1 ELSE 2 END, created_at LIMIT 1)
      AND status='queued' RETURNING *`).bind(now + LEASE_MS, now, MAX_ATTEMPTS, now).first()
    if (!job) return new Response(null, { status: 204 })
    const inFile = parseFiles(job).find((f) => f.role === 'ifc_in')
    const outKey = fragKey(job.id)
    return json(request, {
      jobId: job.id,
      inUrl: await presignR2(env, 'GET', inFile.key, { expiresIn: 900, date: new Date(now) }),
      outUrl: await presignR2(env, 'PUT', outKey, { expiresIn: OUT_UPLOAD_S, headers: { 'content-type': 'application/octet-stream' }, date: new Date(now) }),
      maxOutBytes: MAX_FRAG_OUT,
    })
  }
  const id = parts[0]
  const job = id ? await env.DB.prepare('SELECT * FROM jobs WHERE id=?').bind(id).first() : null
  if (!job || job.kind !== 'large_frag') return json(request, { error: 'not_found' }, 404)
  if (job.status !== 'running') {
    // Cancelled or given up while it converted: nobody will ever open the result.
    if (parts[1] === 'done' && ['revoked', 'failed'].includes(job.status)) await deleteAll(env, job)
    return json(request, { error: 'bad_state', status: job.status }, 409)
  }
  const inFiles = parseFiles(job)
  if (parts[1] === 'heartbeat' && request.method === 'POST') {
    const beat = await env.DB.prepare("UPDATE jobs SET lease_until=?, updated_at=? WHERE id=? AND status='running'").bind(now + LEASE_MS, now, id).run()
    if (!changed(beat)) return movedOn(request, env, id)
    return json(request, { ok: true })
  }
  if (parts[1] === 'done' && request.method === 'POST') {
    const outKey = fragKey(id)
    const head = await env.BUCKET.head(outKey)
    if (!head || head.size <= 0 || head.size > MAX_FRAG_OUT) {
      if (!(await failJob(env, job, 'bad_output'))) return movedOn(request, env, id)
      await deleteKeys(env, [...inFiles, { key: outKey }])
      return json(request, { error: 'bad_output' }, 400)
    }
    let body = {}
    try { body = await request.json() } catch { /* a runner from before revisions */ }
    // CONVERTER_REVISION (src/lib/ifc-importer-classes.ts) the model was made with; null = not said, so an old one.
    const revision = Number.isInteger(body?.revision) && body.revision > 0 ? body.revision : null
    const shareId = randomId(16)
    const expires = now + shareDays(env, job.tier) * DAY
    const files = [{ role: 'frag', revision, name: fragName(inFiles.find((f) => f.role === 'ifc_in')?.name), bytes: head.size, type: 'application/octet-stream', key: outKey }]
    const delivered = await env.DB.prepare("UPDATE jobs SET status='done', share_id=?, expires_at=?, out_bytes=?, in_bytes=0, files=?, lease_until=NULL, updated_at=? WHERE id=? AND status='running'")
      .bind(shareId, expires, head.size, JSON.stringify(files), now, id).run()
    if (!changed(delivered)) return movedOn(request, env, id)
    await deleteKeys(env, inFiles)
    await mailReady(env, { ...job, share_id: shareId, expires_at: expires }, shareBase(env, request)).catch(() => false)
    return json(request, { ok: true, shareId })
  }
  if (parts[1] === 'fail' && request.method === 'POST') {
    let body = {}
    try { body = await request.json() } catch { /* empty body */ }
    const errorKind = String(body?.errorKind ?? 'error').slice(0, 32)
    const pressure = (job.pressure ?? 0) + 1
    if (errorKind === 'host_pressure' && pressure < MAX_PRESSURE) {
      // Our host was busy: back to the queue after a pause, no attempt spent. Others go first meanwhile.
      const back = await env.DB.prepare("UPDATE jobs SET status='queued', pressure=?, lease_until=?, updated_at=? WHERE id=? AND status='running'").bind(pressure, now + pressureWait(pressure), now, id).run()
      return changed(back) ? json(request, { ok: true, status: 'queued' }) : movedOn(request, env, id)
    }
    if (!(await failJob(env, job, errorKind))) return movedOn(request, env, id)
    await deleteAll(env, job)
    return json(request, { ok: true, status: 'failed' })
  }
  return json(request, { error: 'not_found' }, 404)
}

// ---- share page -------------------------------------------------------------
const SHARE_HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store',
}
const CSP = "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"

const SHARE_I18N = {
  en: {
    kicker: 'Shared deliverable', compare: 'Revision report', fix: 'Fixed IFC model', frag: 'Model ready to open',
    changes: (n) => `${n} change${n === 1 ? '' : 's'} between the two revisions`, issues: (n) => `${n} issue${n === 1 ? '' : 's'} found`,
    elements: (n) => `${n} elements`, files: 'Files', open: 'Open in the viewer', until: (d) => `available until ${d}`,
    private: 'Private link: anyone who has it can download these files. Search engines do not index it.',
    made: 'Made with', cta: 'Compare your own revisions for free', ctaFix: 'Check your own IFC for free',
    desc: { pdf: 'Readable summary of every change, with captures', bcf: 'Opens in Revit, Solibri, BIMcollab or any BCF tool', diff_json: 'Machine-readable list of changes', ifc: 'Corrected model, ready to deliver', cert_pdf: 'Printable certificate with a verification link', report_json: 'Machine-readable report', frag: 'Pre-processed model that opens fast' },
    label: { pdf: 'PDF report', bcf: 'BCF topics', diff_json: 'Changes (JSON)', ifc: 'Fixed IFC', cert_pdf: 'Certificate (PDF)', report_json: 'Report (JSON)', frag: 'Model (.frag)' },
  },
  es: {
    kicker: 'Entregable compartido', compare: 'Informe de revisión', fix: 'Modelo IFC corregido', frag: 'Modelo listo para abrir',
    changes: (n) => `${n} cambio${n === 1 ? '' : 's'} entre las dos revisiones`, issues: (n) => `${n} incidencia${n === 1 ? '' : 's'}`,
    elements: (n) => `${n} elementos`, files: 'Archivos', open: 'Abrir en el visor', until: (d) => `disponible hasta el ${d}`,
    private: 'Enlace privado: quien lo tenga puede descargar estos archivos. No aparece en buscadores.',
    made: 'Hecho con', cta: 'Compara tus propias revisiones gratis', ctaFix: 'Revisa tu propio IFC gratis',
    desc: { pdf: 'Resumen legible de cada cambio, con capturas', bcf: 'Se abre en Revit, Solibri, BIMcollab o cualquier herramienta BCF', diff_json: 'Lista de cambios para procesar', ifc: 'Modelo corregido, listo para entregar', cert_pdf: 'Certificado imprimible con enlace de verificación', report_json: 'Informe para procesar', frag: 'Modelo preprocesado que abre rápido' },
    label: { pdf: 'Informe PDF', bcf: 'Temas BCF', diff_json: 'Cambios (JSON)', ifc: 'IFC corregido', cert_pdf: 'Certificado (PDF)', report_json: 'Informe (JSON)', frag: 'Modelo (.frag)' },
  },
}

const fmtBytes = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : b >= 1024 ? `${Math.round(b / 1024)} KB` : `${b} B`)
const FILE_ORDER = ['pdf', 'cert_pdf', 'ifc', 'frag', 'bcf', 'report_json', 'diff_json']
const ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>'
const DL = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v12m0 0-5-5m5 5 5-5M5 20h14"/></svg>'

export function renderSharePage({ job, files, shareId, tag, appUrl }) {
  const lang = String(job.locale ?? 'en').slice(0, 2) === 'es' ? 'es' : 'en'
  const t = SHARE_I18N[lang]
  const app = new URL(appUrl || 'https://www.ifcvieweronline.eu/')
  const refUrl = `${app.origin}/?ref=rr-${tag}`
  const isFix = /fix/.test(job.kind)
  const title = job.kind === 'large_frag' ? t.frag : isFix ? t.fix : t.compare
  const sum = parseSummary(job.summary) ?? {}
  const facts = [
    Number.isFinite(sum.changes) ? t.changes(sum.changes) : null,
    Number.isFinite(sum.issues) ? t.issues(sum.issues) : null,
    Number.isFinite(sum.elements) ? t.elements(sum.elements.toLocaleString(lang)) : null,
  ].filter(Boolean)
  const day = (ms) => new Date(ms).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  const sorted = [...files].sort((a, b) => FILE_ORDER.indexOf(a.role) - FILE_ORDER.indexOf(b.role))
  const rows = sorted.map((f, i) => `<a class="file${i === 0 ? ' main' : ''}" href="/s/${shareId}/${f.role}" download>
<span class="ic">${ICON}</span><span class="txt"><b>${escapeHtml(t.label[f.role] ?? f.role)}</b><small>${escapeHtml(t.desc[f.role] ?? '')}</small></span>
<span class="sz">${fmtBytes(Number(f.bytes) || 0)}</span><span class="dl">${DL}</span></a>`).join('')
  const open = job.kind === 'large_frag' ? `<a class="primary" href="${app.origin}/?frag=${encodeURIComponent(shareId)}">${t.open}</a>` : ''
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark">
<title>${escapeHtml(title)} · IFC Viewer Online</title>
<style>
:root{--bg:#f4f3f0;--card:#fff;--text:#16181b;--dim:#575c63;--line:#e3e1dc;--accent:#0f766e;--hover:#f7f6f3}
@media (prefers-color-scheme:dark){:root{--bg:#111315;--card:#1a1d20;--text:#eceef0;--dim:#a2a8b0;--line:#2b2f34;--accent:#2dd4bf;--hover:#22262a}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:620px;margin:0 auto;padding:48px 20px 32px}
.brand{font-weight:600;font-size:14px;margin-bottom:32px}.brand a{color:var(--text);text-decoration:none}
.kicker{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--dim);margin:0 0 6px}
h1{font-size:28px;line-height:1.2;margin:0 0 8px;letter-spacing:-.01em}
.meta{color:var(--dim);margin:0 0 20px}
.facts{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 28px;padding:0;list-style:none}
.facts li{background:var(--card);border:1px solid var(--line);border-radius:999px;padding:6px 12px;font-weight:600}
h2{font-size:13px;font-weight:600;color:var(--dim);margin:0 0 10px}
.list{background:var(--card);border:1px solid var(--line);border-radius:14px;overflow:hidden}
.file{display:flex;align-items:center;gap:14px;padding:14px 16px;color:inherit;text-decoration:none;border-top:1px solid var(--line)}
.file:first-child{border-top:0}.file:hover,.file:focus-visible{background:var(--hover);outline:none}
.ic{color:var(--dim);display:flex}.main .ic,.main .dl{color:var(--accent)}
.txt{flex:1;min-width:0;display:flex;flex-direction:column}.txt small{color:var(--dim);font-size:13px}
.sz{color:var(--dim);font-size:13px;font-variant-numeric:tabular-nums;white-space:nowrap}.dl{display:flex;color:var(--dim)}
.primary{display:block;text-align:center;margin:0 0 20px;padding:12px;border-radius:10px;background:var(--accent);color:#fff;font-weight:600;text-decoration:none}
.note{color:var(--dim);font-size:13px;margin:16px 0 0}
footer{max-width:620px;margin:0 auto;padding:20px;border-top:1px solid var(--line);color:var(--dim);font-size:13px;display:flex;flex-wrap:wrap;gap:6px 16px;justify-content:space-between}
footer a{color:var(--text)}
@media (max-width:480px){main{padding-top:28px}h1{font-size:23px}.txt small{display:none}}
</style></head><body><main>
<div class="brand"><a href="${refUrl}">IFC Viewer Online</a></div>
<p class="kicker">${t.kicker}</p><h1>${escapeHtml(title)}</h1>
<p class="meta">${escapeHtml(day(job.created_at))} · ${escapeHtml(t.until(day(job.expires_at)))}</p>
${facts.length ? `<ul class="facts">${facts.map((f) => `<li>${escapeHtml(f)}</li>`).join('')}</ul>` : ''}
${open}<h2>${t.files}</h2><div class="list">${rows}</div>
<p class="note">${t.private}</p></main>
<footer><span>${t.made} <a href="${refUrl}">IFC Viewer Online</a></span><a href="${refUrl}">${isFix ? t.ctaFix : t.cta} →</a></footer>
</body></html>`
}

const notFound = () => new Response('Not found or expired.', { status: 404, headers: { ...SHARE_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' } })

/**
 * Name of a share for visit counts and links. The share id itself opens the files, so it
 * stays out of analytics; this cannot be turned back into it.
 */
export async function shareTag(shareId) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`share:${shareId}`))
  return [...new Uint8Array(d).slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

async function sharePage(request, env, ctx, shareId, role) {
  const ip = request.headers.get('CF-Connecting-IP') ?? 'anon'
  if (await limited(env.SHARE_LIMITER, ip)) return new Response('Too many requests', { status: 429, headers: SHARE_HEADERS })
  if (!/^[A-Za-z0-9_-]{22}$/.test(shareId)) return notFound()
  const job = await env.DB.prepare('SELECT * FROM jobs WHERE share_id=?').bind(shareId).first()
  if (!job || job.status !== 'done' || (job.expires_at && job.expires_at < deps.now())) return notFound()
  const files = parseFiles(job).filter((f) => f.key.startsWith('out/'))
  if (role) {
    const f = files.find((x) => x.role === role || (role === 'model.frag' && x.role === 'frag'))
    if (!f) return notFound()
    const obj = await env.BUCKET.get(f.key)
    if (!obj) return notFound()
    return new Response(obj.body, {
      headers: {
        ...SHARE_HEADERS, ...cors(request),
        'Content-Type': /html|xml|javascript|svg/i.test(f.type) ? 'application/octet-stream' : f.type,
        'Content-Disposition': attachment(f.name),
        'Content-Length': String(f.bytes),
      },
    })
  }
  await env.DB.prepare('UPDATE jobs SET opens=opens+1 WHERE id=?').bind(job.id).run()
  const tag = await shareTag(shareId)
  if (env.POSTHOG_KEY) {
    const p = fetch('https://eu.i.posthog.com/capture/', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: env.POSTHOG_KEY, event: 'honey_shared_open', distinct_id: `share-${tag}`, properties: { kind: job.kind, $ip: null } }),
    }).catch(() => {})
    ctx?.waitUntil?.(p)
  }
  const html = renderSharePage({ job, files, shareId, tag, appUrl: env.APP_URL })
  return new Response(html, { headers: { ...SHARE_HEADERS, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP } })
}

// ---- cron -------------------------------------------------------------------
/** One email to the owner per `kind`, until `ownerAgain` allows another. A failed one is tried again next time. */
async function tellOwner(env, kind, subject, text) {
  const claim = await env.DB.prepare("INSERT OR IGNORE INTO mail_log (user_id, kind, sent_at) VALUES ('owner',?,?)").bind(kind, deps.now()).run()
  if (!changed(claim)) return
  console.error(`ifc-viewer-jobs: ${subject}`)
  const ok = env.OWNER_EMAIL && (await deps.sendMail(env, env.OWNER_EMAIL, subject, text).catch(() => false))
  if (!ok) await ownerAgain(env, kind)
}
const ownerAgain = (env, kind) => env.DB.prepare("DELETE FROM mail_log WHERE user_id='owner' AND kind=?").bind(kind).run()

/** Tells the owner when storage passes 70 %; again only after it has gone under 65 %. */
async function storageAlert(env) {
  const used = (await env.DB.prepare(storedSql(deps.now())).first())?.n ?? 0
  const cap = num(env.STORAGE_CAP_BYTES, 8 * 1024 * MB)
  if (used < cap * 0.65) await ownerAgain(env, 'storage_70')
  if (used < cap * 0.7) return
  const pct = Math.round((used / cap) * 100), mb = (b) => Math.round(b / MB)
  await tellOwner(env, 'storage_70', `Jobs storage at ${pct} %`,
    `Stored files take ${mb(used)} of ${mb(cap)} MB. At 100 % every new job is refused; free and paid jobs each stop earlier, at their own limit. Nothing is deleted before its date.`)
}

export async function cleanup(env) {
  const now = deps.now()
  const db = env.DB
  const all = async (sql, ...args) => (await db.prepare(sql).bind(...args).all()).results ?? []
  // Expired leases: retry or fail.
  const leases = await all("SELECT * FROM jobs WHERE status='running' AND lease_until<?", now)
  for (const j of leases) {
    if (j.attempts + 1 < MAX_ATTEMPTS) {
      await db.prepare("UPDATE jobs SET status='queued', attempts=attempts+1, lease_until=NULL, updated_at=? WHERE id=? AND status='running' AND lease_until<?").bind(now, j.id, now).run()
    } else if (await failJob(env, j, 'lease_expired', { lapsed: true })) await deleteAll(env, j)
  }
  // Stale queue (> 24 h) and uploads that never arrived: failed, allowance back.
  const stale = await all(`SELECT * FROM jobs WHERE (status='queued' AND created_at<?) OR (status='uploading' AND NOT ${openSql(now)})`, now - DAY)
  for (const j of stale) {
    if (await failJob(env, j, j.status === 'queued' ? 'stale' : 'upload_abandoned')) await deleteAll(env, j)
  }
  // An upload address outlives a job that ended: delete what arrived after that. One R2 call takes 1000 keys.
  const ended = await all("SELECT * FROM jobs WHERE (status IN ('failed','revoked') OR (status='done' AND kind='large_frag')) AND updated_at>=? ORDER BY updated_at LIMIT 200", now - LATE_SWEEP_MS)
  await deleteKeys(env, ended.flatMap((j) => allKeys(j).filter((f) => j.status !== 'done' || f.key.startsWith('in/'))))
  // Delivered past their date: expired, objects deleted.
  const old = await all("SELECT * FROM jobs WHERE status='done' AND expires_at<?", now)
  for (const j of old) {
    await db.prepare("UPDATE jobs SET status='expired', updated_at=? WHERE id=? AND status='done'").bind(now, j.id).run()
    await deleteKeys(env, parseFiles(j))
  }
  await storageAlert(env)
  await db.prepare('DELETE FROM entitlement_refusals WHERE at<?').bind(now - 4 * DAY).run()
  if (!(await refusedByMistake(env, now))) await ownerAgain(env, 'plans_refused')
  const base = shareBase(env)
  if (!env.JOBS_UNSUB_SECRET) {
    console.error('ifc-viewer-jobs: JOBS_UNSUB_SECRET is not set; all emails skipped this run')
    return { leases: leases.length, stale: stale.length, expired: old.length, trial: 0, mail: 'no_unsub_secret' }
  }
  const notUnsub = 'AND lower(email) NOT IN (SELECT email FROM unsubscribes)'
  // Mail retries (Resend 429/outage).
  const unsent = await all(`SELECT * FROM jobs WHERE status='done' AND email_sent_at IS NULL ${notUnsub} LIMIT 20`)
  for (const j of unsent) await mailReady(env, j, base).catch(() => false)
  // Expiry notice 3 days before the end, once.
  const soon = await all(`SELECT * FROM jobs WHERE status='done' AND expiry_notice_at IS NULL AND email_sent_at IS NOT NULL AND expires_at<? ${notUnsub} LIMIT 20`, now + 3 * DAY)
  for (const j of soon) {
    if (!(await underCap(env))) break
    if (await isUnsubscribed(env, j.email)) continue
    const u = await unsubUrl(env, base, j.email)
    const m = expiryEmail({ lang: j.locale, shareUrl: `${base}/s/${j.share_id}`, expiresAt: j.expires_at, unsubUrl: u })
    const ok = await deps.sendMail(env, j.email, m.subject, m.text, { html: m.html, unsubUrl: u }).catch(() => false)
    if (ok) await db.prepare('UPDATE jobs SET expiry_notice_at=? WHERE id=?').bind(now, j.id).run()
  }
  const trial = await trialMails(env, base).catch(() => 0)
  return { leases: leases.length, stale: stale.length, expired: old.length, trial }
}

// ---- router -----------------------------------------------------------------
export async function handle(request, env, ctx) {
  const url = new URL(request.url)
  const parts = url.pathname.split('/').filter(Boolean)
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(request) })
  if (parts[0] === 's' && request.method === 'GET') return sharePage(request, env, ctx, parts[1] ?? '', parts[2])
  if (parts[0] === 'u' && (request.method === 'GET' || request.method === 'POST')) return unsubscribeRoute(request, env, url)
  if (parts[0] !== 'v1') return new Response('Not found', { status: 404 })
  if (parts[1] === 'runner') return runnerRoute(request, env, parts.slice(2))

  const claims = await deps.verify(bearer(request), env)
  if (!claims) return json(request, { error: 'unauthorized' }, 401)
  const route = parts.slice(1)

  if (route[0] === 'quota' && request.method === 'GET') return json(request, await quota(env, claims, bearer(request)))
  if (route[0] === 'jobs') {
    if (route.length === 1 && request.method === 'POST') return createJob(request, env, claims, bearer(request))
    if (route.length === 1 && request.method === 'GET') {
      const rows = await env.DB.prepare("SELECT * FROM jobs WHERE user_id=? AND (created_at>? OR status='done') ORDER BY status='done' DESC, created_at DESC LIMIT 300")
        .bind(claims.sub, deps.now() - num(env.PRO_SHARE_DAYS, 90) * DAY).all()
      // Every live result, so all of them can be deleted, and the latest of the rest.
      const list = rows.results ?? []
      const rest = new Set(list.filter((j) => j.status !== 'done').slice(0, 50))
      return json(request, { jobs: list.filter((j) => j.status === 'done' || rest.has(j)).sort((a, b) => b.created_at - a.created_at).map(publicJob) })
    }
    if (route.length === 3 && route[2] === 'complete' && request.method === 'POST') return completeJob(request, env, claims, route[1])
    if (route.length === 2) {
      const job = await ownedJob(env, route[1], claims.sub)
      if (!job) return json(request, { error: 'not_found' }, 404)
      if (request.method === 'GET') return json(request, publicJob(job))
      if (request.method === 'DELETE') { await revoke(env, job); return json(request, { ok: true }) }
    }
  }
  if (route[0] === 'admin' && route[1] === 'share' && route[2] && request.method === 'DELETE') {
    if (!admins(env).includes(claims.sub)) return json(request, { error: 'forbidden' }, 403)
    const job = await env.DB.prepare('SELECT * FROM jobs WHERE share_id=?').bind(route[2]).first()
    if (!job) return json(request, { error: 'not_found' }, 404)
    await revoke(env, job)
    return json(request, { ok: true })
  }
  return json(request, { error: 'not_found' }, 404)
}

export default {
  fetch: (request, env, ctx) => handle(request, env, ctx).catch(() => new Response('Internal error', { status: 500 })),
  scheduled: (event, env, ctx) => ctx.waitUntil(cleanup(env)),
}
