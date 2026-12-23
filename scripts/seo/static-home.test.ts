import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { moveNoscriptToRoot, STATIC_HOME_CLASS } from './static-home'
import { HOME_COPY } from '../../src/components/landing/home-copy'
import { renderSignupShell } from './generate-signup-page'

const DOC = `<html><head><title>x</title></head><body>
<noscript><div style="padding:2rem"><h1>Free IFC Viewer</h1><p>Intro.</p><p><strong>JavaScript is required to run IFC Viewer Online.</strong> Please enable it.</p><ul><li><a href="/ifc-validator/">IFC Validator</a></li></ul></div></noscript>
<div id="root"></div>
<script type="module" src="/assets/index.js"></script>
<noscript><section><h2>Features</h2><article><h3>Fast</h3><p>Body.</p></article></section></noscript>
</body></html>`

describe('static home: content visible in #root', () => {
  const out = moveNoscriptToRoot(DOC)
  const root = out.split('<div id="root">')[1]?.split('<script type="module"')[0] ?? ''

  it('puts the h1, links and features inside #root', () => {
    expect(root).toContain(`class="${STATIC_HOME_CLASS}"`)
    expect(root).toContain('<h1>Free IFC Viewer</h1>')
    expect(root).toContain('href="/ifc-validator/"')
    expect(root).toContain('<h2>Features</h2>')
  })
  it('keeps only the JavaScript note in <noscript>', () => {
    const blocks = [...out.matchAll(/<noscript>([\s\S]*?)<\/noscript>/g)].map((m) => m[1])
    expect(blocks).toHaveLength(1)
    expect(blocks[0]).toMatch(/JavaScript is required/)
    expect(root).not.toMatch(/JavaScript is required/)
  })
  it('leaves the app script in place and is idempotent', () => {
    expect(out).toContain('<script type="module" src="/assets/index.js"></script>')
    expect(moveNoscriptToRoot(out)).toBe(out)
  })
  it('leaves a document without an empty #root alone', () => {
    const shell = DOC.replace('<div id="root"></div>', '<div id="root"><main>x</main></div>')
    expect(moveNoscriptToRoot(shell)).toBe(shell)
  })
})

describe('static home: the first screen matches the app', () => {
  it('draws the English home, written by hand in index.html, like the other nine', () => {
    const out = moveNoscriptToRoot(readFileSync('index.html', 'utf8'))
    expect(out).toContain(`<div class="top"><h1>${HOME_COPY.en.kicker}</h1>`)
    expect(out).toContain(`</div><h2>${HOME_COPY.en.promise}</h2>`)
    expect(out).toContain('class="first-picture"')
  })

  it('sets the h1 over the large h2 and shows the still of the film after the opening paragraph', () => {
    const doc = `<html lang="es"><head></head><body><noscript><h1>${HOME_COPY.es.kicker}</h1>\n<h2>${HOME_COPY.es.promise}</h2><p>a</p><p>b</p><p>c</p></noscript><div id="root"></div></body></html>`
    const out = moveNoscriptToRoot(doc)
    expect(out.replace(/\u00a0/g, ' ')).toContain('<div class="top"><h1>Visor IFC gratis online</h1><p>IFC2x3, IFC4 e IFC4.3</p></div><h2>Abre tu IFC y mira qué falla</h2><p>a</p>')
    expect(out).toMatch(/<p>a<\/p><picture><source[^>]*cover-tall\.webp"><img class="first-picture"[^>]*><\/picture><p>b<\/p>/)
  })
})

describe('static home nav', () => {
  it('adds a collapsible nav with per-language links', () => {
    const out = moveNoscriptToRoot(DOC.replace('<html>', '<html lang="de">'))
    expect(out).toContain('class="lc-top sn"')
    expect(out).toContain('aria-label="Hauptmenü"')
    expect(out).toContain('href="/sign-in?redirect_url=%2Fdashboard"')
    expect(out).toContain('href="/de/preise/"')
    expect(out).toContain('href="/de/blog/"')
    expect(out).toMatch(/\.static-home table\{[^}]*overflow-x:auto/)
  })
  it('defaults to English paths', () => {
    expect(moveNoscriptToRoot(DOC)).toContain('href="/pricing/"')
  })
})

describe('sign-up shell', () => {
  const tpl = `<head><title>Home</title><meta name="description" content="d" /><link rel="canonical" href="https://www.ifcvieweronline.eu/" />
<link rel="alternate" hreflang="es" href="https://www.ifcvieweronline.eu/es/" />
<script type="application/ld+json">{}</script></head><body><div id="root"></div></body>`
  const html = renderSignupShell(tpl)
  it('has its own canonical, is noindex, and drops the home hreflang and JSON-LD', () => {
    expect(html).toContain('href="https://www.ifcvieweronline.eu/sign-up/"')
    expect(html).toContain('<meta name="robots" content="noindex,follow" />')
    expect(html).not.toContain('hreflang=')
    expect(html).not.toContain('application/ld+json')
    expect(html).toContain('<div id="root"></div>')
  })
})
