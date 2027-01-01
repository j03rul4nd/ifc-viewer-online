import { describe, it, expect, vi } from 'vitest'
import { interestOf, normalizeSubscribe, recordLead, confirmationEmail, leadMailEnabled, unsubscribeToken, verifyUnsubscribe, leadKey, type KV } from './lead-mail'
import { renderLeadMail, MAIL_KINDS } from './lead-mail-copy'
import { subscribePayload } from '../subscribe'
// @ts-expect-error plain JS Worker module
import worker from '../../../cf-worker/worker.js'

function memKV() {
  const m = new Map<string, string>()
  const kv: KV & { list: (o: { prefix: string }) => Promise<{ keys: { name: string }[]; list_complete: boolean }>; m: Map<string, string> } = {
    m,
    async get(k) { return m.get(k) ?? null },
    async put(k, v) { m.set(k, v) },
    async list({ prefix }) { return { keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true } },
  }
  return kv
}

const LIVE = { LEAD_MAIL_LIVE: 'true', RESEND_API_KEY: 're_test', LEAD_MAIL_FROM: 'Joel <hola@ifcvieweronline.eu>', LEAD_UNSUB_SECRET: 's3cret' }

describe('interestOf', () => {
  it.each([
    ['pain:score_low', 'report_19'], ['pain:ids_fail', 'report_19'],
    ['perf_struggle:low_fps', 'streaming'], ['large_file:420', 'streaming'],
    ['clash:early_access:panel', 'clash'], ['clash_lead', 'clash'],
    ['delivery_demo:project_plan', 'project_plan'], ['delivery_control:early_access:receiver', 'delivery_control'],
    ['pricing:pro:bim', 'pro'], ['pricing:project', 'project_plan'],
    ['offer:ifc-delivery-control:early_access', 'delivery_control'], ['landing_footer', 'other'],
  ])('%s → %s', (s, want) => expect(interestOf(s)).toBe(want))
})

describe('payload', () => {
  it('client sends surface, interest and consent only when present', () => {
    expect(subscribePayload('a@b.co', 'pain:score_low', 'es', { surface: 'pain_validation', consent: 'x' }))
      .toEqual({ email: 'a@b.co', source: 'pain:score_low', locale: 'es', surface: 'pain_validation', consent: 'x' })
    expect(subscribePayload('a@b.co', 'x', 'en')).toEqual({ email: 'a@b.co', source: 'x', locale: 'en' })
  })
  it('worker normalizes and derives the missing fields', () => {
    const l = normalizeSubscribe({ email: ' A@B.co ', source: 'pricing:pro:bim<script>', locale: 'es-ES', interest: 'bogus', consent: 'Only about Pro.\nUnsubscribe.' })
    expect(l).toMatchObject({ email: 'a@b.co', source: 'pricing:pro:bimscript', surface: 'pricing', interest: 'pro', plan: 'pro', locale: 'es', consent: 'Only about Pro. Unsubscribe.' })
    expect(normalizeSubscribe({ email: 'a@b.co', source: 'clash:x', interest: 'delivery_control' }).interest).toBe('delivery_control')
  })
})

describe('recordLead', () => {
  const lead = normalizeSubscribe({ email: 'n@steel.io', source: 'clash:early_access:panel', locale: 'en' })

  it('stores but never sends while LEAD_MAIL_LIVE is off', async () => {
    const kv = memKV(); const f = vi.fn()
    const r = await recordLead({ LEADS: kv, RESEND_API_KEY: 'k', LEAD_MAIL_FROM: 'x', LEAD_UNSUB_SECRET: 's' }, lead, { fetch: f })
    expect(r).toMatchObject({ stored: true, mailed: false, skipped: 'off' })
    expect(f).not.toHaveBeenCalled()
    expect(leadMailEnabled({ ...LIVE, LEAD_MAIL_LIVE: '1' })).toBe(false)
  })

  it('sends one confirmation per email per interest, no pixel, with unsubscribe', async () => {
    const kv = memKV(); const f = vi.fn(async () => new Response('{}', { status: 200 }))
    const env = { LEADS: kv, ...LIVE }
    expect((await recordLead(env, lead, { fetch: f })).mailed).toBe(true)
    expect((await recordLead(env, { ...lead, source: 'clash:early_access:gate' }, { fetch: f })).duplicate).toBe(true)
    expect(f).toHaveBeenCalledTimes(1)
    const body = JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string)
    expect(body.to).toEqual(['n@steel.io'])
    expect(body.headers['List-Unsubscribe']).toMatch(/\/unsubscribe\?e=n%40steel\.io&t=/)
    expect(body.html).not.toMatch(/<img[^>]+(width="1"|height="1")/)
    expect(body.html).toContain('/unsubscribe?')
    const rec = JSON.parse(kv.m.get(await leadKey('clash', 'n@steel.io'))!)
    expect(rec).toMatchObject({ count: 2, interest: 'clash' })
    expect(rec.mailed_at).toBeTruthy()
    // A different interest is its own list and its own confirmation.
    await recordLead(env, normalizeSubscribe({ email: 'n@steel.io', source: 'large_file:500' }), { fetch: f })
    expect(f).toHaveBeenCalledTimes(2)
  })

  it('respects the daily cap and unsubscribes', async () => {
    const kv = memKV(); const f = vi.fn(async () => new Response('{}'))
    const env = { LEADS: kv, ...LIVE, LEAD_MAIL_DAILY_CAP: '1' }
    await recordLead(env, normalizeSubscribe({ email: 'a@x.io', source: 'pain:ids_fail' }), { fetch: f })
    expect((await recordLead(env, normalizeSubscribe({ email: 'b@x.io', source: 'pain:ids_fail' }), { fetch: f })).skipped).toBe('cap')
    const tok = await unsubscribeToken('s3cret', 'a@x.io')
    expect(await verifyUnsubscribe('s3cret', 'A@x.io', tok)).toBe(true)
    expect(await verifyUnsubscribe('s3cret', 'b@x.io', tok)).toBe(false)
  })
})

describe('confirmation copy', () => {
  it('every site language has its own copy; only unknown locales get en', () => {
    const o = { base: 'https://www.ifcvieweronline.eu/', unsubscribeUrl: 'https://w/unsubscribe?x' }
    expect(confirmationEmail({ interest: 'delivery_control', locale: 'es' }, o).subject).toBe('El modelo que llega mal el viernes')
    expect(confirmationEmail({ interest: 'streaming', locale: 'de' }, o).subject).toBe('Dein Modell war zu schwer. Meine Schuld.')
    expect(confirmationEmail({ interest: 'streaming', locale: 'nl' }, o).subject).toBe('Your model was too heavy. My fault.')
    expect(confirmationEmail({ interest: 'report_19', locale: 'en' }, o).text).toMatch(/Just hit reply\./)
  })

  it('signed-in Pro reservations get the account welcome', () => {
    const o = { base: 'https://www.ifcvieweronline.eu/', unsubscribeUrl: 'https://w/unsubscribe?x' }
    const m = confirmationEmail({ interest: 'pro', locale: 'en', source: 'checkout_disabled:welcome' }, o)
    expect(m.subject).toMatch(/^You are in/)
    expect(m.html).toContain('/call?utm_source=email')
    expect(confirmationEmail({ interest: 'pro', locale: 'en', source: 'pricing:pro' }, o).subject).toMatch(/^Before you pay me/)
  })

  it.each(MAIL_KINDS.flatMap((k) => [[k, 'en'], [k, 'es']] as const))('%s/%s: short subject, three steps, reply ask, unsubscribe, no hype', (k, l) => {
    const m = renderLeadMail(k, l, { base: 'https://www.ifcvieweronline.eu/', unsubscribeUrl: 'https://w/unsubscribe?x' })
    expect(m.subject.length).toBeLessThanOrEqual(45)
    expect(m.html.match(/<li /g)).toHaveLength(3)
    expect(m.text).toMatch(l === 'es' ? /Dale a responder/ : /Just hit reply/)
    expect(m.html).toContain('https://w/unsubscribe?x')
    expect(m.html).not.toMatch(/<img[^>]+(width="1"|height="1")/)
    expect(m.html).toContain('/email/joel-avatar.png')
    expect(`${m.subject} ${m.text}`).not.toMatch(/welcome aboard|bienvenid|exciting|revolutionary|\bAI\b|\bIA\b|[\u{1F300}-\u{1FAFF}]/iu)
  })
})

describe('Worker /subscribe (in process, Resend mocked)', () => {
  it('stores the lead with its interest, adds the contact, sends nothing by default, lists it for admin', async () => {
    const kv = memKV()
    const calls: string[] = []
    const realFetch = globalThis.fetch
    globalThis.fetch = (async (u: string) => { calls.push(String(u)); return new Response('{}', { status: 200 }) }) as typeof fetch
    try {
      const env = { LEADS: kv, RESEND_API_KEY: 'k', RESEND_AUDIENCE_ID: 'aud', LEADS_ADMIN_TOKEN: 'adm' }
      const res = await worker.fetch(new Request('https://w/subscribe', {
        method: 'POST', headers: { Origin: 'http://localhost:5173', 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'p@x.io', source: 'delivery_demo:project_plan', locale: 'en', surface: 'delivery_demo', interest: 'project_plan', consent: 'Only about the Project plan.' }),
      }), env)
      expect(await res.json()).toEqual({ ok: true })
      expect(calls).toEqual(['https://api.resend.com/audiences/aud/contacts'])
      const list = await worker.fetch(new Request('https://w/subscribers?interest=project_plan&format=json', { headers: { Authorization: 'Bearer adm' } }), env)
      const data = await list.json() as { subscribers: { email: string; consent: string }[] }
      expect(data.subscribers).toHaveLength(1)
      expect(data.subscribers[0]).toMatchObject({ email: 'p@x.io', consent: 'Only about the Project plan.' })
      expect((await worker.fetch(new Request('https://w/subscribers'), env)).status).toBe(401)
    } finally {
      globalThis.fetch = realFetch
    }
  })
})

describe('letters after the opening of 1 January 2027', () => {
  const o = { base: 'https://www.ifcvieweronline.eu/', unsubscribeUrl: 'https://w/unsubscribe?x', now: new Date('2027-01-02T12:00:00Z') }
  const LANGS = ['en', 'es', 'fr', 'de', 'pt', 'it', 'zh', 'ja', 'th', 'ca']
  const NOT_SOLD = /not on sale|not open yet|no se vende|no están abiertos|pas en vente|pas encore ouverts|nicht im Verkauf|noch nicht offen|não está à venda|não estão abertos|non è in vendita|non sono ancora aperti|no es ven|no estan oberts|还不出售|还没开放|販売はしていません|まだ始まって|ยังไม่ขาย|ยังไม่เปิด/
  it.each(LANGS)('%s: what is sold is never said to be closed, and has its price', (locale) => {
    const text = (interest: 'clash' | 'streaming' | 'report_19' | 'pro', source?: string) => renderedText({ interest, locale, source })
    const renderedText = (l: { interest: 'clash' | 'streaming' | 'report_19' | 'pro'; locale: string; source?: string }) => { const m = confirmationEmail(l, o); return `${m.subject} ${m.preheader} ${m.text}` }
    for (const t of [text('clash'), text('streaming'), text('report_19'), text('pro'), text('pro', 'checkout_disabled:account')]) {
      expect(t).not.toMatch(NOT_SOLD)
      expect(t).not.toMatch(/\{\{|\[\[/)
    }
    for (const t of [text('clash'), text('pro'), text('pro', 'checkout_disabled:account')]) expect(t).toContain('29')
    expect(text('report_19')).toContain('19')
    expect(confirmationEmail({ interest: 'pro', locale }, o).html).toContain('utm_campaign=pro')
  })
  it('Project is still waiting, and says so', () => {
    expect(confirmationEmail({ interest: 'project_plan', locale: 'es' }, o).text).toMatch(/no se vende/)
  })
})
