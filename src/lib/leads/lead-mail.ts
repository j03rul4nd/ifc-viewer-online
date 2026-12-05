/**
 * Lead capture → follow-up mail. Pure helpers shared by the Cloudflare Worker
 * (`cf-worker/worker.js` imports this file; wrangler bundles it) and tests.
 *
 * - normalizeSubscribe(): cleans a /subscribe body and derives the interest from
 *   the source tag, so generated pages that only send {email, source, locale}
 *   still land in the right segment.
 * - confirmationEmail(): one plain, first-person mail per interest (or the account
 *   welcome for signed-in Pro reservations); es/en, others fall back to en.
 * - unsubscribe tokens: HMAC of the email with a Worker secret.
 *
 * Nothing here sends anything. The Worker only sends when LEAD_MAIL_LIVE=true.
 */
import { renderLeadMail, type MailKind } from './lead-mail-copy'

export const INTERESTS = ['delivery_control', 'clash', 'streaming', 'report_19', 'project_plan', 'pro', 'other'] as const
export type Interest = typeof INTERESTS[number]

export interface SubscribeLead {
  email: string
  source: string
  surface: string
  interest: Interest
  plan: string
  locale: string
  consent: string
}

const clean = (v: unknown, max: number, re = /[^a-z0-9:_.\-]/gi): string =>
  typeof v === 'string' ? v.trim().replace(re, '').slice(0, max) : ''

/** Which early-access list a source tag belongs to. */
export function interestOf(source: string): Interest {
  const s = source.toLowerCase()
  if (s.startsWith('delivery_control')) return 'delivery_control'
  if (s.startsWith('delivery_demo')) return 'project_plan'
  if (s.startsWith('clash')) return 'clash'
  if (s.startsWith('perf_struggle') || s.startsWith('large_file') || s.startsWith('batch_folder')) return 'streaming'
  if (s.startsWith('pain:') || s.startsWith('report')) return 'report_19'
  if (s.startsWith('pricing:') || s.startsWith('plans:') || s.startsWith('checkout_disabled')) {
    return /project/.test(s) ? 'project_plan' : 'pro'
  }
  if (s.startsWith('offer:')) {
    if (/deliver/.test(s)) return 'delivery_control'
    if (/clash/.test(s)) return 'clash'
    if (/stream|large|big/.test(s)) return 'streaming'
    if (/report|ids|complian/.test(s)) return 'report_19'
    if (/project/.test(s)) return 'project_plan'
  }
  return 'other'
}

/** Surface = the first segment of the source when the client did not say. */
const surfaceOf = (source: string): string => source.split(':')[0] || 'landing'

export function normalizeSubscribe(body: Record<string, unknown>): SubscribeLead {
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const source = clean(body.source, 80) || 'landing'
  const asked = clean(body.interest, 30) as Interest
  const locale = (clean(body.locale, 12).split(/[-_]/)[0] || 'en').toLowerCase()
  return {
    email,
    source,
    surface: clean(body.surface, 40) || surfaceOf(source),
    interest: (INTERESTS as readonly string[]).includes(asked) ? asked : interestOf(source),
    plan: clean(body.plan, 30) || (source.startsWith('pricing:') ? source.split(':')[1] ?? '' : ''),
    locale,
    // Free text the visitor saw next to the field: kept as the record of consent.
    // eslint-disable-next-line no-control-regex
    consent: typeof body.consent === 'string' ? body.consent.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, 400) : '',
  }
}

// ── Dedupe keys and tokens ──────────────────────────────────────────────────

const enc = new TextEncoder()
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
const b64url = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

export async function emailHash(email: string): Promise<string> {
  return hex(await crypto.subtle.digest('SHA-256', enc.encode(email.trim().toLowerCase()))).slice(0, 32)
}

/** One record (and at most one confirmation) per email per interest. */
export async function leadKey(interest: Interest, email: string): Promise<string> {
  return `sub:${interest}:${await emailHash(email)}`
}

export async function unsubscribeToken(secret: string, email: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(email.trim().toLowerCase())))
}

export async function verifyUnsubscribe(secret: string, email: string, token: string): Promise<boolean> {
  if (!secret || !email || !token) return false
  const want = await unsubscribeToken(secret, email)
  if (want.length !== token.length) return false
  let d = 0
  for (let i = 0; i < want.length; i++) d |= want.charCodeAt(i) ^ token.charCodeAt(i)
  return d === 0
}

/** Sending is OFF unless every piece is present and LEAD_MAIL_LIVE is exactly "true". */
export function leadMailEnabled(env: Record<string, unknown>): boolean {
  return env.LEAD_MAIL_LIVE === 'true' && !!env.RESEND_API_KEY && !!env.LEAD_MAIL_FROM && !!env.LEAD_UNSUB_SECRET
}

// ── Content ─────────────────────────────────────────────────────────────────
// Copy + plain renderer live in ./lead-mail-copy (es/en, other languages → en).

/** Signed-in users reserve Pro with source `checkout_disabled:*`: they get the account welcome. */
export function mailKindOf(lead: Pick<SubscribeLead, 'interest'> & { source?: string }): MailKind {
  return lead.source?.startsWith('checkout_disabled') ? 'welcome' : lead.interest
}

export function confirmationEmail(
  lead: Pick<SubscribeLead, 'interest' | 'locale'> & { source?: string },
  o: { base: string; unsubscribeUrl: string; date?: string; scheme?: 'auto' | 'light' | 'dark' },
) {
  return renderLeadMail(mailKindOf(lead), lead.locale, { base: o.base, unsubscribeUrl: o.unsubscribeUrl, scheme: o.scheme })
}

// ── Store + (optionally) confirm ────────────────────────────────────────────

export interface KV {
  get(key: string): Promise<string | null>
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>
}

export interface LeadRecord extends SubscribeLead { created_at: string; last_at: string; mailed_at: string | null; count: number }

export type LeadOutcome = { stored: boolean; duplicate: boolean; mailed: boolean; skipped?: 'off' | 'cap' | 'unsubscribed' | 'error' | 'no_kv' }

const DEFAULT_DAILY_CAP = 50
const DEFAULT_WORKER = 'https://ifc-viewer-email-capture.joelbenitezdonari.workers.dev'

/**
 * Keep the lead in KV (one record per email per interest) and, only when
 * LEAD_MAIL_LIVE is on, send the single confirmation for that interest.
 * A repeat signup bumps the counter and never mails again.
 */
export async function recordLead(
  env: Record<string, unknown>,
  lead: SubscribeLead,
  deps: { fetch?: typeof fetch; now?: Date } = {},
): Promise<LeadOutcome> {
  const kv = env.LEADS as KV | undefined
  if (!kv) return { stored: false, duplicate: false, mailed: false, skipped: 'no_kv' }
  const now = (deps.now ?? new Date()).toISOString()
  const key = await leadKey(lead.interest, lead.email)
  const prev = await kv.get(key)
  if (prev) {
    let old: LeadRecord | null = null
    try { old = JSON.parse(prev) as LeadRecord } catch { /* rewrite below */ }
    if (old) {
      await kv.put(key, JSON.stringify({ ...old, count: (old.count ?? 1) + 1, last_at: now }))
      return { stored: true, duplicate: true, mailed: false }
    }
  }
  const rec: LeadRecord = { ...lead, created_at: now, last_at: now, mailed_at: null, count: 1 }
  await kv.put(key, JSON.stringify(rec))

  if (!leadMailEnabled(env)) return { stored: true, duplicate: false, mailed: false, skipped: 'off' }
  if (await kv.get(`unsub:${await emailHash(lead.email)}`)) return { stored: true, duplicate: false, mailed: false, skipped: 'unsubscribed' }
  // Global daily cap: protects the free Resend quota from a burst of signups.
  const dayKey = `leadmail-count:${now.slice(0, 10)}`
  const sent = Number(await kv.get(dayKey)) || 0
  const cap = Number(env.LEAD_MAIL_DAILY_CAP) || DEFAULT_DAILY_CAP
  if (sent >= cap) return { stored: true, duplicate: false, mailed: false, skipped: 'cap' }

  const base = typeof env.APP_URL === 'string' && env.APP_URL ? env.APP_URL : 'https://www.ifcvieweronline.eu/'
  const worker = (typeof env.WORKER_PUBLIC_URL === 'string' && env.WORKER_PUBLIC_URL ? env.WORKER_PUBLIC_URL : DEFAULT_WORKER).replace(/\/$/, '')
  const token = await unsubscribeToken(String(env.LEAD_UNSUB_SECRET), lead.email)
  const unsubscribeUrl = `${worker}/unsubscribe?e=${encodeURIComponent(lead.email)}&t=${token}`
  const mail = confirmationEmail(lead, { base, unsubscribeUrl, date: now.slice(0, 10) })
  try {
    const res = await (deps.fetch ?? fetch)('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${String(env.RESEND_API_KEY)}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env.LEAD_MAIL_FROM,
        to: [lead.email],
        reply_to: typeof env.LEAD_MAIL_REPLY_TO === 'string' && env.LEAD_MAIL_REPLY_TO ? env.LEAD_MAIL_REPLY_TO : 'hola@ifcvieweronline.eu',
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        headers: { 'List-Unsubscribe': `<${unsubscribeUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
        tags: [{ name: 'interest', value: lead.interest }],
      }),
    })
    if (!res.ok) return { stored: true, duplicate: false, mailed: false, skipped: 'error' }
  } catch {
    return { stored: true, duplicate: false, mailed: false, skipped: 'error' }
  }
  await kv.put(dayKey, String(sent + 1), { expirationTtl: 2 * 86_400 })
  await kv.put(key, JSON.stringify({ ...rec, mailed_at: now }))
  return { stored: true, duplicate: false, mailed: true }
}
