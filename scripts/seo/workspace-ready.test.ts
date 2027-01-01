// The sale pages describe an open workspace only when the build opens it, and
// then no sentence is left saying it is coming. pricing-honest-copy.test.ts
// covers the committed state, where it is not open.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { JSDOM } from 'jsdom'
import { PRICING_LANGS, type PricingLang } from '../../src/lib/pricing/pricing-paths'
import { WORKSPACE_FLAGS, WORKSPACE_READY, isComing, patched, workspaceReady } from './workspace-ready'
import { READY_COPY } from './pricing/workspace-ready-copy'
import { PAGE_COPY } from './pricing/pricing-page-copy'
import { DETAIL_COPY, DETAIL_PLANS } from './pricing/plan-detail-copy'

vi.setSystemTime(new Date('2026-12-25T12:00:00Z'))

const strings = (o: unknown): string[] => (typeof o === 'string' ? [o] : o && typeof o === 'object' ? Object.values(o).flatMap(strings) : [])
const PREVIEW: Record<PricingLang, RegExp> = {
  en: /preview|test server|staging/i, es: /vista previa|servidor de pruebas/i, de: /Vorschau|Testserver/i, fr: /aperçu|serveur de test/i, pt: /pré-visualização|servidor de teste/i,
  it: /anteprima|server di prova/i, ca: /vista prèvia|servidor de proves/i, zh: /预览版|测试服务器/, ja: /プレビュー|テストサーバ/, th: /รุ่นตัวอย่าง|เซิร์ฟเวอร์ทดสอบ/,
}

describe('the state', () => {
  it('needs the four switches of the app, all of them true', () => {
    const all = Object.fromEntries(WORKSPACE_FLAGS.map((f) => [f, 'true']))
    expect(workspaceReady(all)).toBe(true)
    for (const f of WORKSPACE_FLAGS) for (const v of [undefined, '', 'false', '1']) expect(workspaceReady({ ...all, [f]: v }), `${f}=${v}`).toBe(false)
    // Selling is another decision.
    expect(workspaceReady({ VITE_BILLING_ENABLED: 'true' })).toBe(false)
    expect(WORKSPACE_READY).toBe(false)
  })
  it('patches by position and stops at a position that is not there', () => {
    expect(patched({ a: ['x', 'y'], b: 'z' }, { a: { 1: 'Y' } })).toEqual({ a: ['x', 'Y'], b: 'z' })
    expect(patched({ a: ['x', 'y'] }, { a: ['only'] })).toEqual({ a: ['only'] })
    expect(() => patched(['x'], { 3: 'y' })).toThrow(/no item 3/)
  })
})

describe('not open: nothing shared is said to work', () => {
  it.each(PRICING_LANGS)('%s: the example and the comparison stay with what one person can do today', (l) => {
    const ready = READY_COPY[l].page as unknown as { example: { steps: { pro: string; project: string } }; comparison: { rows: string[][] } }
    expect(PAGE_COPY[l].proInc).toBeUndefined()
    expect(PAGE_COPY[l].projectInc).toBeUndefined()
    expect(PAGE_COPY[l].example.steps.pro).not.toBe(ready.example.steps.pro)
    expect(PAGE_COPY[l].example.steps.project).not.toBe(ready.example.steps.project)
    // Shared folders, sign-off and the client's page wait.
    expect(PAGE_COPY[l].comparison.rows).toHaveLength(2)
    expect(ready.comparison.rows).toHaveLength(4)
    expect(PAGE_COPY[l].comparison.rows[1][2]).not.toBe(ready.comparison.rows[3][2])
    const d = READY_COPY[l].detail as { plans: Record<'pro' | 'project', { lead: string }> }
    for (const p of ['pro', 'project'] as const) expect(DETAIL_COPY[l].plans[p].lead, p).not.toBe(d.plans[p].lead)
  })
  it('the texts for later carry no mark themselves', () => {
    for (const l of PRICING_LANGS) for (const s of strings(READY_COPY[l])) { expect(isComing(l, s), `${l}: ${s}`).toBe(false); expect(s, l).not.toMatch(PREVIEW[l]) }
  })
})

describe('open', () => {
  type Mods = { pricing: typeof import('./generate-pricing-pages'); plan: typeof import('./generate-plan-pages'); page: typeof import('./pricing/pricing-page-copy'); detail: typeof import('./pricing/plan-detail-copy'); ws: typeof import('./pricing/workspace-features-copy'); i18n: typeof import('./pricing/pricing-i18n') }
  let m: Mods
  beforeAll(async () => {
    for (const f of [...WORKSPACE_FLAGS, 'VITE_BILLING_ENABLED']) vi.stubEnv(f, 'true')
    vi.resetModules()
    m = { pricing: await import('./generate-pricing-pages'), plan: await import('./generate-plan-pages'), page: await import('./pricing/pricing-page-copy'), detail: await import('./pricing/plan-detail-copy'), ws: await import('./pricing/workspace-features-copy'), i18n: await import('./pricing/pricing-i18n') }
  }, 60_000)
  afterAll(() => { vi.unstubAllEnvs(); vi.resetModules() })

  it.each(PRICING_LANGS)('%s: what the workspace does has no mark left', (l) => {
    const d = m.detail.DETAIL_COPY[l].plans, w = m.ws.WORKSPACE_COPY[l], c = m.i18n.COPY[l], p = m.page.PAGE_COPY[l]
    const works = [
      ...p.proInc!, ...p.projectInc!, ...strings(p.example), ...strings(p.comparison), d.pro.lead, d.project.lead, d.project.description,
      ...d.project.features.map((x) => x.body), d.project.compare[0].plan, d.project.compare[5].plan,
      c.price.seats, c.rows.link.project!, c.rows.ids.label, w.h2, w.sub, ...(['files', 'gate', 'roles', 'pages'] as const).map((k) => w.items[k][1]),
    ]
    expect(works.filter((s) => isComing(l, s) || PREVIEW[l].test(s) || !s.trim())).toEqual([])
    // Still pending, and still said: the company's colours on a certificate.
    expect(isComing(l, w.items.certs[1])).toBe(true)
    expect(isComing(l, c.rows.storage.project!) || isComing(l, c.rows.storage.label)).toBe(true)
  })

  it.each(PRICING_LANGS)('%s: the pages', (l) => {
    const html = m.pricing.renderPricingPage(l), doc = new JSDOM(html).window.document
    expect(html).toContain('<meta name="x-workspace" content="on" />')
    expect(doc.querySelectorAll('.plan-diff tbody tr')).toHaveLength(4)
    expect(doc.querySelectorAll('#plan-pro .inc li')).toHaveLength(4)
    const inc = [...doc.querySelectorAll('#plan-project .inc li')].map((e) => e.textContent!)
    expect(inc).toHaveLength(4)
    expect(inc.filter((s) => /5/.test(s)), 'the seats, once').toHaveLength(1)
    expect(doc.querySelector('#plan-project a.btn')!.getAttribute('href')).toBe('?plan=project#notify')
    for (const p of DETAIL_PLANS) {
      const { title, description } = m.plan.planMeta(l, p), page = m.plan.renderPlanPage(l, p)
      expect(title.length, title).toBeGreaterThan(10)
      expect(title.length, title).toBeLessThanOrEqual(60)
      expect(description.length, description).toBeLessThanOrEqual(160)
      expect(page.replace(/<(script|style)[\s\S]*?<\/\1>/g, ''), p).not.toMatch(/\{\w+[}|]/)
      if (p === 'pro') expect(page).toContain('data-convert-limits')
    }
  })
})
