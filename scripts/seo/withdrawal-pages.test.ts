// /withdrawal/ ×10: the two steps the law asks for, the link of the receipt, and a
// way to withdraw when the script or the API is missing.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { JSDOM } from 'jsdom'
import { describe, expect, it } from 'vitest'
import { PRICING_LANGS as LANGS } from '../../src/lib/pricing/pricing-paths'
import { LEGAL_CONTACT, withdrawalLabel, withdrawalPath } from '../../src/lib/withdrawal/withdrawal-paths'
import { serpWidth } from '../../src/lib/serp-width'
import { render, sitemapBlock, stampWithdrawalApi } from './generate-withdrawal-pages'
import { WITHDRAWAL_COPY, type WithdrawalCopy } from './withdrawal/copy'

const ROOT = resolve(__dirname, '../..')
const lf = (f: string) => readFileSync(join(ROOT, 'public', f), 'utf8').replace(/\r\n/g, '\n')
const API = 'https://api.example.test'
const TOKEN = 'Ab_-'.repeat(10) + 'xyz.0f8fad5b-d9cb-469f-a165-70867728950e'
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'

interface Call { url: string; body: string; at: string }
type Answer = { status: number; body: unknown } | 'down' | 'silent'
function open(l: string, { hash = '', api = API, answer = { status: 200, body: { received: true, receivedAt: '2027-01-28T10:20:30.000Z' } } as Answer, languages = [l] } = {}) {
  const calls: Call[] = []
  let now = answer
  const dom = new JSDOM(render(l as 'en').replace('data-api=""', `data-api="${api}"`), {
    url: `https://www.ifcvieweronline.eu${withdrawalPath(l)}${hash}`, runScripts: 'dangerously', pretendToBeVisual: true,
    beforeParse(w) {
      Object.defineProperty(w.navigator, 'userAgent', { value: CHROME })
      Object.defineProperty(w.navigator, 'webdriver', { value: false })
      Object.defineProperty(w.navigator, 'languages', { value: languages })
      ;(w as unknown as { fetch: unknown }).fetch = (url: string, init?: { body?: string }) => {
        calls.push({ url, body: init?.body ?? '', at: w.location.href })
        if (now === 'silent') return new Promise(() => {})
        if (now === 'down') return Promise.reject(new Error('offline'))
        const a = now
        return Promise.resolve({ ok: a.status < 400, status: a.status, json: () => Promise.resolve(a.body) })
      }
      w.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as unknown as typeof w.matchMedia
    },
  })
  const d = dom.window.document, $ = (id: string) => d.getElementById(id)!
  const late: (() => void)[] = []
  const settle = async () => { for (let i = 0; i < 12; i++) await Promise.resolve() }
  return {
    d, $, calls, settle,
    /** The page's long timers are kept, to be run by elapse(). */
    runTimers: () => { dom.window.setTimeout = ((f: () => void, ms: number) => { if (ms === 20_000) late.push(f); return 0 }) as unknown as typeof dom.window.setTimeout },
    elapse: () => { for (const f of late) f() },
    sent: () => calls.filter((c) => c.url.startsWith(API)), location: () => dom.window.location.href,
    shown: () => [...d.querySelectorAll<HTMLElement>('main .box')].filter((x) => !x.hidden).map((x) => x.id),
    set: (id: string, v: string) => { ($(id) as HTMLInputElement).value = v },
    submit: () => { d.querySelector<HTMLButtonElement>('#w-form button')!.click() },
    click: async (id: string) => { $(id).click(); await settle() },
    then: (a: Answer) => { now = a },
  }
}
type Page = ReturnType<typeof open>
const fill = (p: Page, ref = '') => { p.set('w-name', '  Ana   Pérez '); p.set('w-email', 'ana@example.com'); p.set('w-ref', ref) }

describe('the pages', () => {
  it('are on disk and in the sitemap, as the generator writes them', () => {
    const sm = lf('sitemap.xml')
    expect(sm.split(sitemapBlock())).toHaveLength(2)
    expect(sm).toContain('/terms/</loc>')
    for (const l of LANGS) expect(lf(`${withdrawalPath(l)}index.html`) === render(l), l).toBe(true)
    expect(new Set(LANGS.map(withdrawalPath)).size).toBe(LANGS.length)
    expect(withdrawalPath('en')).toBe('/withdrawal/') // the receipt links there
  }, 60_000)

  it('the texts are complete and fit a search result', () => {
    const keys = (o: object): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [k] : Array.isArray(v) ? v.map((_, i) => `${k}${i}`) : keys(v as object).map((x) => `${k}.${x}`)))
    for (const l of LANGS) {
      const c = WITHDRAWAL_COPY[l]
      expect(keys(c), l).toEqual(keys(WITHDRAWAL_COPY.en))
      expect(serpWidth(c.title), l).toBeLessThanOrEqual(60)
      expect(serpWidth(c.desc), l).toBeLessThanOrEqual(160)
      expect([c.doneP.includes('{date}'), c.doneP.includes('{email}'), c.form[1].includes('{seller}')], l).toEqual([true, true, true])
    }
  })

  const LEGAL: Partial<Record<(typeof LANGS)[number], [string, string]>> = {
    en: ['Withdraw from contract here', 'Confirm withdrawal'], es: ['Desistir del contrato aquí', 'Confirmar desistimiento'],
    de: ['Vertrag widerrufen', 'Widerruf bestätigen'], fr: ['Renoncer au contrat ici', 'Confirmer la rétractation'],
    pt: ['Retrate-se do contrato aqui', 'Confirmar retratação'], it: ['Recedere dal contratto qui', 'Conferma recesso'],
  }
  it.each(LANGS)('%s: the two buttons, one after the other, by keyboard and with the wording of the law', async (l) => {
    const p = open(l)
    const [first, second] = [p.d.querySelector('#w-form button')!, p.$('w-confirm')]
    expect(first.textContent).toBe(withdrawalLabel(l))
    if (LEGAL[l]) expect([first.textContent, second.textContent]).toEqual(LEGAL[l])
    expect(second.textContent!.trim()).toBeTruthy()
    expect([first.tagName, first.getAttribute('type'), second.tagName]).toEqual(['BUTTON', 'submit', 'BUTTON'])
    for (const i of p.d.querySelectorAll('#w-form input')) expect(p.d.querySelector(`label[for="${i.id}"]`), i.id).not.toBeNull()
    expect(p.shown()).toEqual(['w-form'])
    fill(p)
    p.submit()
    expect(p.shown()).toEqual(['w-review'])
    expect(p.d.activeElement!.id).toBe('w-review-h')
    expect(p.sent()).toEqual([])
    await p.click('w-confirm')
    expect(p.shown()).toEqual(['w-done'])
    expect(JSON.parse(p.sent()[0].body)).toEqual({ name: 'Ana Pérez', email: 'ana@example.com', lang: l })
    expect(p.$('w-done-p').textContent).toContain('ana@example.com')
    expect(p.$('w-done-p').textContent).toContain('2027')
    expect(p.d.querySelector('main')!.textContent).not.toMatch(/undefined|\{\w+\}/)
  })
})

describe('sending it', () => {
  it('asks for a name and an email, never for the reference; it can be changed before sending', async () => {
    const p = open('en')
    p.submit()
    expect(p.shown()).toEqual(['w-form'])
    expect([p.$('w-name-err').textContent, p.$('w-email-err').textContent]).toEqual([WITHDRAWAL_COPY.en.errName, WITHDRAWAL_COPY.en.errEmail])
    expect(p.d.activeElement!.id).toBe('w-name')
    fill(p, 'INV-1')
    p.submit()
    await p.click('w-back')
    expect(p.shown()).toEqual(['w-form'])
    p.submit()
    await p.click('w-confirm')
    expect(JSON.parse(p.sent()[0].body)).toMatchObject({ reference: 'INV-1' })
  })

  it.each([['429', { status: 429, body: { error: { code: 'rate_limited' } } }], ['503', { status: 503, body: { error: { code: 'service_disabled' } } }]] as [string, Answer][])('%s: gives the mail address with the message written, and can try again', async (_n, answer) => {
    const p = open('es', { answer })
    fill(p, 'Pro & más')
    p.submit()
    await p.click('w-confirm')
    expect(p.shown()).toEqual(['w-fail'])
    expect(p.$('w-fail-p').textContent).toBe(WITHDRAWAL_COPY.es.failP)
    const mail = new URL(p.$('w-mail').getAttribute('href')!)
    expect(mail.pathname).toBe(LEGAL_CONTACT)
    expect(mail.searchParams.get('body')).toMatch(/Ana Pérez[\s\S]*ana@example\.com[\s\S]*Pro & más/)
    p.then({ status: 200, body: { received: true, receivedAt: '2027-01-28T10:20:30.000Z' } })
    await p.click('w-retry')
    expect(p.shown()).toEqual(['w-done'])
  })

  it.each(LANGS)('%s: with no answer it does not say that nothing was sent, not even after a later refusal', async (l) => {
    const c = WITHDRAWAL_COPY[l]
    for (const answer of ['down', { status: 500, body: {} }, { status: 200, body: {} }] as Answer[]) {
      const p = open(l, { answer })
      fill(p)
      p.submit()
      await p.click('w-confirm')
      const said = () => [p.$('w-fail-h').textContent, p.$('w-fail-p').textContent]
      expect(said()).toEqual([c.maybeH, c.maybeP])
      p.then({ status: 429, body: {} })
      await p.click('w-retry')
      expect(said()).toEqual([c.maybeH, c.maybeP])
      // The same statement again: the API keeps one a day of each, by these fields.
      expect(p.sent()[1].body).toBe(p.sent()[0].body)
    }
  }, 60_000)

  it('no answer in 20 s is no answer', async () => {
    const p = open('en', { answer: 'silent' })
    p.runTimers()
    fill(p)
    p.submit()
    await p.click('w-confirm')
    expect(p.shown()).toEqual(['w-review'])
    p.elapse()
    await p.settle()
    expect(p.$('w-fail-p').textContent).toBe(WITHDRAWAL_COPY.en.maybeP)
  })

  it('400: back to the email', async () => {
    const p = open('en', { answer: { status: 400, body: {} } })
    fill(p)
    p.submit()
    await p.click('w-confirm')
    expect(p.shown()).toEqual(['w-form'])
    expect(p.$('w-email-err').hidden).toBe(false)
  })

  it('without an API address, and without JavaScript, there is the mail', async () => {
    const p = open('en', { api: '' })
    fill(p)
    p.submit()
    await p.click('w-confirm')
    expect(p.shown()).toEqual(['w-fail'])
    for (const l of LANGS) {
      const d = new JSDOM(render(l)).window.document
      expect(d.querySelector('#w-form')!.getAttribute('action'), l).toMatch(`mailto:${LEGAL_CONTACT}`)
      expect(d.querySelector('noscript')!.textContent, l).toContain(WITHDRAWAL_COPY[l].nojs.slice(0, 20))
      expect(d.querySelector('main > p a')!.getAttribute('href'), l).toBe(`mailto:${LEGAL_CONTACT}`)
    }
  }, 60_000)

  it('nothing typed reaches analytics', async () => {
    const p = open('en')
    fill(p, 'INV-1')
    p.submit()
    await p.click('w-confirm')
    const rest = p.calls.filter((c) => !c.url.startsWith(API))
    expect(rest.map((c) => (JSON.parse(c.body) as { event: string }).event)).toEqual(['$pageview'])
    expect(JSON.stringify(rest)).not.toMatch(/ana|Pérez|INV-1/i)
  })
})

describe('the link of the receipt', () => {
  const hash = `#confirm=${TOKEN}`

  it('leaves the address before anything is sent, and only a click sends it, whole', async () => {
    const p = open('en', { hash, answer: { status: 200, body: { confirmed: true } } })
    expect(p.location()).toBe('https://www.ifcvieweronline.eu/withdrawal/')
    expect(p.shown()).toEqual(['w-link'])
    expect(p.calls.length).toBeGreaterThan(0) // analytics
    expect(JSON.stringify(p.calls)).not.toContain('Ab_-')
    expect(p.sent()).toEqual([])
    await p.click('l-go')
    expect(p.sent().map((c) => [c.url, JSON.parse(c.body)])).toEqual([[`${API}/withdrawal/confirm`, { token: TOKEN }]])
    expect(p.shown()).toEqual(['w-link-done'])
    expect(p.$('l-done-h').textContent).toBe(WITHDRAWAL_COPY.en.link.okH)
  })

  it('the script that takes it is the first of the page', () => {
    for (const l of LANGS) expect(new JSDOM(render(l)).window.document.querySelector('script')!.textContent, l).toContain('#confirm=')
  }, 60_000)

  it('used or expired: says so, and that the withdrawal still counts', async () => {
    const p = open('en', { hash, answer: { status: 200, body: { confirmed: false } } })
    await p.click('l-go')
    expect(p.$('l-done-h').textContent).toBe(WITHDRAWAL_COPY.en.link.noH)
    expect(p.$('l-mail').hidden).toBe(false)
  })

  it('no answer: can be tried again with the same token', async () => {
    const p = open('en', { hash, answer: 'down' })
    await p.click('l-go')
    expect(p.shown()).toEqual(['w-link'])
    expect(p.$('l-h').textContent).toBe(WITHDRAWAL_COPY.en.link.maybeH)
    expect(p.$('l-p').textContent).toBe(WITHDRAWAL_COPY.en.link.maybeP)
    expect(p.$('l-to').hidden).toBe(false)
    p.then({ status: 200, body: { confirmed: true } })
    await p.click('l-go')
    expect(JSON.parse(p.sent()[1].body)).toEqual({ token: TOKEN })
    expect(p.shown()).toEqual(['w-link-done'])
  })

  it('refused: it has not arrived, and says so', async () => {
    const p = open('en', { hash, answer: { status: 429, body: {} } })
    await p.click('l-go')
    expect(p.$('l-h').textContent).toBe(WITHDRAWAL_COPY.en.link.failH)
  })

  it('the mail opens the English page: that part is in the reader’s language', () => {
    const p = open('en', { hash, languages: ['es-ES', 'en'] })
    expect([p.$('w-link').lang, p.$('l-go').textContent]).toEqual(['es', WITHDRAWAL_COPY.es.link.btn])
    expect(open('en', { hash, languages: ['pl', 'en'] }).$('l-go').textContent).toBe(WITHDRAWAL_COPY.en.link.btn)
  })
})

describe('what it promises', () => {
  /** Neither the end of the subscription at once nor a refund by itself. */
  const PROMISE = /immediately|at once|right away|automatic|refund|inmediat|en el acto|automátic|reembols|sofort|automatisch|erstatt|immédiat|automatique|rembours|imediat|subito|rimbors|immediat|reemborsament|立即|自动|退款|すぐ|自動|返金|ทันที|อัตโนมัติ|คืนเงิน/i
  it('is only a dated receipt by email', () => {
    const flat = (c: WithdrawalCopy) => JSON.stringify(c)
    for (const l of LANGS) expect(PROMISE.exec(flat(WITHDRAWAL_COPY[l]))?.[0], l).toBeUndefined()
  })
})

it('the build sets the address of the API, and nothing that is not one', () => {
  const dir = mkdtempSync(join(tmpdir(), 'withdrawal-'))
  try {
    for (const l of LANGS) { const f = join(dir, withdrawalPath(l), 'index.html'); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, '<form data-api="">') }
    const page = () => readFileSync(join(dir, 'withdrawal/index.html'), 'utf8')
    for (const bad of [undefined, '', 'javascript:1', 'https://a"b']) expect(stampWithdrawalApi(dir, bad)).toBe(0)
    expect(page()).toBe('<form data-api="">')
    expect(stampWithdrawalApi(dir, `${API}/`)).toBe(10)
    expect(page()).toBe(`<form data-api="${API}">`)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
