/**
 * Lead capture → follow-up mail. Pure helpers shared by the Cloudflare Worker
 * (`cf-worker/worker.js` imports this file; wrangler bundles it) and tests.
 *
 * - normalizeSubscribe(): cleans a /subscribe body and derives the interest from
 *   the source tag, so generated pages that only send {email, source, locale}
 *   still land in the right segment.
 * - confirmationEmail(): one honest confirmation per interest, rendered with the
 *   editorial mail renderer (es/en content, other languages fall back to en).
 * - unsubscribe tokens: HMAC of the email with a Worker secret.
 *
 * Nothing here sends anything. The Worker only sends when LEAD_MAIL_LIVE=true.
 */
import { renderIssue, type Issue, type Publication } from '../../components/workspace/sections/mail/editorial/render'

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

interface Copy { name: string; today: string; proof: string; coming: string }
type Lang2 = 'es' | 'en'

const COPY: Record<Interest, Record<Lang2, Copy> & { path: string }> = {
  delivery_control: {
    path: '/ifc-delivery-control/',
    en: { name: 'Delivery control', today: 'The demo checks a delivered IFC against your requirements and shows what passes, what fails and who has to fix it.', proof: 'Try the demo with a sample delivery', coming: 'A hosted reception link for your subcontractors, delivery history per project and a notice when a new version arrives.' },
    es: { name: 'Control de entregas', today: 'La demo revisa un IFC entregado contra tus requisitos y enseña qué pasa, qué falla y quién tiene que corregirlo.', proof: 'Prueba la demo con una entrega de ejemplo', coming: 'Un enlace de recepción alojado para tus subcontratas, historial de entregas por proyecto y aviso cuando llega una versión nueva.' },
  },
  project_plan: {
    path: '/delivery',
    en: { name: 'the Project plan', today: 'The delivery demo runs in your browser today: requirements, results per model and the decisions you take on each issue.', proof: 'Open the delivery demo', coming: 'One hosted project with a shared link, version history and seats for the team, at the founding price we showed you.' },
    es: { name: 'el plan Proyecto', today: 'La demo de entregas ya funciona en tu navegador: requisitos, resultados por modelo y las decisiones que tomas en cada incidencia.', proof: 'Abre la demo de entregas', coming: 'Un proyecto alojado con enlace compartido, historial de versiones y puestos para el equipo, al precio fundador que viste.' },
  },
  clash: {
    path: '/',
    en: { name: 'Clash detection', today: 'The viewer already finds hard clashes between two models in your browser, without uploading them.', proof: 'Open the viewer with your models', coming: 'Saved clash runs, status per clash shared with the team and BCF out to the tools you already use.' },
    es: { name: 'Detección de colisiones', today: 'El visor ya encuentra colisiones duras entre dos modelos en tu navegador, sin subirlos.', proof: 'Abre el visor con tus modelos', coming: 'Ejecuciones guardadas, estado de cada colisión compartido con el equipo y BCF hacia las herramientas que ya usas.' },
  },
  streaming: {
    path: '/',
    en: { name: 'Large model streaming', today: 'The viewer opens most models in the browser; very large files depend on the memory of your device, which is where you hit the limit.', proof: 'See what opens today', coming: 'Models converted once on our side and streamed in pieces, so a file of several hundred MB opens on a normal laptop.' },
    es: { name: 'Streaming de modelos grandes', today: 'El visor abre la mayoría de modelos en el navegador; los muy grandes dependen de la memoria de tu equipo, y ahí es donde chocaste.', proof: 'Mira qué abre hoy', coming: 'Modelos convertidos una vez en nuestro lado y servidos por partes, para que un archivo de cientos de MB abra en un portátil normal.' },
  },
  report_19: {
    path: '/ifc-compliance-report/',
    en: { name: 'the compliance report', today: 'The validator scores your model, lists the failing requirements and explains how to fix each one, free and in your browser.', proof: 'See a sample report', coming: 'A signed report you can send to the client, checks against your own requirement set and a history per delivery.' },
    es: { name: 'el informe de conformidad', today: 'El validador puntúa tu modelo, lista los requisitos que fallan y explica cómo corregir cada uno, gratis y en tu navegador.', proof: 'Mira un informe de ejemplo', coming: 'Un informe firmado que puedes enviar al cliente, comprobación contra tu propio conjunto de requisitos e historial por entrega.' },
  },
  pro: {
    path: '/pricing/',
    en: { name: 'Pro', today: 'Everything in the free viewer and validator keeps working in your browser.', proof: 'See what each plan includes', coming: 'The paid plans are not on sale yet. We will write when they are, once.' },
    es: { name: 'Pro', today: 'Todo lo del visor y el validador gratuitos sigue funcionando en tu navegador.', proof: 'Mira qué incluye cada plan', coming: 'Los planes de pago aún no están a la venta. Te escribiremos cuando lo estén, una vez.' },
  },
  other: {
    path: '/',
    en: { name: 'IFC Viewer Online', today: 'The viewer and validator work in your browser, free.', proof: 'Open the viewer', coming: 'We will write when what you asked for is ready.' },
    es: { name: 'IFC Viewer Online', today: 'El visor y el validador funcionan en tu navegador, gratis.', proof: 'Abre el visor', coming: 'Te escribiremos cuando lo que pediste esté listo.' },
  },
}

const FRAME: Record<Lang2, { subject: (n: string) => string; head: (n: string) => string; lede: string; today: string; coming: string; reply: string; why: string; unsub: string }> = {
  en: {
    subject: (n) => `You're on the early-access list for ${n}`,
    head: (n) => `You're on the list for ${n}`,
    lede: 'Thanks for leaving your email. This is the only message you get until there is something real to show you.',
    today: 'What it does today', coming: "What's coming",
    reply: 'Reply to this email and tell me your case: the model, the tool it comes from and what you need to check. I read every reply.',
    why: 'You get this because you asked to hear about it on ifcvieweronline.eu.', unsub: 'Unsubscribe',
  },
  es: {
    subject: (n) => `Estás en la lista de acceso anticipado de ${n}`,
    head: (n) => `Estás en la lista de ${n}`,
    lede: 'Gracias por dejar tu email. Es el único mensaje que recibirás hasta que haya algo real que enseñarte.',
    today: 'Qué hace hoy', coming: 'Qué viene',
    reply: 'Responde a este email y cuéntame tu caso: el modelo, la herramienta de la que sale y qué necesitas comprobar. Leo todas las respuestas.',
    why: 'Recibes esto porque pediste que te avisáramos en ifcvieweronline.eu.', unsub: 'Darse de baja',
  },
}

const PUB: Publication = {
  name: 'IFC Viewer Online', tagline: 'Early access', project: 'Early access', phase: '', rev: '', code: 'IVO-EA',
  editor: { name: 'Joel', role: 'IFC Viewer Online' }, studio: { name: 'IFC Viewer Online' },
  accent: '#00696a', pairing: 'editorial', address: 'ifcvieweronline.eu',
}

export function confirmationEmail(lead: Pick<SubscribeLead, 'interest' | 'locale'>, o: { base: string; unsubscribeUrl: string; date?: string }) {
  const lang: Lang2 = lead.locale === 'es' ? 'es' : 'en'
  const c = COPY[lead.interest][lang]
  const f = FRAME[lang]
  const href = new URL(COPY[lead.interest].path, o.base).toString()
  const issue: Issue = {
    templateId: `lead_${lead.interest}`, audience: 'client', register: 'editorial', to: c.name, kicker: 'Early access',
    subject: f.subject(c.name), preheader: f.lede, number: 1, date: o.date ?? new Date().toISOString().slice(0, 10),
    blocks: [
      { id: 'e', k: 'editor', headline: f.head(c.name), lede: f.lede, sign: false },
      { id: 'l', k: 'list', items: [{ term: f.today, text: c.today }, { term: f.coming, text: c.coming }] },
      { id: 'c', k: 'cta', label: c.proof, href },
      { id: 'n', k: 'note', text: f.reply },
    ],
  }
  return renderIssue(issue, PUB, { lang, scheme: 'light', unsubscribeUrl: o.unsubscribeUrl, footer: { why: f.why, unsubscribe: f.unsub, signature: 'Joel · IFC Viewer Online' } })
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
