// Opening day: a build never mixes an app that sells with pages that do not, or the reverse.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { updateSitemap as founderSitemap } from './generate-founder-pages'
import { updateSitemap as planSitemap } from './generate-plan-pages'
import { updateSitemap as pricingSitemap } from './generate-pricing-pages'
import { requireSalePages, SALE_PAGES } from './sale-pages'

const ROOT = resolve(__dirname, '../..')
const dir = mkdtempSync(join(tmpdir(), 'sale-pages-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))
const page = (p: string, state: string | null) => {
  mkdirSync(join(dir, p), { recursive: true })
  writeFileSync(join(dir, p, 'index.html'), `<head>${state ? `<meta name="x-billing" content="${state}" />` : ''}</head>`)
}
const all = (state: string) => { for (const p of SALE_PAGES) page(p, state) }
const build = (v: string | undefined) => () => requireSalePages({ VITE_BILLING_ENABLED: v }, dir)

describe('the pages in the tree and the build', () => {
  it('billing on with pages from before: stops, and names the command', () => {
    all('off')
    expect(build('true')).toThrow(/billing on[\s\S]*50 of the 50[\s\S]*npx tsx scripts\/seo\/sale-pages\.ts on\n/)
    for (const off of [undefined, '', 'false', '0']) expect(build(off)).not.toThrow()
  })
  it('billing off with pages for sale: the other way round', () => {
    all('on')
    expect(build('false')).toThrow(/billing off[\s\S]*npx tsx scripts\/seo\/sale-pages\.ts off\n/)
    for (const on of ['true', '1']) expect(build(on)).not.toThrow()
  })
  it('one page left behind is enough, also one that is missing or does not say', () => {
    all('on')
    page('/ja/founder/', 'off')
    expect(build('true')).toThrow(/1 of the 50[\s\S]*\/ja\/founder\//)
    page('/ja/founder/', null)
    expect(build('true')).toThrow(/\/ja\/founder\//)
    rmSync(join(dir, 'ja/founder'), { recursive: true })
    expect(build('true')).toThrow(/\/ja\/founder\//)
  })
  it('the committed pages are the ones for billing off', () => {
    expect(() => requireSalePages({}, join(ROOT, 'public'))).not.toThrow()
  })
  it('writing the pages again, on any day, leaves the sitemap as it is', () => {
    const xml = readFileSync(join(ROOT, 'public/sitemap.xml'), 'utf8').replace(/\r\n/g, '\n')
    vi.useFakeTimers({ now: new Date('2027-01-02T12:00:00Z'), toFake: ['Date'] })
    try { expect(founderSitemap(planSitemap(pricingSitemap(xml))) === xml).toBe(true) } finally { vi.useRealTimers() }
  })
  // Loading the whole config here takes half a minute, so its text is read.
  it('the build asks before it starts, with its own env', () => {
    const plugin = readFileSync(join(ROOT, 'vite.config.ts'), 'utf8').split("name: 'generate-legal-page-shells'")[1]
    expect(plugin.slice(0, plugin.indexOf('closeBundle'))).toMatch(/apply: 'build'[\s\S]*configResolved\(c\) \{[^}]*requireSalePages\(c\.env, /)
  })
})
