import { afterEach, describe, expect, it, vi } from 'vitest'
import { existsSync } from 'fs'
import path from 'path'
import { NAV_HINTS, NAV_KEYS } from './copy'
import { NAV_COPY, NAV_LANGS, SITE_HEADER_CSS, siteHeaderHtml, siteNav } from './site-nav'
import { ACCOUNT_KEY, afterSignIn, rememberAccount } from './account-hint'
import { mountSiteHeader, type SiteHeaderOptions } from './behaviour.js'

const PUBLIC = path.resolve(__dirname, '../../../public')
/** Written at build time, not in public/. */
const BUILT = /^\/([a-z]{2}\/)?(fix|blog)\/$|^\/sdk\/([a-z]{2}\/)?$/

let off: (() => void) | undefined
afterEach(() => { off?.(); off = undefined; document.body.innerHTML = ''; localStorage.clear(); delete document.documentElement.dataset.acct })
const mount = (opts: SiteHeaderOptions = {}) => {
  document.body.innerHTML = siteHeaderHtml('en', { app: true }) + '<main><button id="out">x</button></main>'
  const root = document.querySelector<HTMLElement>('.sn')!
  off = mountSiteHeader(root, opts)
  const d = [...root.querySelectorAll('details')]
  return { root, drops: d.filter((x) => !x.classList.contains('sn-m')), sheet: root.querySelector<HTMLDetailsElement>('.sn-m')! }
}
const open = (d: HTMLDetailsElement) => { d.open = true; d.dispatchEvent(new Event('toggle')) }
const key = (k: string) => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }))

describe('site header: contents', () => {
  it.each(NAV_LANGS)('%s: every link exists, every word is translated', (l) => {
    const nav = siteNav(l)
    for (const { href, label } of [...nav.groups.flatMap((g) => g.links), nav.pricing]) {
      expect(label).toBeTruthy()
      if (!BUILT.test(href)) expect(existsSync(path.join(PUBLIC, href, 'index.html')), href).toBe(true)
    }
    expect(Object.values(NAV_COPY[l]).every(Boolean)).toBe(true)
    for (const k of NAV_KEYS) {
      expect(NAV_HINTS[l][k].length, k).toBeLessThanOrEqual(52)
      if (l !== 'en') expect(NAV_HINTS[l][k], k).not.toBe(NAV_HINTS.en[k])
    }
  })
  it.each(NAV_LANGS)('%s: signing in and the dashboard are on the bar and in the phone menu', (l) => {
    document.body.innerHTML = siteHeaderHtml(l)
    for (const where of ['.sn-acts > ', '.sn-sheet ']) {
      expect(document.querySelector(`${where}a[href="/sign-in?redirect_url=%2Fdashboard"], ${where}.sn-out a[href="/sign-in?redirect_url=%2Fdashboard"]`), where).not.toBeNull()
      expect(document.querySelector(`${where}a[href="/dashboard"], ${where}.sn-has a[href="/dashboard"]`), where).not.toBeNull()
    }
  })
  it('few choices at a time: four entries on the bar, five links at most in each', () => {
    const { groups } = siteNav('en')
    expect(groups.length + 1).toBeLessThanOrEqual(4)
    for (const g of groups) expect(g.links.length).toBeLessThanOrEqual(5)
  })
  it('marks the page, and the section of a page inside it', () => {
    expect(siteHeaderHtml('en', { path: '/pricing/' })).toContain('href="/pricing/" aria-current="page"')
    expect(siteHeaderHtml('es', { path: '/es/blog/un-articulo/' })).toContain('href="/es/blog/" aria-current="true"')
    expect(siteHeaderHtml('en', { path: '/' })).not.toContain('aria-current')
  })
  it('finger targets of 44 px on phones', () => {
    expect(SITE_HEADER_CSS).toMatch(/\.sn \.sn-sheet li>a\{height:100%;min-height:44px/)
    expect(SITE_HEADER_CSS).toMatch(/\.sn \.sn-m>summary\.sn-icon\{width:44px;height:44px/)
    // 36 px to the eye, 44 to the finger.
    expect(SITE_HEADER_CSS).toMatch(/\.sn a\.sn-acc,\.sn a\.sn-cta\{height:36px\}/)
    expect(SITE_HEADER_CSS).toMatch(/\.sn a\.sn-acc::after,\.sn a\.sn-cta::after\{content:"";position:absolute;inset:-4px 0\}/)
  })
})

describe('site header: behaviour', () => {
  it('opens one menu at a time, and Escape gives the focus back', () => {
    const { drops } = mount()
    open(drops[0]); open(drops[1])
    expect(drops.map((d) => d.open)).toEqual([false, true, false])
    key('Escape')
    expect(drops[1].open).toBe(false)
    expect(document.activeElement).toBe(drops[1].querySelector('summary'))
  })
  it('with a menu open, a mouse resting on another name changes it; a passing one does not', () => {
    vi.useFakeTimers()
    const { root, drops } = mount()
    const over = (i: number, type: string) => { const e = new Event(type); Object.assign(e, { pointerType: 'mouse' }); drops[i].querySelector('summary')!.dispatchEvent(e) }
    over(1, 'pointerenter'); vi.advanceTimersByTime(500)
    expect(drops.some((d) => d.open)).toBe(false)
    drops[0].querySelector('summary')!.click()
    over(1, 'pointerenter'); vi.advanceTimersByTime(60); over(1, 'pointerleave'); vi.advanceTimersByTime(500)
    expect(drops.map((d) => d.open)).toEqual([true, false, false])
    over(2, 'pointerenter'); vi.advanceTimersByTime(200)
    expect(drops.map((d) => d.open)).toEqual([false, false, true])
    expect(root.querySelector<HTMLElement>('.sn-nav')!.dataset.dir).toBe('next')
    vi.useRealTimers()
  })
  it('a press outside closes; the phone menu holds the page still while open', () => {
    const { drops, sheet } = mount()
    open(drops[0])
    document.getElementById('out')!.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    expect(drops[0].open).toBe(false)
    open(sheet)
    expect(document.documentElement.style.overflow).toBe('hidden')
    sheet.open = false; sheet.dispatchEvent(new Event('toggle'))
    expect(document.documentElement.style.overflow).toBe('')
  })
  it('following a link closes the menu; the app may take the click', () => {
    const onLink = vi.fn((_a: HTMLAnchorElement, e: MouseEvent) => e.preventDefault())
    const { root, sheet } = mount({ onLink })
    open(sheet)
    root.querySelector<HTMLElement>('.sn-sheet li a')!.click()
    expect(sheet.open).toBe(false)
    expect(onLink).toHaveBeenCalledOnce()
  })
  it('offers the languages the page has, and none when it has no translation', () => {
    const { root } = mount({ langs: [{ code: 'en', href: '/a/' }, { code: 'es', href: '/es/a/' }] })
    const shown = [...root.querySelector('select')!.options].filter((o) => !o.disabled).map((o) => o.value)
    expect(shown).toEqual(['en', 'es'])
    off?.()
    expect(mount({ langs: [] }).root.querySelector<HTMLElement>('.sn-lang')!.hidden).toBe(true)
  })
})

describe('account hint', () => {
  const shown = () => document.documentElement.dataset.acct
  it('remembers the answer while the account service loads, and forgets on sign-out', () => {
    rememberAccount('signed-in'); expect(shown()).toBe('in')
    expect(localStorage.getItem(ACCOUNT_KEY)).toBe('1') // a flag, nobody's identity
    rememberAccount('loading'); expect(shown()).toBe('in')
    rememberAccount('anonymous'); expect(shown()).toBe('out')
    rememberAccount('loading'); expect(shown()).toBe('out')
    rememberAccount('disabled'); expect(shown()).toBe('off')
  })
  it('only returns to pages of this site', () => {
    const at = (q: string) => afterSignIn(q, 'https://www.example.org')
    expect(at('?redirect_url=%2Fdashboard')).toBe('/dashboard')
    expect(at('?redirect_url=https%3A%2F%2Fwww.example.org%2Fcall%3Fa%3D1')).toBe('/call?a=1')
    for (const bad of ['', '?redirect_url=https%3A%2F%2Fevil.test', '?redirect_url=%2F%2Fevil.test', '?redirect_url=javascript%3Aalert(1)', '?redirect_url=%2Fsign-in']) expect(at(bad)).toBe('/welcome')
  })
})
