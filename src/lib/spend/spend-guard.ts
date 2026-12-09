/**
 * Hard spend guards for the Cloudflare Worker (and anything server-side).
 *
 * Rule (spend 0 until paying users): every metered resource has a global cap
 * that FAILS CLOSED. A counter we cannot read counts as "over budget": we
 * answer a friendly "try later" instead of spending. Pure helpers, no I/O
 * beyond the KV handle passed in, so they are unit-tested in isolation.
 */

export interface CounterKV {
  get(key: string): Promise<string | null>
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>
}

/** Resend free: 3,000/month and 100/day. We stay well under both. */
export const MAIL_DAILY_MAX = 50
export const MAIL_MONTHLY_MAX = 2_500
/** KV free: 1,000 writes/day. A guarded write costs ~2-3 KV writes (record + counter). */
export const WRITE_DAILY_MAX = 300
/** Score benchmark: store one post in N, weighted by N (~250 validations/day → ~25 writes). */
export const BENCH_SAMPLE = 10

/** Parse an env cap, fall back to `def`, never exceed `max`, never below 0. */
export function clampCap(raw: unknown, def: number, max: number): number {
  const n = Number(raw)
  const v = raw === undefined || raw === null || raw === '' || !Number.isFinite(n) ? def : Math.floor(n)
  return Math.max(0, Math.min(v, max))
}

export const utcDay = (now: Date): string => now.toISOString().slice(0, 10)
export const utcMonth = (now: Date): string => now.toISOString().slice(0, 7)

/** Kill switch: `KILL_<FEATURE>=true` (or KILL_ALL=true) turns that feature off. */
export function killed(env: Record<string, unknown>, feature: string): boolean {
  const v = env[`KILL_${feature.toUpperCase()}`]
  return v === 'true' || v === '1' || env.KILL_ALL === 'true'
}

async function readCount(kv: CounterKV, key: string): Promise<number | null> {
  try { return Number(await kv.get(key)) || 0 } catch { return null }
}

/**
 * Take one unit from a daily budget. Returns false (deny) when the cap is
 * reached or the counter cannot be read/written (fail closed).
 * Read-then-write is not atomic: under a burst the count can undershoot by a
 * few, which is why caps sit far below the free limits.
 */
export async function takeDaily(kv: CounterKV | undefined, scope: string, cap: number, now = new Date()): Promise<boolean> {
  if (cap <= 0 || !kv) return false
  const key = `spend:${scope}:${utcDay(now)}`
  const n = await readCount(kv, key)
  if (n === null || n >= cap) return false
  try { await kv.put(key, String(n + 1), { expirationTtl: 2 * 86_400 }) } catch { return false }
  return true
}

/** Can we send `n` more mails today and this month? (Does not consume.) */
export async function mailBudgetOk(kv: CounterKV | undefined, env: Record<string, unknown>, now = new Date(), n = 1): Promise<boolean> {
  if (!kv || killed(env, 'MAIL')) return false
  const day = clampCap(env.LEAD_MAIL_DAILY_CAP, MAIL_DAILY_MAX, MAIL_DAILY_MAX)
  const month = clampCap(env.MAIL_MONTHLY_CAP, MAIL_MONTHLY_MAX, MAIL_MONTHLY_MAX)
  const d = await readCount(kv, `spend:mail:${utcDay(now)}`)
  const m = await readCount(kv, `spend:mail:${utcMonth(now)}`)
  return d !== null && m !== null && d + n <= day && m + n <= month
}

/** Record `n` mails actually sent (after Resend said OK). */
export async function recordMail(kv: CounterKV | undefined, n = 1, now = new Date()): Promise<void> {
  if (!kv || n <= 0) return
  const dk = `spend:mail:${utcDay(now)}`
  const mk = `spend:mail:${utcMonth(now)}`
  try {
    const d = (await readCount(kv, dk)) ?? 0
    const m = (await readCount(kv, mk)) ?? 0
    await kv.put(dk, String(d + n), { expirationTtl: 2 * 86_400 })
    await kv.put(mk, String(m + n), { expirationTtl: 40 * 86_400 })
  } catch { /* best effort */ }
}

/** Public write endpoints of the Worker and the feature name of their kill switch. */
export const WRITE_ROUTES: Record<string, string> = {
  '/subscribe': 'SUBSCRIBE',
  '/lead': 'LEAD',
  '/requests': 'REQUESTS',
  '/booking': 'BOOKING',
  '/bench': 'BENCH',
  '/unsubscribe': 'UNSUBSCRIBE',
}

export type WriteGate = { ok: true } | { ok: false; reason: 'paused' | 'busy' }

/**
 * Gate for every non-GET request to a write route: kill switch first, then
 * the global daily write cap. Unsubscribe is never blocked (legal duty).
 */
export async function gateWrite(
  env: Record<string, unknown>, kv: CounterKV | undefined, pathname: string, method: string, now = new Date(),
): Promise<WriteGate> {
  const feature = WRITE_ROUTES[pathname]
  if (!feature || method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return { ok: true }
  if (feature === 'UNSUBSCRIBE') return { ok: true }
  if (killed(env, feature)) return { ok: false, reason: 'paused' }
  // The score benchmark is sampled in its handler (1 write per BENCH_SAMPLE posts),
  // so it never eats the shared budget that sign-ups and leads depend on.
  if (feature === 'BENCH') return { ok: true }
  // No KV bound → handlers store nothing (they answer 503 / no-op themselves).
  if (!kv) return { ok: true }
  const cap = clampCap(env.WORKER_WRITE_DAILY_CAP, WRITE_DAILY_MAX, WRITE_DAILY_MAX)
  return (await takeDaily(kv, 'writes', cap, now)) ? { ok: true } : { ok: false, reason: 'busy' }
}

export const TRY_LATER = 'This is busy right now. Please try again tomorrow, or write to hola@ifcvieweronline.eu.'

// ── Abuse guard (T-442) ───────────────────────────────────────────────────────

/** Public write routes that must carry one of our own Origins (no Origin → 403). */
export const ORIGIN_REQUIRED_ROUTES: readonly string[] = ['/subscribe', '/bench', '/lead', '/requests', '/booking']

const OWN_ORIGINS = new Set(['https://www.ifcvieweronline.eu', 'https://ifcvieweronline.eu'])
const PAGES_ORIGIN = /^https:\/\/([a-z0-9-]+\.)?ifc-viewer-online\.pages\.dev$/
const DEV_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1):\d{1,5}$/

/** True when the Origin header is our domain, our Pages previews or a local dev server. */
export function isOwnOrigin(origin: string | null | undefined): boolean {
  if (!origin) return false
  return OWN_ORIGINS.has(origin) || PAGES_ORIGIN.test(origin) || DEV_ORIGIN.test(origin)
}

/** True when a POST to `path` must be refused because its Origin is not ours. */
export function originBlocked(path: string, method: string, origin: string | null | undefined): boolean {
  return method === 'POST' && ORIGIN_REQUIRED_ROUTES.includes(path) && !isOwnOrigin(origin)
}

/** Max sampled writes to the bench KV object per UTC day. */
export const BENCH_DAILY_MAX = 60

/**
 * Daily cap carried inside the bench object itself (zero extra writes).
 * Returns the {day, writes} to store with the next write, or null when today's cap is reached.
 */
export function nextBenchWrite(
  prev: { day?: unknown; writes?: unknown } | null | undefined,
  now = new Date(),
  cap = BENCH_DAILY_MAX,
): { day: string; writes: number } | null {
  const day = utcDay(now)
  const w = prev && prev.day === day && Number.isFinite(prev.writes) ? Math.max(0, Math.floor(prev.writes as number)) : 0
  if (w >= cap) return null
  return { day, writes: w + 1 }
}
