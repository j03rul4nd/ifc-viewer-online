// An unknown address answers 404 in production, so an address the app draws only
// works if cf-pages/routes.mjs names it. This reads the routes out of App.tsx and
// asks the same resolver the deploy uses (it follows Cloudflare's own code) for
// each kind of address: the app's, the pages with a file, and the unknown ones.
//
// Adding an address:
//   - a page with a file (public/…/index.html, or written by scripts/seo/generate-*.ts):
//     nothing to do.
//   - a route App.tsx draws without a file: add it to APP_PAGES (or APP_TREES when
//     it has addresses below it) in cf-pages/routes.mjs.
//
// @vitest-environment node

import { describe, it, expect } from 'vitest'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { SUPPORTED_LOCALES } from '../../src/i18n/registry'
// @ts-expect-error plain JS module
import { LANGS, addressOf, appAddresses, buildRedirects, lostAddresses, makeResolver } from '../../cf-pages/routes.mjs'
// @ts-expect-error plain JS module
import { APP_PARAMS, COPY, forwardTo, indexEntry, notFoundPage, rank } from '../../cf-pages/not-found.mjs'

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

// What the upload holds: public/, plus the pages the build writes, each read from
// the script that writes it. The folders of pictures and models no rule touches
// are left out: listing their 11,000 files took most of the time of this test.
const files = new Set<string>()
const walk = (dir: string) => {
  for (const e of readdirSync(join(publicDir, dir), { withFileTypes: true })) {
    if (!e.isDirectory()) files.add(`${dir}/${e.name}`)
    else if (!/^\/(blog|images|media|models|models-frag|screens|decoders)$|\/covers$/.test(`${dir}/${e.name}`)) walk(`${dir}/${e.name}`)
  }
}
walk('')
const script = (name: string) => read(`scripts/seo/${name}`)
const found = (text: string, re: RegExp) => [...text.matchAll(re)].map((m) => m[1])
const DRAWN = [ // pages of the app with a file of their own
  ...readdirSync(resolve(root, 'scripts/seo')).filter((f) => /^generate-.*(?<!\.test)\.ts$/.test(f))
    .flatMap((f) => found(script(f), /const out = path\.join\(distDir, '([a-z-]+)'\)/g)),
  ...found(script('generate-legal-pages.ts'), /^\s+slug: '([a-z-]+)'/gm),
  ...found(read('src/lib/ebook.ts'), /^\s+route:\s+'([a-z-]*)'/gm).map((r) => (r ? `ebook/${r}` : 'ebook')),
].map((p) => `/${p}/`)
// The rule guides are the list vercel.json sends the old addresses to.
const RULES: string[] = /:rule\(([^)]+)\)/.exec(read('vercel.json'))![1].split('|')
for (const p of ['/', ...DRAWN]) files.add(`${p}index.html`)
for (const l of ALL) {
  for (const p of ['/', '/blog/', '/fix/', ...RULES.map((r) => `/fix/${r}/`), ...SLUGS.map((b) => `/blog/${b}/`)]) files.add(`${at(l, p)}index.html`)
  files.add(at(l, '/404.html'))
}
const models = readdirSync(join(publicDir, 'models')).map((name) => ({ name, dir: statSync(join(publicDir, 'models', name)).isDirectory() }))
const lines: string[] = buildRedirects({ vercel, files, models })
const answer = makeResolver(lines, files) as (path: string) => { status: number; to?: string; file?: string }

const APP = { status: 200, file: '/index.html' }

describe('addresses the app draws', () => {
  const app = read('src/App.tsx')
  const exact = [...app.matchAll(/rel === '(\/[a-z/-]+?)\/?'/g)].map((m) => m[1])
  const below = [...app.matchAll(/rel\.startsWith\('(\/[a-z/-]+)\/'\)/g)].map((m) => m[1])

  // Routes App.tsx tests through a function: the path each one accepts.
  const HELPERS: Record<string, string[]> = {
    isBillingBuyPath: [constant('src/lib/billing/billing-paths.ts', 'BILLING_BUY_PATH')],
    isBillingReturnPath: [constant('src/lib/billing/billing-return.ts', 'BILLING_RETURN_PATH')],
    isBlogPath: [], // files, checked below
  }
  const WHERE = 'add it to cf-pages/routes.mjs (APP_PAGES or APP_TREES), or give it a page'

  it('knows every function App.tsx recognises a route with', () => {
    const used = new Set([...app.matchAll(/\b(\w+)\(rel\)/g)].map((m) => m[1]).filter((f) => f !== 'routeOfBlogPath' && f !== 'exec'))
    expect([...used].filter((f) => !(f in HELPERS)), 'new route function: list its paths in HELPERS').toEqual([])
  })

  it('finds the routes in App.tsx and the pages the build writes', () => {
    expect([...DRAWN].sort()).toEqual(expect.arrayContaining(['/delivery/', '/ebook/', '/msp-global/', '/privacy/', '/sign-up/', '/sketch/', '/terms/', '/twin-builder/']))
    expect(SLUGS.length).toBeGreaterThan(50)
    expect(RULES.length).toBeGreaterThan(30)
    expect(new Set(exact).size).toBeGreaterThan(18)
    expect(below).toContain('/verify')
  })

  it.each([...new Set([...exact, ...Object.values(HELPERS).flat()])])('%s opens, with and without the last slash', (route) => {
    for (const path of [route, `${route}/`]) {
      let a = answer(path)
      if (files.has(`${route}/index.html`)) {
        if (a.status === 308) a = answer(a.to!)
        expect(a, path).toEqual({ status: 200, file: `${route}/index.html` })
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

  it('sends /es/embed/ to /embed/es/, where the embed builder is', () => {
    for (const l of LANGS) {
      expect(answer(`/embed/${l}/`)).toEqual({ status: 200, file: `/embed/${l}/index.html` })
      for (const slash of ['', '/']) expect(answer(`/${l}/embed${slash}`)).toEqual({ status: 301, to: `/embed/${l}/` })
    }
    expect(answer('/embed/')).toEqual({ status: 200, file: '/embed/index.html' })
  })

  it('homes and blog answer in every language, and add the missing slash', () => {
    for (const l of ALL) {
      for (const p of ['/', '/blog/', `/blog/${SLUGS[0]}/`]) {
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

  it('sends the Markdown copy of a retired article where the article went', () => {
    expect(answer('/pt/blog/solibri-alternative.md')).toEqual({ status: 301, to: '/pt/alternativa-ao-solibri/' })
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

describe('the check before the upload', () => {
  const xml = (paths: string[]) => paths.map((p) => `<url><loc>https://www.ifcvieweronline.eu${p}</loc></url>`).join('\n')
  const good = SLUGS.flatMap((s) => ALL.map((l) => at(l, `/blog/${s}/`))).filter((p) => answer(p).status !== 301) // retired

  it('reads every address of the sitemap', () => {
    expect(lostAddresses({ lines, files, sitemap: xml(good), pages: good.length })).toEqual({ count: good.length, lost: [] })
    expect(lostAddresses({ lines, files, sitemap: xml([...good, '/gone/']), pages: good.length }).lost).toEqual(['https://www.ifcvieweronline.eu/gone/'])
    expect(lostAddresses({ lines, files, sitemap: xml(good) + '<loc>https://other.eu/</loc>', pages: good.length }).lost).toEqual(['https://other.eu/'])
  })

  it('refuses a sitemap that leaves pages out', () => {
    expect(() => lostAddresses({ lines, files, sitemap: xml(good.slice(0, 100)), pages: good.length })).toThrow(/not the complete one/)
    expect(() => lostAddresses({ lines, files, sitemap: '', pages: 0 })).toThrow(/not the complete one/)
  })

  it('writes nothing until it has passed', () => {
    const src = read('cf-pages/prepare.mjs')
    const check = src.indexOf('lostAddresses({')
    expect(check).toBeGreaterThan(0)
    for (const f of ['_redirects', '_headers', '404.html', 'search-index']) expect(src).not.toMatch(new RegExp(`writeFileSync\\([^\\n]*${f}`))
    expect(src.indexOf('of out)')).toBeGreaterThan(check)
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
      // The seal has its own colours on a transparent background, so one file serves light and dark.
      expect(html).toMatch(/<header><a [^>]*><img src="\/brand\/mark-72\.webp" width="24" height="24" alt="">/)
      for (const p of ['/', '/blog/', '/fix/']) expect(html).toContain(`href="${at(l, p)}"`)
      for (const [, src] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) expect(() => new Function(src)).not.toThrow()
    }
  })

  it('still forwards a report, a requirements link or a model on an old path', () => {
    const go = (path: string) => { const u = new URL(path, 'https://x.eu'); return forwardTo(u, APP_PARAMS) }
    expect(go('/old-page#report=abc')).toBe('/#report=abc')
    expect(go('/es/vieja/#r=abc')).toBe('/es/#r=abc')
    expect(go('/viewer?model=/a.ifc&embed=1')).toBe('/?model=/a.ifc&embed=1')
    expect(go('/x#scene=abc')).toBe('/#scene=abc')
    expect(go('//evil.com/x?model=/a.ifc')).toMatch(/^\/\?/)
    expect(go('/nope?utm_source=x#top')).toBeNull()
    for (const p of ['ref=li_a', 'invite=abc', 'compare=demo', 'map=1']) expect(go(`/old?${p}&utm_source=x`)).toBe(`/?${p}&utm_source=x`)
  })

  it('forwards every parameter the app reads', () => {
    // Read by one page only, which has an address of its own, or not from the address at all.
    const ELSEWHERE = [
      'access_token', 'error', 'error_description', 'expires_in', 'selected_documents_url', 'upload_documents_url', 'user_cancelled_selection', 'user_cancelled_upload', // OpenCDE callback
      'client_id', 'code_challenge', 'code_challenge_method', 'redirect_uri', 'scope', 'state', // /connect
      'code', // /ebook, OpenCDE callback
      'from', 'interval', 'org', 'pack', 'plan', 'session_id', 'status', // /billing
      'from-viewer', 'pane', 'ready', // /sketch
      'kind', // /twin-builder, /billing
      'open', 'utm_source', // /msp-global
      'prefill', 'score', // /delivery
      'present', 'project', 'q', 'share', 'step', 'tab', // /workspace, /dashboard
      'r', // /call
      'redirect_url', // /sign-in, /sign-up
      'service', // a word of the command search
      'door', // /workspace: what is behind its switch
      'make', // /workspace/settings: how the company works, from its first question
      'as', 'ask', 'line', // /workspace/figures: what is asked, and how graphs side by side are laid
      'join', 'report', 'stack', 'walk', 'with', // /workspace: the site, floor by floor
      'several', // /workspace: several versions or models compared
      'at', 'fits', 'floor', 'photo', 'room', 'spot', 'wall', // /workspace: the site
      'round', 'these', 'to', // /workspace: a round, and what a message or a comparison points to
      'about', 'backup', 'came', 'd', 'day', 'doc', 'mine', 'on', 'paper', 'see', 'sheets', 'span', 'steps', 'thing', 'who', 'write', // /workspace: work, hours, days, documents and helps
      'country', 'source', // /workspace: the published rules
      'list', 'of', 'in', // /workspace: the list of the options, and where one was in it
      'made', // /workspace: the made-up job of the timeline, only while developing
      'c', // /workspace/go: whose company a link is of
      't', 'joined', // /workspace: an invitation
    ]
    const names = new Set<string>()
    // git finds the files: reading all of src/ took half a minute on a cold disk.
    // Left out: the articles, the SDK and tracker (other sites' pages) and the map services' addresses.
    const readers = execFileSync('git', ['grep', '-lE', '--untracked', 'URLSearchParams|searchParams|location\\.search|\\[\\?&\\]', '--', 'src/*.ts', 'src/*.tsx', ':!*.test.*', ':!src/lib/blog-*', ':!src/sdk', ':!src/tracker', ':!src/lib/layers'], { cwd: root, encoding: 'utf8' }).trim().split('\n')
    expect(readers).toContain('src/lib/url-params.ts')
    for (const f of readers) {
      const text = read(f)
      if (!/\blocation\b|\bsearch\b/.test(text)) continue
      for (const m of text.matchAll(/(?<!headers)\.(?:get|has|getAll)\(\s*['"]([a-zA-Z][\w-]*)['"]\s*\)|\[\?&\]([a-zA-Z]\w*)=/g)) names.add(m[1] ?? m[2])
    }
    const unknown = [...names].filter((n) => !APP_PARAMS.includes(n) && !ELSEWHERE.includes(n))
    expect(unknown, 'new parameter: add it to APP_PARAMS in cf-pages/not-found.mjs, or to ELSEWHERE here').toEqual([])
    expect(APP_PARAMS.filter((n: string) => !names.has(n)), 'no longer read by the app').toEqual([])
  }, 60_000)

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
