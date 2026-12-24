// An unknown address answers 404 in production, so an address the app draws only
// works if cf-pages/routes.mjs names it. This reads the routes out of App.tsx and
// asks the same resolver the deploy uses (it follows Cloudflare's own code) for
// each kind of address: the app's, the pages with a file, and the unknown ones.
//
// Adding an address:
//   - a page with a file (public/…/index.html, or written by the build): nothing to do.
//   - a route App.tsx draws without a file: add it to APP_PAGES (or APP_TREES when
//     it has addresses below it) in cf-pages/routes.mjs.
//   - a route App.tsx draws that also has a file: add it to PRERENDERED below.
//
// @vitest-environment node

import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { SUPPORTED_LOCALES } from '../../src/i18n/registry'
// @ts-expect-error plain JS module
import { LANGS, addressOf, appAddresses, buildRedirects, makeResolver } from '../../cf-pages/routes.mjs'
// @ts-expect-error plain JS module
import { COPY, forwardTo, indexEntry, notFoundPage, rank } from '../../cf-pages/not-found.mjs'

const root = resolve(__dirname, '../..')
const read = (p: string) => readFileSync(resolve(root, p), 'utf8')
const vercel = JSON.parse(read('vercel.json'))
const constant = (file: string, name: string) => new RegExp(`${name} = '([^']+)'`).exec(read(file))![1]
const CALLBACK_PATH = constant('src/lib/opencde/status.ts', 'CALLBACK_PATH')
// By text: importing the articles loads all of them.
const SLUGS = [...read('src/lib/blog-posts.ts').matchAll(/^\s{4}slug: '([a-z0-9-]+)'/gm)].map((m) => m[1])
const publicDir = resolve(root, 'public')
const ALL: string[] = ['en', ...LANGS]
const at = (l: string, p: string) => `${l === 'en' ? '' : `/${l}`}${p}`

// What the upload holds: public/, plus the pages the build writes (vite.config.ts).
const files = new Set<string>(readdirSync(publicDir, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile())
  .map((e) => '/' + relative(publicDir, join(e.parentPath, e.name)).replace(/\\/g, '/'))
  .filter((f) => !f.startsWith('/models/') || f.startsWith('/models/video-demo/')))
for (const p of ['/', '/privacy/', '/terms/', '/delivery/', '/sign-up/', '/sketch/', '/twin-builder/', '/msp-global/', '/ebook/', '/ebook/ifc-export-fixes/', '/ebook/bim-information-management/']) files.add(`${p}index.html`)
for (const l of ALL) {
  for (const p of ['/', '/blog/', '/embed/', '/fix/', '/fix/duplicate-guid/', ...SLUGS.map((b) => `/blog/${b}/`)]) files.add(`${at(l, p)}index.html`)
  files.add(at(l, '/404.html'))
}
const models = readdirSync(join(publicDir, 'models')).map((name) => ({ name, dir: statSync(join(publicDir, 'models', name)).isDirectory() }))
const lines: string[] = buildRedirects({ vercel, files, models })
const answer = makeResolver(lines, files) as (path: string) => { status: number; to?: string; file?: string }

const APP = { status: 200, file: '/index.html' }

describe('addresses the app draws', () => {
  const app = read('src/App.tsx')
  const PRERENDERED = ['/delivery', '/sign-up', '/sketch', '/twin-builder', '/msp-global', '/ebook', '/privacy', '/terms']
  const exact = [...app.matchAll(/rel === '(\/[a-z/-]+?)\/?'/g)].map((m) => m[1])
  const below = [...app.matchAll(/rel\.startsWith\('(\/[a-z/-]+)\/'\)/g)].map((m) => m[1])

  // Routes App.tsx tests through a function: the path each one accepts.
  const HELPERS: Record<string, string[]> = {
    isBillingBuyPath: [constant('src/lib/billing/billing-paths.ts', 'BILLING_BUY_PATH')],
    isBillingReturnPath: [constant('src/lib/billing/billing-return.ts', 'BILLING_RETURN_PATH')],
    isBlogPath: [], // files, checked below
  }
  const WHERE = 'add it to cf-pages/routes.mjs (APP_PAGES or APP_TREES), or to PRERENDERED here if it has a file'

  it('knows every function App.tsx recognises a route with', () => {
    const used = new Set([...app.matchAll(/\b(\w+)\(rel\)/g)].map((m) => m[1]).filter((f) => f !== 'routeOfBlogPath' && f !== 'exec'))
    expect([...used].filter((f) => !(f in HELPERS)), 'new route function: list its paths in HELPERS').toEqual([])
  })

  it('finds the routes in App.tsx', () => {
    expect(new Set(exact).size).toBeGreaterThan(18)
    expect(below).toContain('/verify')
  })

  it.each([...new Set([...exact, ...Object.values(HELPERS).flat()])])('%s opens, with and without the last slash', (route) => {
    for (const path of [route, `${route}/`]) {
      let a = answer(path)
      if (PRERENDERED.includes(route)) {
        if (a.status === 308) a = answer(a.to!)
        expect(a.status, path).toBe(200)
        expect([`${route}/index.html`, `${route}.html`], path).toContain(a.file)
      } else expect(a, `${path}: ${WHERE}`).toEqual(APP)
    }
  })

  // Nothing links below these: a page that does not exist there is a 404.
  it.each([...new Set(below)].filter((r) => !['/ebook', '/privacy', '/terms'].includes(r)))('%s/… opens', (route) => {
    for (const path of [`${route}/x`, `${route}/x/`, `${route}/x/y`]) expect(answer(path), `${path}: ${WHERE}`).toEqual(APP)
  })

  it('opens every address the deploy checks', () => {
    for (const path of appAddresses()) expect(answer(path), path).toEqual(APP)
  })

  it('keeps the query string of the payment and call pages', () => {
    for (const path of ['/billing/buy?plan=pro', '/billing/return?status=success&session_id=cs_1', '/billing/return/?status=canceled', '/call?x=1', '/call/?x=1', '/sign-in?redirect_url=%2Fbilling%2Fbuy']) {
      expect(answer(path), path).toEqual(APP) // a rewrite, so the address and its query stay as they are
    }
    expect(answer('/sign-up?redirect_url=%2Fcall')).toEqual({ status: 308, to: '/sign-up/?redirect_url=%2Fcall' })
  })

  it('opens the addresses that arrive from outside', () => {
    for (const path of [
      '/sign-in/sso-callback', '/sign-in/factor-one', '/sign-up/sso-callback', '/sign-up/verify-email-address', // sign-in
      '/billing/return', '/billing/buy', // Stripe
      '/i/li_ignacy', '/invite/abc-123/', // invitations
      '/verify/3c9a', '/verify/3c9a/', '/unsubscribe', '/deliver', '/connect', // mails, certificates, SDK
      '/workspace/mail', '/workspace/pages/view/acme', '/workspace/work/12', '/workspace/scenes/new', '/plans/pro', '/admin/feedback',
    ]) expect(answer(path), path).toEqual(APP)
    expect(answer(CALLBACK_PATH)).toEqual({ status: 308, to: CALLBACK_PATH.replace('.html', '') })
    expect(answer(CALLBACK_PATH.replace('.html', '')).status).toBe(200)
  })
})

describe('addresses with a file of their own', () => {
  it('no rule hides a file', () => {
    // A rule wins over a file: /workspace/* would swallow /workspace/scenes/*.webp.
    for (const f of files) {
      const a = answer(addressOf(f))
      if (a.status === 301) continue // a retired page
      expect(a, f).toEqual({ status: 200, file: f })
    }
  })

  it('homes, blog and embeds answer in every language, and add the missing slash', () => {
    for (const l of ALL) {
      for (const p of ['/', '/blog/', '/embed/', `/blog/${SLUGS[0]}/`]) {
        expect(answer(at(l, p)), at(l, p)).toEqual({ status: 200, file: `${at(l, p)}index.html` })
        if (at(l, p) !== '/') expect(answer(at(l, p).slice(0, -1))).toEqual({ status: 308, to: at(l, p) })
      }
    }
  })

  it('sends the handbook links of the translated articles to the handbooks, which are in English only', () => {
    for (const l of ALL) for (const slash of ['', '/']) {
      if (l !== 'en') expect(answer(at(l, `/ebook${slash}`))).toEqual({ status: 301, to: '/ebook/' })
      expect(answer(at(l, `/ebook/bim-information${slash}`))).toEqual({ status: 301, to: '/ebook/bim-information-management/' })
    }
    expect(answer('/en/')).toEqual({ status: 301, to: '/' })
  })

  it('keeps the redirects and the demo models', () => {
    expect(answer('/control-entregas-ifc')).toEqual({ status: 301, to: '/es/control-entregas-ifc/' })
    expect(answer('/es/blog/solibri-alternative/')).toEqual({ status: 301, to: '/es/alternativa-a-solibri/' })
    const dir = models.find((m) => m.dir && m.name !== 'video-demo')!.name
    expect(answer(`/models/${dir}/a/b.ifc`)).toMatchObject({ status: 302, to: expect.stringMatching(new RegExp(`workers\\.dev/models/${dir}/a/b\\.ifc$`)) })
  })
})

describe('a page added later', () => {
  it('needs no rule when it has a file, in any language', () => {
    const added = new Set(files)
    for (const l of ALL) added.add(at(l, '/withdrawal/index.html'))
    const later = makeResolver(buildRedirects({ vercel, files: added, models }), added)
    for (const l of ALL) {
      expect(later(at(l, '/withdrawal/'))).toEqual({ status: 200, file: at(l, '/withdrawal/index.html') })
      expect(later(at(l, '/withdrawal'))).toEqual({ status: 308, to: at(l, '/withdrawal/') })
    }
  })
})

describe('unknown addresses', () => {
  it('answer 404 with the page of their language', () => {
    for (const p of ['/nope', '/nope/', '/ebook/nope', '/blog/nope/', '/embed/nope', '/assets/gone.js', '/sdk/9.9.9/ifc-viewer.es.js', '/i/', '/billing', '/dashboards', '/workspaces/x']) {
      expect(answer(p), p).toEqual({ status: 404, file: '/404.html' })
    }
    for (const l of LANGS) for (const p of ['/nope', '/blog/nope/', '/fix/nope']) {
      expect(answer(`/${l}${p}`)).toEqual({ status: 404, file: `/${l}/404.html` })
    }
  })

  it('stays inside the limits, exact rules first', () => {
    const open = lines.findIndex((l) => /[*]|\/:[a-z]/i.test(l))
    expect(lines.slice(open).every((l) => /[*]|\/:[a-z]|^\/models\//i.test(l))).toBe(true)
    expect(open).toBeLessThanOrEqual(2000)
    expect(lines.length - open).toBeLessThanOrEqual(100)
    for (const l of lines) {
      expect(l.length, l).toBeLessThanOrEqual(1000)
      expect(l.split(' '), l).toHaveLength(3)
      // Pages turns /index.html into a redirect to "/": the address would be lost.
      expect(l).not.toMatch(/index(\.html)? 200$/)
    }
  })
})

describe('the 404 page', () => {
  it('speaks the ten languages, with nothing left out', () => {
    expect([...ALL].sort()).toEqual([...SUPPORTED_LOCALES].sort())
    for (const l of ALL) {
      expect(Object.keys(COPY[l])).toEqual(Object.keys(COPY.en))
      const html: string = notFoundPage(l)
      expect(html).toContain(`<html lang="${l}">`)
      expect(html).toContain('content="noindex, follow"')
      expect(html).toContain(COPY[l].open)
      for (const p of ['/', '/blog/', '/fix/']) expect(html).toContain(`href="${at(l, p)}"`)
      for (const [, src] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) expect(() => new Function(src)).not.toThrow()
    }
  })

  it('still forwards a report, a requirements link or a model on an old path', () => {
    const go = (path: string) => { const u = new URL(path, 'https://x.eu'); return forwardTo(u) }
    expect(go('/old-page#report=abc')).toBe('/#report=abc')
    expect(go('/es/vieja/#r=abc')).toBe('/es/#r=abc')
    expect(go('/viewer?model=/a.ifc&embed=1')).toBe('/?model=/a.ifc&embed=1')
    expect(go('/x#scene=abc')).toBe('/#scene=abc')
    expect(go('//evil.com/x?model=/a.ifc')).toMatch(/^\/\?/)
    expect(go('/nope?utm_source=x#top')).toBeNull()
  })

  it('finds pages by word, without accents, and by the words of the address', () => {
    const list = [['Comprobar clasificación IFC', '/es/a/'], ['Blog', '/es/blog/']]
    expect(rank(list, 'clasificacion', true).map((p: { path: string }) => p.path)).toEqual(['/es/a/'])
    expect(rank(list, '/es/comprobar-clasificacion-old', false)[0].path).toBe('/es/a/')
    expect(rank([['IFCファイルを開く', '/ja/a/']], 'ファイル', true)).toHaveLength(1)
    expect(rank(list, 'zzz', true)).toEqual([])
  })

  it('lists only pages a search engine may list', () => {
    expect(indexEntry('/es/a/index.html', '<title>A &amp; B — IFC Viewer Online</title>')).toEqual({ lang: 'es', entry: ['A & B', '/es/a/'] })
    expect(indexEntry('/a/index.html', '<title>A</title><meta name="robots" content="noindex, follow" />')).toBeNull()
  })
})
