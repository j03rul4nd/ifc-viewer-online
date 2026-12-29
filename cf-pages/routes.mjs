// Which addresses the app draws itself, and the _redirects file that serves
// them on Cloudflare Pages.
//
// dist/404.html makes every address without a file answer 404. That also turns
// off the fallback to index.html, so an address the app draws needs a rule here
// or it stops working. pages-routes.test.ts reads App.tsx and fails when a route
// is missing; prepare.mjs checks the finished upload again before it is sent.

export const MODELS_ORIGIN = 'https://ifc-viewer-models.joelbenitezdonari.workers.dev'
const SITE = 'https://www.ifcvieweronline.eu'
export const LANGS = ['es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th']

/** Routes with nothing below them; answered with and without the last slash. */
export const APP_PAGES = [
  '/unsubscribe', // newsletter, `#t=` token
  '/billing/return', '/billing/buy', // Stripe comes back here
  '/deliver', // supplier upload, `#t=` token
  '/client-page', // the page of a client, `#t=` token
  '/connect', // SDK sign-in
  '/call',
]
/** Routes that own everything below them too. */
export const APP_TREES = [
  '/sign-in', '/sign-up', '/account', '/dashboard', '/admin', '/welcome',
  '/verify', '/workspace', '/plans',
]
/** Invitations: one code after the prefix. */
export const APP_CODES = ['/i', '/invite']

/** One address of each kind that must open the app, with and without the last slash. */
export function appAddresses() {
  const own = ['/sign-up', '/sign-up/'] // a page of its own opens the app there
  return [
    ...APP_PAGES.flatMap((r) => [r, `${r}/`]),
    ...APP_TREES.flatMap((r) => [r, `${r}/`, `${r}/x`, `${r}/x/`, `${r}/x/y`]),
    ...APP_CODES.flatMap((r) => [`${r}/a_B-9`, `${r}/a_B-9/`]),
  ].filter((p) => !own.includes(p))
}

/** Expands `:name(a|b|c)` groups of plain alternatives into every literal path. */
export function expand(source) {
  const m = source.match(/:(\w+)\(([\w.|-]+)\)/)
  if (!m) return [{ path: source, params: {} }]
  const out = []
  for (const alt of m[2].split('|')) {
    for (const rest of expand(source.replace(m[0], alt))) {
      out.push({ path: rest.path, params: { [m[1]]: alt, ...rest.params } })
    }
  }
  return out
}
const fill = (dest, params) => dest.replace(/:(\w+)/g, (all, k) => (k in params ? params[k] : all))

/** The address Pages gives a file: /a/index.html is /a/, /a.html is /a. */
export const addressOf = (file) => file.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '')

/**
 * The rewrites that open the app. The target is `/`, not /index.html: Pages
 * redirects /index.html to `/`, which would lose the address.
 *
 * A rule wins over a file, so `/workspace/*` would also swallow the pictures in
 * /workspace/scenes/ and `/sign-up/*` the page at /sign-up/. Each such file gets
 * a rule to itself, and exact rules are read before the ones with a `*`.
 */
export function appRewrites(files) {
  const fixed = [], open = []
  const has = (route) => files.has(`${route}/index.html`) || files.has(`${route}.html`)
  for (const route of [...APP_PAGES, ...APP_TREES]) {
    if (!has(route)) fixed.push(`${route} / 200`)
  }
  for (const route of APP_PAGES) if (!has(route)) fixed.push(`${route}/ / 200`)
  for (const route of APP_TREES) {
    if (files.has(`${route}.html`)) throw new Error(`${route}.html would be hidden by ${route}/*`)
    for (const file of files) {
      if (!file.startsWith(`${route}/`)) continue
      const at = addressOf(file)
      if (/\s/.test(at)) throw new Error(`${file}: _redirects cannot name a path with spaces`)
      fixed.push(`${at} ${at} 200`)
    }
    open.push(`${route}/* / 200`)
  }
  for (const route of APP_CODES) open.push(`${route}/:code / 200`, `${route}/:code/ / 200`)
  return { fixed, open }
}

/**
 * The lines of _redirects. Pages counts every rule after the first one with a
 * splat or placeholder as dynamic and ignores dynamic rules past the 100th, so
 * the exact ones go first. Before this order only the first 100 lines worked in
 * production. `models` are the entries of public/models with `dir` true or false.
 */
export function buildRedirects({ vercel, files, models }) {
  const fixed = [], open = []
  for (const r of vercel.redirects ?? []) {
    if (r.source.startsWith('/models/')) continue // handled below
    if (/\(\?|\(\.\*\)|\[/.test(r.source)) throw new Error(`Cannot convert redirect ${r.source}`)
    for (const { path, params } of expand(r.source)) {
      fixed.push(`${path} ${fill(r.destination, params)} ${r.permanent ? 301 : 302}`)
      // A retired article had a Markdown copy too; search engines still ask for it.
      if (/^(\/[a-z]{2})?\/blog\/[^/]+\/$/.test(path)) fixed.push(`${path.slice(0, -1)}.md ${fill(r.destination, params)} ${r.permanent ? 301 : 302}`)
    }
  }
  for (const { name, dir } of models) {
    if (name === 'video-demo') continue // ships with the site
    open.push(dir
      ? `/models/${name}/* ${MODELS_ORIGIN}/models/${name}/:splat 302`
      : `/models/${name} ${MODELS_ORIGIN}/models/${name} 302`)
  }
  const app = appRewrites(files)
  fixed.push(...app.fixed)
  open.push(...app.open)
  if (fixed.length > 2000) throw new Error(`${fixed.length} static redirects, Pages allows 2000`)
  if (open.length > 100) throw new Error(`${open.length} dynamic redirects, Pages allows 100`)
  return [...new Set([...fixed, ...open])] // vercel.json names some addresses twice
}

/**
 * What Pages answers for a path, without the network: the rules first, then the
 * file, then the closest 404.html, then index.html. Follows generateHandler in
 * cloudflare/workers-sdk (packages/pages-shared/asset-server/handler.ts).
 * Pages Functions (/r, /badge, /bench, /api/*, /media/*) run before all this.
 */
export function makeResolver(lines, files) {
  const exact = new Map(), patterns = []
  for (const line of lines) {
    const [from, to, status] = line.split(' ')
    if (!patterns.length && !/[*]|:[A-Za-z]/.test(from)) { if (!exact.has(from)) exact.set(from, { to, status: +status }); continue }
    const re = from.split('*').map((s) => s.replace(/[-/\\^$+?.()|[\]{}]/g, '\\$&')).join('(?<splat>.*)').replace(/:([A-Za-z]\w*)/g, '(?<$1>[^/]+)')
    patterns.push({ re: new RegExp(`^${re}$`), to, status: +status })
  }
  return (address) => {
    // Rules and files are matched without the query; a redirect to this site carries it along.
    const [path, query] = address.split(/(?=\?)/)
    const a = answer(path)
    return a.to?.startsWith('/') && query && !a.to.includes('?') ? { ...a, to: a.to + query } : a
  }
  function answer(path) {
    let at = path
    let rule = exact.get(path)
    for (const p of rule ? [] : patterns) {
      const m = p.re.exec(path)
      if (m) { rule = { to: p.to.replace(/:([A-Za-z]\w*)/g, (all, k) => m.groups?.[k] ?? all), status: p.status }; break }
    }
    if (rule && rule.status !== 200) return { status: rule.status, to: rule.to }
    if (rule) at = rule.to
    try { at = decodeURIComponent(at) } catch { /* served as written */ }
    const go = (to) => ({ status: 308, to })
    const page = (file) => ({ status: 200, file })
    if (at.endsWith('/')) {
      if (files.has(`${at}index.html`)) return page(`${at}index.html`)
      if (at.endsWith('/index/')) return go(at.slice(0, -'index/'.length))
      if (files.has(at.replace(/\/$/, '.html'))) return go(at.slice(0, -1))
    } else if (files.has(at)) {
      if (!at.endsWith('.html')) return page(at)
      const bare = at.slice(0, -'.html'.length)
      if (bare.endsWith('/index')) return go(bare.replace(/index$/, ''))
      return files.has(bare) || bare === '/' ? page(at) : go(bare)
    } else if (at.endsWith('/index')) return go(at.slice(0, -'index'.length))
    else if (files.has(`${at}.html`)) return page(`${at}.html`)
    else if (files.has(`${at}/index.html`)) return go(`${at}/`)
    for (let dir = at; dir;) {
      dir = dir.slice(0, dir.lastIndexOf('/'))
      if (files.has(`${dir}/404.html`)) return { status: 404, file: `${dir}/404.html` }
    }
    return page('/index.html')
  }
}

/**
 * The addresses that would stop working: the app's routes and every page of the
 * built sitemap. `pages` is how many pages of the upload search engines may list.
 * The sitemap has to name nearly all of them, so a partial one (without the blog,
 * or the hand-written part alone) is an error instead of a check of a few.
 */
export function lostAddresses({ lines, files, sitemap, pages }) {
  const answer = makeResolver(lines, files)
  const lost = appAddresses().filter((path) => answer(path).file !== '/index.html')
  const all = new Set([...sitemap.matchAll(/<loc>\s*([^<]*?)\s*<\/loc>/g)].map((m) => m[1]))
  if (!all.size || all.size < pages * 0.99) {
    throw new Error(`The sitemap has ${all.size} addresses and the upload ${pages} pages: it is not the complete one`)
  }
  for (const address of all) {
    const path = address.startsWith(SITE) ? address.slice(SITE.length) || '/' : null
    if (!path || answer(path).status !== 200) lost.push(address)
  }
  return { count: all.size, lost }
}
