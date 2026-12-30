// Turns the Vite build in dist/ into a Cloudflare Pages upload: drops the demo
// models (served by the ifc-viewer-models Worker), and writes _headers and
// _redirects from vercel.json so both hosts keep one source of truth.
// Run after `npm run build`: `node cf-pages/prepare.mjs`.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { openingFunctions } from './lib/opening.js'
import { indexEntry, notFoundPage } from './not-found.mjs'
import { LANGS, buildRedirects, expand, lostAddresses } from './routes.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const vercel = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'))
const MAX_FILE = 25 * 1024 * 1024
const MAX_FILES = 20000

/** Every file of the upload, as `/path`. */
const uploadFiles = () => new Set(readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile())
  .map((e) => '/' + relative(dist, join(e.parentPath, e.name)).replaceAll('\\', '/')))

// 0. Analytics guard. A build made without VITE_POSTHOG_KEY (a worktree with
// no .env.production.local) ships an app that silently tracks nothing: on
// 2026-11-13..16 several production deploys did, and PostHog fell from ~460 to
// ~10 users a day while Search Console stayed flat. Refuse to deploy it.
// Set ALLOW_NO_ANALYTICS=1 to deploy such a build on purpose.
// Any chunk counts: the key moved from index-*.js to main-*.js once the bundle
// was split, and an index-only scan refused a correct build.
{
  const assets = join(dist, 'assets')
  const entries = existsSync(assets) ? readdirSync(assets).filter((f) => f.endsWith('.js')) : []
  const hasKey = entries.some((f) => /phc_[A-Za-z0-9]{20,}/.test(readFileSync(join(assets, f), 'utf8')))
  if (!hasKey && process.env.ALLOW_NO_ANALYTICS !== '1') {
    throw new Error('dist/ has no PostHog key: build with VITE_POSTHOG_KEY set (.env.production.local), or set ALLOW_NO_ANALYTICS=1')
  }
}

// What this script writes, by path. Everything is worked out and checked first and
// written at the end; the copies of an earlier run go now. So a run that fails
// leaves none of these files behind.
const out = new Map()
for (const f of ['_redirects', '_headers', 'search-index', '404.html', ...LANGS.map((l) => `${l}/404.html`)]) {
  rmSync(join(dist, f), { recursive: true, force: true })
}

// 1. Models: only video-demo ships with the site.
const models = join(dist, 'models')
const modelDirs = existsSync(models) ? readdirSync(models).filter((d) => d !== 'video-demo') : []
for (const d of modelDirs) rmSync(join(models, d), { recursive: true, force: true })

// 1c. Billing that opens by itself (scripts/seo/sale-pages.ts, stageOpening): one
// function for each address with a page for sale, and one that hides their folder.
// Without a date there are none. The note with the date stays in dist/: this script runs
// again on every publish, and pages for sale without it would be public and never open.
const staged = join(dist, '_open/opens-at.json')
if (existsSync(join(dist, '_open')) && !existsSync(staged)) throw new Error('dist/_open has pages for sale but no opens-at.json: build again')
const opening = existsSync(staged) ? JSON.parse(readFileSync(staged, 'utf8')) : { at: null, pages: [] }
const functions = join(root, 'cf-pages/functions')
for (const f of readdirSync(functions, { recursive: true })) if (f.endsWith('[[opening]].js')) rmSync(join(functions, f))
writeFileSync(join(root, 'cf-pages/lib/opening.json'), JSON.stringify(opening) + '\n')
for (const [dir, code] of openingFunctions(opening)) {
  mkdirSync(join(functions, dir), { recursive: true })
  writeFileSync(join(functions, dir, '[[opening]].js'), code)
}
if (opening.at) console.log(`billing opens by itself at ${opening.at}: ${opening.pages.length} pages change then`)

// 1b. The size of every film, for the function that answers byte ranges (lib/range.js).
const sizes = {}
for (const f of existsSync(join(dist, 'media')) ? readdirSync(join(dist, 'media'), { recursive: true }) : []) {
  if (/\.(mp4|webm|mp3|wav)$/.test(f)) sizes[`/media/${f.replaceAll('\\', '/')}`] = statSync(join(dist, 'media', f)).size
}
writeFileSync(join(root, 'cf-pages/lib/media-sizes.json'), JSON.stringify(sizes) + '\n')

// 2. _headers
const blocks = []
for (const h of vercel.headers ?? []) {
  let sources
  if (h.source === '/(.*)') sources = ['/*']
  else if (h.source.startsWith('/sdk/:version(')) {
    sources = readdirSync(join(dist, 'sdk')).filter((v) => /^\d+\.\d+\.\d+/.test(v)).map((v) => `/sdk/${v}/*`)
  } else if (h.source.startsWith('/models-frag/')) {
    sources = ['/models-frag/*.frag'] // hashed names; the manifest stays revalidated
  } else {
    sources = expand(h.source.replace(/\/\(\.\*\)$/, '/*')).map((e) => e.path)
  }
  for (const s of sources) {
    if (/[()]/.test(s)) throw new Error(`Cannot convert header source ${h.source}`)
    blocks.push([s, ...h.headers.map((x) => `  ${x.key}: ${x.value}`)].join('\n'))
  }
}
// 2b. Articles as Markdown (/blog/<slug>.md): readable text, and search engines
// are told that the article is the page to list.
for (const l of ['', '/es', '/de', '/fr', '/pt', '/it', '/ca', '/zh', '/ja', '/th']) {
  blocks.push([`${l}/blog/*.md`, '  Content-Type: text/markdown; charset=utf-8',
    `  Link: <https://www.ifcvieweronline.eu${l}/blog/:splat/>; rel="canonical"`].join('\n'))
}
if (blocks.length > 100) throw new Error(`${blocks.length} header rules, Pages allows 100`)
out.set('/_headers', blocks.join('\n') + '\n')

// 3. Pages serves dir/index.html at /dir/ and 308s /dir to it. A page whose
// canonical has no trailing slash (privacy, terms) must answer 200 at /dir, or
// its canonical and sitemap entry would point at a redirect: as dir.html, Pages
// serves it at /dir.
for (const e of readdirSync(dist, { recursive: true, withFileTypes: true })) {
  if (!e.isFile() || e.name !== 'index.html' || e.parentPath === dist) continue
  const file = join(e.parentPath, e.name)
  const canonical = readFileSync(file, 'utf8').match(/<link rel="canonical" href="([^"]+)"/)?.[1]
  if (!canonical || canonical.endsWith('/')) continue
  const dir = e.parentPath
  if (readdirSync(dir).length !== 1) throw new Error(`${dir} has a slashless canonical and other files`)
  const html = readFileSync(file)
  rmSync(dir, { recursive: true })
  writeFileSync(`${dir}.html`, html)
  console.log(`served without trailing slash: ${canonical}`)
}

// 4. An address with no page answers 404, with a page in the visitor's language
// and a search over the titles of the site's pages.
const lists = Object.fromEntries(['en', ...LANGS].map((l) => [l, []]))
for (const file of uploadFiles()) {
  if (!file.endsWith('.html') || file.startsWith('/_open/')) continue
  const found = indexEntry(file, readFileSync(join(dist, file), 'utf8'))
  if (found) lists[found.lang].push(found.entry)
}
for (const [lang, list] of Object.entries(lists)) {
  out.set(`/search-index/${lang}.json`, JSON.stringify(list))
  out.set(lang === 'en' ? '/404.html' : `/${lang}/404.html`, notFoundPage(lang))
}

// 5. _redirects: the retired addresses, the demo models and the app's own routes.
const redirects = buildRedirects({
  vercel,
  files: uploadFiles(),
  models: readdirSync(join(root, 'public/models')).map((name) => ({ name, dir: statSync(join(root, 'public/models', name)).isDirectory() })),
})
out.set('/_redirects', redirects.join('\n') + '\n')

// 6. Now that nothing falls back to index.html, an address without a file or a
// rule is a dead link. Refuse an upload that loses a route or a sitemap page.
// The sitemap is the built one: public/sitemap.xml only holds the pages that are
// not generated (438 of some 2,100).
const upload = new Set([...uploadFiles(), ...out.keys()])
const checked = lostAddresses({
  lines: redirects,
  files: upload,
  sitemap: readFileSync(join(dist, 'sitemap.xml'), 'utf8'),
  pages: Object.values(lists).flat().length,
})
if (checked.lost.length) throw new Error(`${checked.lost.length} addresses would stop working: ${checked.lost.slice(0, 20).join(' ')}`)

// 7. Pages limits
for (const file of uploadFiles()) {
  if (statSync(join(dist, file)).size > MAX_FILE) throw new Error(`${file} is above 25 MiB, Pages will refuse it`)
}
if (upload.size > MAX_FILES) throw new Error(`${upload.size} files, Pages allows ${MAX_FILES}`)

for (const [path, text] of out) {
  mkdirSync(dirname(join(dist, path)), { recursive: true })
  writeFileSync(join(dist, path), text)
}
console.log(`Pages upload ready: ${upload.size} files, ${redirects.length} redirects, ${blocks.length} header rules, ${checked.count} sitemap addresses checked`)
