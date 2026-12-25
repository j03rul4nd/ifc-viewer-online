import { existsSync } from 'node:fs'
import { describe, it, expect, vi } from 'vitest'
import { PRICES, formatEur } from '../pricing/plans'
import { renderLeadMail, MAIL_KINDS, MAIL_LANGS, mailLang } from './lead-mail-copy'
import { sendPreviewMail } from './lead-mail'
import { SUPPORTED_LOCALES } from '../../i18n/registry'
import { pricingPath } from '../pricing/pricing-paths'
import en from './mail-copy/en'
// @ts-expect-error plain JS Worker module
import worker from '../../../cf-worker/worker.js'

const O = { base: 'https://www.ifcvieweronline.eu/', unsubscribeUrl: 'https://w/unsubscribe?x' }
const LIFECYCLE = ['signin_welcome', 'first_upload', 'performance_tips', 'error_tips', 'checkout_abandoned', 'purchase_receipt', 'payments_open'] as const

function memKV() {
  const m = new Map<string, string>()
  return { m, async get(k: string) { return m.get(k) ?? null }, async put(k: string, v: string) { m.set(k, v) } }
}

describe('lifecycle mails', () => {
  it('cover every site language and every kind', () => {
    expect([...MAIL_LANGS].sort()).toEqual([...SUPPORTED_LOCALES].sort())
    for (const k of LIFECYCLE) expect(MAIL_KINDS).toContain(k)
    expect(MAIL_KINDS).toHaveLength(15)
    expect(mailLang('pt-BR')).toBe('pt')
    expect(mailLang('nl')).toBe('en')
  })

  it.each(MAIL_KINDS.flatMap((k) => MAIL_LANGS.map((l) => [k, l] as const)))('%s/%s: subject ≤45, 3 steps, unsubscribe, avatar, no pixel, native copy', (k, l) => {
    const m = renderLeadMail(k, l, O)
    expect(m.subject.length).toBeLessThanOrEqual(45)
    expect(m.html.match(/<li /g)).toHaveLength(3)
    expect(m.html).toContain('https://w/unsubscribe?x')
    expect(m.text).toContain('https://w/unsubscribe?x')
    expect(m.html).toContain('/email/joel-avatar.png')
    expect(m.html).not.toMatch(/<img[^>]+(width="1"|height="1")/)
    expect(m.html).toContain(`<html lang="${l}">`)
    // One capture of the product, in the reader's language, and published.
    const shot = [...m.html.matchAll(/<img[^>]+src="([^"]+)"/g)].map((x) => new URL(x[1]).pathname).filter((x) => /^\/(blog\/images|screens\/proof)\//.test(x))
    expect(shot.length).toBeGreaterThan(0)
    for (const file of shot) {
      expect(existsSync(`public${file}`), file).toBe(true)
      if (!file.includes('joel-')) expect(file).toMatch(l === 'en' ? /[a-z0-9]\.jpg$/ : new RegExp(`-${l}\\.jpg$`))
    }
    expect(`${m.subject} ${m.text}`).not.toMatch(/[\u{1F300}-\u{1FAFF}]|\{\{/u)
    if (l !== 'en') expect(m.subject).not.toBe(renderLeadMail(k, 'en', O).subject)
  })

  it('pricing links go to the localized pricing page', () => {
    for (const l of MAIL_LANGS) {
      const m = renderLeadMail('payments_open', l, O)
      expect(m.html).toContain(`https://www.ifcvieweronline.eu${pricingPath(l)}?utm_source=email`)
    }
    expect(pricingPath('es')).toBe('/es/precios/')
  })

  it('payments_open states the catalogue prices', () => {
    const t = renderLeadMail('payments_open', 'en', { ...O, now: new Date('2027-01-10T09:00:00Z') }).text
    const P = PRICES, e = (n: number) => formatEur(n, 'en')
    for (const s of [e(P.pro.monthly), e(P.pro.yearly), e(P.project.monthly), e(P.project.perMonthYearly), '30 %', 'first year', 'first 50 purchases']) expect(t).toContain(s)
  })

  it('account letters say sync is on and files are uploaded only by choice', () => {
    expect(en.copy.signin_welcome.open.join(' ')).toMatch(/follows you to any device/)
    expect(en.copy.welcome.open.join(' ')).toMatch(/only the scores; your files are not uploaded unless you choose to/)
    for (const l of MAIL_LANGS) {
      for (const k of ['welcome', 'signin_welcome'] as const) {
        expect(renderLeadMail(k, l, O).text).not.toMatch(/not switched on|no está activada|stays on this computer/)
      }
    }
  })

  it('account letters use the account footer', () => {
    expect(renderLeadMail('first_upload', 'en', O).text).toMatch(/you have an account/)
    expect(renderLeadMail('clash', 'en', O).text).toMatch(/you left your email/)
  })
})

describe('sendPreviewMail', () => {
  const ENV = { RESEND_API_KEY: 're_test', LEAD_MAIL_FROM: 'Joel <hola@ifcvieweronline.eu>', LEAD_UNSUB_SECRET: 's' }

  it('sends one [TEST] mail, counts it, stores no lead', async () => {
    const kv = memKV(); const f = vi.fn(async () => new Response('{}', { status: 200 }))
    const r = await sendPreviewMail({ ...ENV, LEADS: kv }, { to: 'me@x.io', kind: 'first_upload', locale: 'ja' }, { fetch: f })
    expect(r).toEqual({ ok: true })
    const body = JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string)
    expect(body.subject).toBe(`[TEST] ${renderLeadMail('first_upload', 'ja', O).subject}`)
    expect(body.to).toEqual(['me@x.io'])
    expect([...kv.m.keys()].every((k) => k.startsWith('spend:mail:'))).toBe(true)
    expect([...kv.m.keys()]).toHaveLength(2)
  })

  it('validates input and respects KILL_MAIL and the cap', async () => {
    const f = vi.fn(async () => new Response('{}'))
    expect(await sendPreviewMail({ ...ENV, LEADS: memKV() }, { to: 'nope', kind: 'clash' }, { fetch: f })).toMatchObject({ status: 400 })
    expect(await sendPreviewMail({ ...ENV, LEADS: memKV() }, { to: 'a@b.co', kind: 'bogus' }, { fetch: f })).toMatchObject({ status: 400 })
    expect(await sendPreviewMail({ ...ENV, LEADS: memKV(), KILL_MAIL: 'true' }, { to: 'a@b.co', kind: 'clash' }, { fetch: f })).toMatchObject({ status: 429 })
    const kv = memKV()
    const env = { ...ENV, LEADS: kv, LEAD_MAIL_DAILY_CAP: '1' }
    expect((await sendPreviewMail(env, { to: 'a@b.co', kind: 'clash' }, { fetch: f })).ok).toBe(true)
    expect(await sendPreviewMail(env, { to: 'a@b.co', kind: 'clash' }, { fetch: f })).toMatchObject({ status: 429 })
    expect(f).toHaveBeenCalledTimes(1)
  })
})

describe('Worker POST /mail-preview', () => {
  it('needs the admin token, then sends through Resend', async () => {
    const kv = memKV()
    const calls: string[] = []
    const realFetch = globalThis.fetch
    globalThis.fetch = (async (u: string) => { calls.push(String(u)); return new Response('{}', { status: 200 }) }) as typeof fetch
    try {
      const env = { LEADS: kv, RESEND_API_KEY: 'k', LEAD_MAIL_FROM: 'x@y.z', LEADS_ADMIN_TOKEN: 'adm' }
      const req = (auth?: string) => new Request('https://w/mail-preview', {
        method: 'POST', headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: auth } : {}) },
        body: JSON.stringify({ to: 'me@x.io', kind: 'payments_open', locale: 'es' }),
      })
      expect((await worker.fetch(req(), env)).status).toBe(401)
      expect((await worker.fetch(req('Bearer nope'), env)).status).toBe(401)
      expect(calls).toHaveLength(0)
      const ok = await worker.fetch(req('Bearer adm'), env)
      expect(await ok.json()).toEqual({ ok: true })
      expect(calls).toEqual(['https://api.resend.com/emails'])
      expect([...kv.m.keys()].some((k) => k.startsWith('sub:'))).toBe(false)
    } finally {
      globalThis.fetch = realFetch
    }
  })
})
