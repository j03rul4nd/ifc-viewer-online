// Every static page that posts to PostHog on its own says which site it is on
// ($host) and stays quiet on localhost and for bots, like the app does.

import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { JSDOM } from 'jsdom'
import { describe, expect, it } from 'vitest'
import { isBotTraffic } from '../../src/lib/analytics'
import { render as founder } from './generate-founder-pages'
import { render as offer } from './generate-offer-landings'
import { renderPlanPage } from './generate-plan-pages'
import { renderPricingPage } from './generate-pricing-pages'
import { render as terrain } from './generate-terrain-landing'
import { OFFERS } from './offer-landings/pages'
import { BOT_JS } from './static-analytics'

const ROOT = resolve(__dirname, '..', '..')
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const GOOGLEBOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
const LIVE = 'https://www.ifcvieweronline.eu/some/page/'

interface Sent { event: string; properties: Record<string, unknown> }

function open(html: string, { url = LIVE, ua = CHROME, webdriver = false } = {}): Sent[] {
  const sent: Sent[] = []
  const dom = new JSDOM(html, {
    url,
    runScripts: 'dangerously',
    beforeParse(win) {
      Object.defineProperty(win.navigator, 'userAgent', { value: ua })
      Object.defineProperty(win.navigator, 'webdriver', { value: webdriver })
      ;(win as unknown as { fetch: unknown }).fetch = (u: string, init?: { body?: string }) => {
        if (String(u).includes('/i/v0/e/') && init?.body) sent.push(JSON.parse(init.body) as Sent)
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true }) })
      }
      win.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as unknown as typeof win.matchMedia
    },
  })
  dom.window.close()
  return sent
}

const PAGES: [string, () => string][] = [
  ['pricing', () => renderPricingPage('en')],
  ['plan', () => renderPlanPage('en', 'pro')],
  ['founder', () => founder('en')],
  ['offer', () => offer(OFFERS[0], 'en')],
  ['terrain', () => terrain('en')],
]

describe.each(PAGES)('%s page analytics', (_name, html) => {
  it('every event carries $host and $pathname', () => {
    const sent = open(html())
    expect(sent.map((e) => e.event)).toContain('$pageview')
    for (const e of sent) {
      expect(e.properties.$host, e.event).toBe('www.ifcvieweronline.eu')
      expect(e.properties.$pathname, e.event).toBe('/some/page/')
    }
  })

  it('sends nothing from localhost, to crawlers or to automated browsers', () => {
    expect(open(html(), { url: 'http://localhost:5173/some/page/' })).toEqual([])
    expect(open(html(), { ua: GOOGLEBOT })).toEqual([])
    expect(open(html(), { webdriver: true })).toEqual([])
  })
})

it.each(['report', 'pro', 'project'] as const)('the %s page says which plan was seen', (plan) => {
  expect(open(renderPlanPage('es', plan)).find((e) => e.event === 'pricing_viewed')?.properties).toMatchObject({ plan, surface: 'plan_page', lang: 'es' })
})

it('a click on a plan page is reported with its button and plan', () => {
  const sent: Sent[] = []
  const dom = new JSDOM(renderPlanPage('en', 'project'), {
    url: LIVE, runScripts: 'dangerously',
    beforeParse(win) {
      Object.defineProperty(win.navigator, 'userAgent', { value: CHROME })
      ;(win as unknown as { fetch: unknown }).fetch = (_u: string, init?: { body?: string }) => { if (init?.body) sent.push(JSON.parse(init.body) as Sent); return Promise.resolve({ ok: true }) }
      win.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as unknown as typeof win.matchMedia
    },
  })
  dom.window.document.querySelector<HTMLElement>('a[href^="/call"]')!.click()
  expect(sent.at(-1)).toMatchObject({ event: 'pricing_cta_clicked', properties: { cta: 'write_project', plan: 'project' } })
})

describe('static analytics', () => {
  it('uses the same bot rule as the app', () => {
    const bot = new Function('navigator', `${BOT_JS};return bot()`) as (n: { userAgent: string; webdriver: boolean }) => boolean
    for (const ua of [CHROME, GOOGLEBOT, '', 'curl/8.4.0', 'HeadlessChrome/131.0', 'Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0.0.0'])
      for (const webdriver of [false, true]) expect(bot({ userAgent: ua, webdriver }), ua).toBe(isBotTraffic(ua, webdriver))
  })

  it('no published page posts to PostHog without $host', () => {
    const posting = (readdirSync(join(ROOT, 'public'), { recursive: true }) as string[])
      .filter((f) => f.endsWith('.html'))
      .map((f) => ({ f, s: readFileSync(join(ROOT, 'public', f), 'utf-8') }))
      .filter(({ s }) => s.includes('/i/v0/e/'))
    expect(posting.length).toBeGreaterThanOrEqual(50)
    expect(posting.filter(({ s }) => !s.includes('$host:location.hostname') || !s.includes('bot()')).map(({ f }) => f)).toEqual([])
  }, 60_000)
})
