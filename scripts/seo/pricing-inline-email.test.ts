// One email form for every paid plan: a card's link preselects the plan, the
// page posts {email, source, locale} to the capture Worker and reports focus /
// success (email_captured + lead_submitted, surface 'pricing', plan) / failure,
// never the email itself.

import { describe, expect, it } from 'vitest'
import { JSDOM } from 'jsdom'
import { NOTIFY_PLANS, renderPricingPage } from './generate-pricing-pages'
import { PRICING_LANGS, pricingPath } from '../../src/lib/pricing/pricing-paths'
import { COPY } from './pricing/pricing-i18n'

const flush = () => new Promise((r) => setTimeout(r, 0))

function open(lang: 'en' | 'es', ok: boolean, query = '') {
  const events: { event: string; properties: Record<string, unknown> }[] = []
  const posts: Record<string, unknown>[] = []
  const dom = new JSDOM(renderPricingPage(lang), {
    url: `https://www.ifcvieweronline.eu${pricingPath(lang)}${query}`,
    runScripts: 'dangerously',
    beforeParse(win) {
      ;(win as unknown as { fetch: unknown }).fetch = (u: string, init?: { body?: string }) => {
        const body = init?.body ? JSON.parse(init.body) : {}
        if (String(u).includes('/i/v0/e/')) { events.push(body); return Promise.resolve({ ok: true, json: () => Promise.resolve({}) }) }
        posts.push({ url: u, ...body })
        return Promise.resolve({ ok, json: () => Promise.resolve({ ok }) })
      }
      win.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as unknown as typeof win.matchMedia
      win.HTMLElement.prototype.scrollIntoView = function () {}
    },
  })
  return { dom, doc: dom.window.document, events, posts }
}

describe('one email form', () => {
  it.each(PRICING_LANGS)('%s: exactly one labelled email field, a plan chip per paid plan, no dialog', (lang) => {
    const doc = new JSDOM(renderPricingPage(lang)).window.document
    expect(doc.querySelector('dialog')).toBeNull()
    // The T-435 tripwire reservation (#tw-email) is a separate, deliberate form.
    expect(doc.querySelectorAll('input[type="email"]:not(#tw-email)')).toHaveLength(1)
    const form = doc.querySelector('form.notify')!
    const input = form.querySelector('input[type="email"]')!
    expect(form.querySelector(`label[for="${input.id}"]`)?.textContent).toBe(COPY[lang].dialog.email)
    expect([...form.querySelectorAll<HTMLInputElement>('input[name="plan"]')].map((i) => i.value)).toEqual([...NOTIFY_PLANS])
    expect(form.querySelector<HTMLInputElement>('input[name="plan"]:checked')!.value).toBe('pro')
    expect(form.querySelector('button[type="submit"]')!.textContent).toBe(COPY[lang].dialog.join)
  })

  it('a card link preselects its plan; success sends email_captured + lead_submitted without the email', async () => {
    const { dom, doc, events, posts } = open('es', true)
    doc.querySelector<HTMLAnchorElement>('#plan-project [data-notify]')!.click()
    expect(doc.querySelector<HTMLInputElement>('input[name="plan"]:checked')!.value).toBe('project')
    expect(dom.window.location.search).toBe('?plan=project')
    const form = doc.querySelector<HTMLFormElement>('form.notify')!
    const input = form.querySelector<HTMLInputElement>('input[type="email"]')!
    input.dispatchEvent(new dom.window.Event('focus'))
    input.dispatchEvent(new dom.window.Event('focus'))
    input.value = 'a@b.com'
    form.dispatchEvent(new dom.window.Event('submit', { cancelable: true }))
    await flush(); await flush(); await flush()
    expect(posts).toEqual([{ url: 'https://ifc-viewer-email-capture.joelbenitezdonari.workers.dev/subscribe', email: 'a@b.com', source: 'pricing:project', locale: 'es' }])
    expect(events.filter((e) => e.event === 'pricing_email_focus')).toHaveLength(1)
    expect(events.find((e) => e.event === 'pricing_email_focus')!.properties.plan).toBe('project')
    expect(events.find((e) => e.event === 'email_captured')!.properties).toMatchObject({ source: 'pricing:project', surface: 'pricing', plan: 'project' })
    expect(events.find((e) => e.event === 'lead_submitted')!.properties).toMatchObject({ source: 'pricing:project', surface: 'pricing', plan: 'project' })
    expect(JSON.stringify(events)).not.toContain('a@b.com')
    expect(form.classList.contains('done')).toBe(true)
    expect(form.querySelector('.msg')!.textContent).toBe(COPY.es.dialog.ok)
  })

  it('?plan= in the URL picks the plan; a failure is shown inline and tracked', async () => {
    const { dom, doc, events, posts } = open('en', false, '?plan=api')
    const form = doc.querySelector<HTMLFormElement>('form.notify')!
    form.querySelector<HTMLInputElement>('input[type="email"]')!.value = 'x@y.io'
    form.dispatchEvent(new dom.window.Event('submit', { cancelable: true }))
    await flush(); await flush(); await flush()
    expect(posts[0].source).toBe('pricing:api')
    expect(form.querySelector('.msg')!.textContent).toBe(COPY.en.dialog.err)
    expect(form.querySelector('button')!.disabled).toBe(false)
    expect(events.find((e) => e.event === 'pricing_email_error')!.properties.plan).toBe('api')
    expect(events.some((e) => e.event === 'email_captured' || e.event === 'lead_submitted')).toBe(false)
  })
})
