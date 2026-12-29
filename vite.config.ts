import { opensWithoutViewer, opensWorkspace } from './src/lib/plain-home'
import { VIEWER_ENGINE_TAG } from './scripts/seo/reader-assets'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'
import { copyFileSync, mkdirSync, existsSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { generateFixPages } from './scripts/seo/generate-fix-pages'
import { generateBlogPages } from './scripts/seo/generate-blog-pages'
import { READER_LOCALES, READER_VENDOR, workspaceIcons } from './scripts/seo/reader-vendor'
import { generateLegalPages } from './scripts/seo/generate-legal-pages'
import { requireWithdrawalApi, stampWithdrawalApi } from './scripts/seo/generate-withdrawal-pages'
import { requireSalePages, stageOpening } from './scripts/seo/sale-pages'
import { generateEbookPage } from './scripts/seo/generate-ebook-page'
import { generateMspPage } from './scripts/seo/generate-msp-page'
import { generateTwinBuilderPage } from './scripts/seo/generate-twin-builder-page'
import { generateSketchPage } from './scripts/seo/generate-sketch-page'
import { generateDeliveryPage } from './scripts/seo/generate-delivery-page'
import { generateSignupPage } from './scripts/seo/generate-signup-page'
import { moveNoscriptToRoot } from './scripts/seo/static-home'
import { generateLangShells } from './scripts/seo/generate-lang-shells'
import { addHomeImagesToSitemap, injectHomeImages } from './scripts/seo/home-images'
import { storyFinalHtml, storySectionsHtml } from './scripts/seo/home-story-html'

/** English texts config.ts does not bundle: each loads with its own screen. */
const LAZY_EN = ['workspace', 'search', 'sketch', 'delivery', 'ski', 'reality', 'lidar', 'addmedia', 'context-why', 'project']

// In development too, a blog page runs the blog's entry (the build does it in
// scripts/seo/generate-blog-pages.ts).
function readerInDev(): import('vite').Plugin {
  return {
    name: 'reader-in-dev',
    apply: 'serve',
    transformIndexHtml: {
      order: 'pre',
      handler: (html, ctx) => /^\/(?:[a-z]{2}\/)?blog(?:\/|\?|$)/.test(ctx.originalUrl ?? '') ? html.replace('/src/main.tsx', '/src/reader-main.tsx') : html,
    },
  }
}

// ── The 3D engine, asked for by name ─────────────────────────────────────────
// src/lib/viewer-engine.ts loads the viewer with import(), which the browser would only
// find after running the app's main file. This writes its files into the page: fetched
// at once on an address that needs the viewer, and when the home page is quiet otherwise.
// Not in the blog's pages (reader-assets.ts takes the script out).
function announceViewerEngine(): import('vite').Plugin {
  return {
    name: 'announce-viewer-engine',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (html, ctx) => {
        // Vite hands over forward slashes on Windows too: path.sep never matched there.
        if (!ctx.bundle || !/[\\/]index\.html$/.test(ctx.filename) || /[\\/]round[\\/]index\.html$/.test(ctx.filename)) return html
        const chunks = Object.values(ctx.bundle).filter((c) => c.type === 'chunk')
        const find = (test: (id: string) => boolean) => chunks.find((c) => c.moduleIds.some(test))
        const engine = find((id) => id.endsWith('/src/lib/viewer.ts'))
        if (!engine) throw new Error('[viewer-engine] the build has no chunk with src/lib/viewer.ts')
        const at = new Map(chunks.map((c) => [c.fileName, c]))
        const base = process.env.BASE_PATH || '/'
        const listOf = (ids: string[], from = 0): string => {
          const files = new Set<string>()
          const add = (name: string): void => {
            if (files.has(name) || html.includes(name) || !at.has(name)) return
            files.add(name)
            at.get(name)!.imports.forEach(add)
          }
          for (const id of ids) { const c = find((m) => m.endsWith(id)); if (c) add(c.fileName) }
          return JSON.stringify([...files].filter((f) => at.get(f)!.code.length >= from).map((f) => base + f))
        }
        const list = listOf(['/src/lib/viewer.ts'])
        // The workspace comes in three steps, each asking for the next: the big ones named
        // here come at once. Only the big ones: this list travels in every page.
        const work = listOf(['/src/components/workspace/Door.tsx', '/src/components/workspace/WorkspacePreview.tsx'], 60_000)
        return html.replace('</head>', () => `${VIEWER_ENGINE_TAG}(function(){var work=(${opensWorkspace.toString()})(location),plain=work||(${opensWithoutViewer.toString()})(location),files=${list};
function link(rel){files.forEach(function(f){var l=document.createElement('link');l.rel=rel;l.crossOrigin='';if(rel==='prefetch')l.as='script';l.href=f;document.head.appendChild(l)})}
if(work||/[?&]together=/.test(location.search)){var hide=document.createElement('style');hide.textContent=${JSON.stringify(HIDE_HOME)};document.head.appendChild(hide)}
if(work){var engine=files;files=${work};link('modulepreload');files=engine}
if(!plain){link('modulepreload');return}
var c=navigator.connection;if(c&&(c.saveData||/2g/.test(c.effectiveType||'')))return;
addEventListener('load',function(){setTimeout(function(){link(document.createElement('link').relList.supports('prefetch')?'prefetch':'modulepreload')},2500)})})()</script>
  </head>`)
      },
    },
  }
}

// The home is written in the page for who comes to it: who opens the workspace, or the
// models of a project, would see it first, and in English. React draws neither of these.
// Until it draws, a thin bar and no words: an empty page looks broken. Only after half a
// second, and it goes away with the home itself.
const HIDE_HOME = '#root>.static-home,#root>header[data-landing-chrome]{display:none}'
  + '#root:has(>.static-home)::before{content:"";position:fixed;top:0;left:0;height:3px;width:30%;background:var(--accent,#0a8583);opacity:0;animation:opening 1.4s .5s ease-in-out infinite}'
  + '@keyframes opening{0%{opacity:1;transform:translateX(-100%)}100%{opacity:1;transform:translateX(340%)}}'
  + '@media (prefers-reduced-motion:reduce){#root:has(>.static-home)::before{width:100%;opacity:.6;animation:none}}'

// ── Static landing content injection ─────────────────────────────────────────
// Reads src/locales/en/landing.json after the build and injects the FAQ and
// feature descriptions as a <noscript> block in dist/index.html.
// Purpose: makes the landing page content (FAQ, features, steps) indexable by
// web crawlers that do not execute JavaScript.
// The block is inside <noscript>, so it is invisible to real users — it only
// surfaces for bots running in no-JS mode (Bing, various SEO tools, etc.).
// Google's crawler executes JS and will see the React-rendered content.
interface LandingLocale {
  hero:              { h1: string; h1Accent: string; subtitleFull: string }
  featuresSection:   { title: string; subtitle: string }
  howItWorksSection: { title: string }
  faqSection:        { title: string }
  features:          Array<{ title: string; body: string }>
  steps:             Array<{ n: string; title: string; body: string }>
  faq:               Array<{ q: string; a: string }>
}
function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}
function injectLandingContent(): import('vite').Plugin {
  return {
    name: 'inject-landing-content',
    apply: 'build',
    closeBundle() {
      const distIndex = path.resolve(__dirname, 'dist', 'index.html')
      const localeFile = path.resolve(__dirname, 'src', 'locales', 'en', 'landing.json')
      if (!existsSync(distIndex) || !existsSync(localeFile)) return

      const t: LandingLocale = JSON.parse(readFileSync(localeFile, 'utf-8'))

      const featuresHtml = t.features.map(f =>
        `<article><h3>${esc(f.title)}</h3><p>${esc(f.body)}</p></article>`
      ).join('\n')

      const faqHtml = t.faq.map(item =>
        `<div><h3>${esc(item.q)}</h3><p>${esc(item.a)}</p></div>`
      ).join('\n')

      const block = [
        '<noscript>',
        // index.html's own <noscript> already carries the page <h1>; a second
        // one here gave the home two competing headings.
        // The same story, in the same order, as the page (home-story.ts).
        storySectionsHtml('en'),
        `<section><h2>${esc(t.featuresSection.title)}</h2><p>${esc(t.featuresSection.subtitle)}</p>${featuresHtml}</section>`,
        `<section><h2>${esc(t.faqSection.title)}</h2>${faqHtml}</section>`,
        storyFinalHtml('en'),
        '</noscript>',
      ].join('\n')

      let html = readFileSync(distIndex, 'utf-8')
      html = html.replace('</body>', `${block}\n</body>`)
      writeFileSync(distIndex, html)
    },
  }
}

// ── Programmatic SEO: per-rule "How to fix" pages ─────────────────────────────
// Generates dist/fix/<rule>/index.html for every validation rule from the
// remediation corpus, plus a dist/fix/ hub, and injects the URLs into
// dist/sitemap.xml. One hand-authored page → ~34 auto-maintained pages, all
// driven by data already in the repo. See scripts/seo/generate-fix-pages.ts.
function generateRuleFixPages(): import('vite').Plugin {
  return {
    name: 'generate-rule-fix-pages',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist')
      if (!existsSync(distDir)) return
      const r = generateFixPages(distDir)
      const status = r.errors > 0 ? `⚠ ${r.errors} errors` : 'ok'
      // eslint-disable-next-line no-console
      console.log(
        `\n  ✓ SEO fix pages: ${r.pages} rule pages + ${r.categories} category pages + ${r.hubs} hubs across ${r.langs} languages` +
        ` · sitemap ${r.sitemap ? 'updated' : 'unchanged'} · llms.txt ${r.llms ? 'updated' : 'unchanged'} · ${status}\n`,
      )
    },
  }
}

// ── Legal static page shells ─────────────────────────────────────────────────
// Generates dist/privacy/index.html + dist/terms/index.html for GH Pages SPA
// routing and crawlable <head> metadata without SSR.
function generateLegalPageShells(): import('vite').Plugin {
  let api: string | undefined, env: Record<string, unknown> = {}
  return {
    name: 'generate-legal-page-shells',
    apply: 'build',
    configResolved(c) { requireWithdrawalApi(c.env); requireSalePages(c.env, path.resolve(__dirname, 'public')); api = c.env.VITE_API_URL as string | undefined; env = c.env },
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist')
      if (!existsSync(distDir)) return
      const r = generateLegalPages(distDir)
      const status = r.errors > 0 ? `⚠ ${r.errors} errors` : 'ok'
      // eslint-disable-next-line no-console
      console.log(`\n  ✓ Legal pages: ${r.pages} shells (privacy + terms) · ${status}\n`)
      // /withdrawal/ is a static page: only the build knows where the API is.
      const w = stampWithdrawalApi(distDir, api)
      const opening = stageOpening(distDir, env)
      // eslint-disable-next-line no-console
      if (opening) console.log(`  ✓ Billing opens by itself at ${String(env.VITE_BILLING_ENABLED)}: ${opening} pages for sale in _open/\n`)
      // eslint-disable-next-line no-console
      console.log(w ? `  ✓ Withdrawal pages: API set in ${w}\n` : '  ⚠ Withdrawal pages: no VITE_API_URL, they only offer the mail address\n')
    },
  }
}

// ── Blog static page shells ───────────────────────────────────────────────────
// Generates dist/blog/index.html + dist/blog/<slug>/index.html for GitHub Pages
// SPA routing and per-page SEO meta. Runs after generateRuleFixPages so it can
// append to the sitemap + llms.txt that were just written/updated.
function generateBlogPageShells(): import('vite').Plugin {
  return {
    name: 'generate-blog-page-shells',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist')
      if (!existsSync(distDir)) return
      const readerPage = path.resolve(distDir, 'reader.html')
      if (!existsSync(readerPage)) throw new Error('dist/reader.html is missing: the blog would load the whole application')
      const r = generateBlogPages(distDir)
      rmSync(readerPage)
      const status = r.errors > 0 ? `⚠ ${r.errors} errors` : 'ok'
      // eslint-disable-next-line no-console
      console.log(
        `\n  ✓ Blog pages: ${r.pages} shells (index + ${r.pages - 1} posts)` +
        ` · sitemap ${r.sitemap ? 'updated' : 'unchanged'} · llms.txt ${r.llms ? 'updated' : 'unchanged'}` +
        ` · rights metadata in ${r.stamped ?? 0} images · ${status}\n`,
      )
    },
  }
}

// ── Ebook landing shells ──────────────────────────────────────────────────────
// Generates one dist/ebook[/<route>]/index.html per handbook (SPA routing +
// Book/FAQ structured data), next to the PDFs `npm run ebook` wrote to public/.
function generateEbookPageShell(): import('vite').Plugin {
  return {
    name: 'generate-ebook-page-shell',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist')
      if (!existsSync(distDir)) return
      const r = generateEbookPage(distDir)
      const status = r.errors > 0 ? `⚠ ${r.errors} errors` : 'ok'
      // eslint-disable-next-line no-console
      console.log(`\n  ✓ Ebook landings: ${r.pages} shells · ${status}\n`)
    },
  }
}

// ── /msp-global shell ─────────────────────────────────────────────────────────
// dist/msp-global/index.html with its own head and a crawlable summary.
function generateMspPageShell(): import('vite').Plugin {
  return {
    name: 'generate-msp-page-shell',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist')
      if (!existsSync(distDir)) return
      const r = generateMspPage(distDir)
      generateSketchPage(distDir)
      generateDeliveryPage(distDir)
      generateSignupPage(distDir)
      const tb = generateTwinBuilderPage(distDir)
      r.pages += tb.pages; r.errors += tb.errors
      // eslint-disable-next-line no-console
      console.log(`
  ✓ Demos + twin builder pages: ${r.pages} shells · ${r.errors ? `⚠ ${r.errors} errors` : 'ok'}
`)
    },
  }
}

// ── Localized app home shells ────────────────────────────────────────────────
// Generates dist/<lang>/index.html for the eight languages that had no home page
// of their own and were therefore served the English shell with a canonical
// pointing at the root — which is why Search Console reported /it/ as a
// duplicate. See scripts/seo/generate-lang-shells.ts for the full story.
//
// Ordering matters: this reads dist/index.html as its template, so it must run
// BEFORE injectLandingContent(), which appends an English <noscript> block to
// that same file. See the note on the plugins array below.
function generateLanguageShells(): import('vite').Plugin {
  return {
    name: 'generate-language-shells',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist')
      if (!existsSync(distDir)) return
      const r = generateLangShells(distDir)
      const status = r.errors > 0 ? `⚠ ${r.errors} errors` : 'ok'
      // eslint-disable-next-line no-console
      console.log(
        `\n  ✓ Language home shells: ${r.shells} written` +
        ` · sitemap ${r.sitemap ? `+${r.sitemapAdded} urls` : 'unchanged'} · ${status}\n`,
      )
    },
  }
}

// ── The home page's pictures, stated in the HTML as served ───────────────────
// Preload, ImageObject JSON-LD and <noscript> figures for the English home, and
// <image:image> entries for all ten homes in the sitemap. LAST in the plugin
// list on purpose: the blog, fix and legal generators use dist/index.html as
// their template and must not inherit the home's pictures. The nine language
// shells get theirs from generate-lang-shells. See scripts/seo/home-images.ts.
function injectHomePictures(): import('vite').Plugin {
  return {
    name: 'inject-home-pictures',
    apply: 'build',
    closeBundle() {
      const distIndex = path.resolve(__dirname, 'dist', 'index.html')
      if (existsSync(distIndex)) {
        // Then the home's text becomes the visible first paint inside #root (static-home.ts).
        writeFileSync(distIndex, moveNoscriptToRoot(injectHomeImages(readFileSync(distIndex, 'utf-8'), process.env.BASE_PATH || '/')))
      }
      const sitemap = path.resolve(__dirname, 'dist', 'sitemap.xml')
      if (existsSync(sitemap)) {
        const langs = ['en', 'es', 'fr', 'de', 'pt', 'it', 'zh', 'ja', 'th', 'ca']
        writeFileSync(sitemap, addHomeImagesToSitemap(readFileSync(sitemap, 'utf-8'), langs))
      }
    },
  }
}

function copyWebIfcWasm() {
  return {
    name: 'copy-web-ifc-wasm',
    writeBundle() {
      const wasmFiles = ['web-ifc.wasm', 'web-ifc-mt.wasm']
      const src = path.resolve(__dirname, 'node_modules/web-ifc')
      const dst = path.resolve(__dirname, 'dist')
      mkdirSync(dst, { recursive: true })
      for (const file of wasmFiles) {
        const srcPath = path.join(src, file)
        // Never ship without it: a missing or mismatched web-ifc.wasm breaks
        // every IFC load and validation ("Import #0 \"a\": module is not an object").
        if (!existsSync(srcPath)) throw new Error(`copy-web-ifc-wasm: ${srcPath} missing — run npm ci`)
        copyFileSync(srcPath, path.join(dst, file))
      }
    },
  }
}

/** The dev server's cards and articles, which the build writes into the pages (blog-card.ts). Read afresh, so an edited article shows on reload. */
function serveBlogLibrary(): import('vite').Plugin {
  return {
    name: 'serve-blog-library',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = /^\/(?:([a-z]{2})\/)?blog\/(?:cards|([\w-]+)\/article)\.json$/.exec((req.url ?? '').split('?')[0])
        if (!m) { next(); return }
        const lang = m[1] ?? 'en'
        void Promise.all([server.ssrLoadModule('/src/lib/blog-i18n/index.ts'), server.ssrLoadModule('/src/lib/blog-card.ts')]).then(([all, card]) => {
          const posts = (all.EVERY_BLOG_POST as import('./src/lib/blog-posts').BlogPost[]).filter((p) => (p.lang ?? 'en') === lang)
          const find = (slug: string) => posts.find((p) => p.slug === slug)
          const post = m[2] ? find(m[2]) : undefined
          if (m[2] && !post) { res.statusCode = 404; res.end(); return }
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(post ? card.articleData(post, find) : posts.map(card.blogCard)))
        }).catch(next)
      })
    },
  }
}

/**
 * Serve three's Draco and KTX2 decoders, and the reader of iPhone photos, from `/decoders/`.
 *
 * Both are a JS wrapper plus a sibling .wasm that the wrapper fetches by
 * relative path, so they cannot be bundled — the relationship between the two
 * files is the whole mechanism. Copying them out of the installed `three` keeps
 * them pinned to the version actually in use, rather than to a CDN that will one
 * day serve a build that does not match.
 *
 * libheif is LGPL-3.0: its two files go out as they come in its package, apart
 * from our bundles, with their licence beside them (and public/decoders/heif/NOTICE.txt).
 *
 * Both hooks are needed. `writeBundle` covers production; `configureServer`
 * covers dev, where nothing has been written to disk and a request for
 * `/decoders/draco/draco_decoder.wasm` would otherwise fall through to the SPA
 * fallback and be answered with index.html — which fails as a confusing WASM
 * compile error rather than as a 404.
 */
function copyThreeDecoders() {
  const SETS = [
    { url: 'draco', from: 'node_modules/three/examples/jsm/libs/draco/gltf',
      files: ['draco_wasm_wrapper.js', 'draco_decoder.wasm'] },
    { url: 'basis', from: 'node_modules/three/examples/jsm/libs/basis',
      files: ['basis_transcoder.js', 'basis_transcoder.wasm'] },
    { url: 'heif', from: 'node_modules/libheif-js/libheif-wasm', whole: true,
      files: ['libheif.js', 'libheif.wasm', 'LICENSE'], as: { LICENSE: 'LICENSE.txt' } as Record<string, string> },
  ]
  const MIME: Record<string, string> = { '.js': 'text/javascript', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8' }

  return {
    name: 'copy-three-decoders',
    writeBundle() {
      for (const set of SETS) {
        const src = path.resolve(__dirname, set.from)
        const dst = path.resolve(__dirname, 'dist', 'decoders', set.url)
        mkdirSync(dst, { recursive: true })
        for (const file of set.files) {
          const srcPath = path.join(src, file)
          if (existsSync(srcPath)) copyFileSync(srcPath, path.join(dst, set.as?.[file] ?? file))
          // Never without its licence, and never half of it.
          else if (set.whole) throw new Error(`copy-three-decoders: ${srcPath} missing — run npm ci`)
        }
      }
    },
    configureServer(server: { middlewares: { use: (fn: (req: { url?: string }, res: { setHeader: (k: string, v: string) => void; end: (b?: unknown) => void }, next: () => void) => void) => void } }) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? '').split('?')[0]
        const m = /^\/decoders\/(draco|basis|heif)\/([\w.]+)$/.exec(url)
        if (!m) { next(); return }
        const set = SETS.find((x) => x.url === m[1]), name = set?.files.find((f) => (set.as?.[f] ?? f) === m[2])
        if (!set || !name) { next(); return }
        const file = path.resolve(__dirname, set.from, name)
        if (!existsSync(file)) { next(); return }
        res.setHeader('Content-Type', MIME[path.extname(m[2])] ?? 'application/octet-stream')
        res.end(readFileSync(file))
      })
    },
  }
}

/** Read once, and only by a build. */
let ownIcons: Set<string> | undefined

export default defineConfig({
  // generateLanguageShells() runs BEFORE injectLandingContent(): it uses
  // dist/index.html as its template, and injectLandingContent() appends an
  // ENGLISH <noscript> block to that file. Reversing the two would give every
  // localized shell the English copy on top of its own translated block.
  plugins: [react(), readerInDev(), announceViewerEngine(), copyWebIfcWasm(), copyThreeDecoders(),
    serveBlogLibrary(), generateLanguageShells(), injectLandingContent(), generateRuleFixPages(), generateBlogPageShells(), generateLegalPageShells(), generateEbookPageShell(), generateMspPageShell(), injectHomePictures()],
  // Served from the domain root on Vercel (https://www.ifcvieweronline.eu/).
  // BASE_PATH is honoured if set, but defaults to '/' — the single deploy target.
  base: process.env.BASE_PATH || '/',
  resolve: {
    alias: [
      { find: '@', replacement: path.resolve(__dirname, './src') },
      // ── Single Three.js instance fix ─────────────────────────────────────────
      // @thatopen/* packages are excluded from optimizeDeps (see below), so Vite
      // serves them as raw ESM directly from node_modules.  When they import
      // 'three' the bare-specifier would resolve to the raw ESM file on disk,
      // while our app code imports the pre-bundled version from .vite/deps.
      // Two different module URLs → two Three.js instances → __THREE__ warning.
      //
      // IMPORTANT: regex anchored to ^three$ so ONLY the bare specifier is
      // aliased.  A plain string key is a prefix match in Vite and would also
      // rewrite 'three/addons/...' → 'three.module.js/addons/...' (file, not
      // directory) causing an ENOENT crash on startup.
      { find: /^three$/, replacement: path.resolve(__dirname, 'node_modules/three/build/three.module.js') },
    ],
    dedupe: ['three'],
  },
  assetsInclude: ['**/*.wasm'],
  optimizeDeps: {
    // @thatopen packages are large and use dynamic imports that conflict with
    // Vite's pre-bundler; serve them as raw ESM.  The 'three' alias above
    // ensures they all share the same Three.js instance with the app code.
    exclude: [
      '@thatopen/components',
      '@thatopen/components-front',
      '@thatopen/fragments',
      'web-ifc',
    ],
    // Force Vite to pre-bundle three so its .vite/deps chunk exists before the
    // excluded packages request it.  Without this, on a cold start the
    // excluded packages might race against three's pre-bundling and end up
    // with an unresolved dependency.
    // mediabunny is only reached through the lazily imported Clip Studio, so
    // Vite would discover it mid-session, re-optimize, and leave the page
    // holding a stale deps URL (504 → "Failed to fetch dynamically imported
    // module"). Pre-bundling it up front avoids that.
    include: ['three', 'mediabunny'],
  },
  worker: {
    format: 'es',
    plugins: () => [],
    // Do NOT externalize 'three' here. Web Workers have no module resolution
    // for bare specifiers — externalizing three leaves an unresolvable
    // `import ... from 'three'` in the built worker bundle, which causes a
    // silent module-load failure in production (GitHub Pages / any static host).
    // three must be bundled inline into the worker chunk.
  },
  server: {
    // PORT env override lets tooling (preview harness, CI) assign a free port;
    // day-to-day dev stays on 3000.
    port: process.env.PORT ? parseInt(process.env.PORT, 10) : 3000,
    // /api/lead is a Vercel rewrite to the Worker in production; in dev it goes
    // to `wrangler dev` (cf-worker/, port 8787).
    // A git worktree links node_modules from the main checkout, outside this root,
    // and the tests import the 7-Zip wasm from there.
    ...(process.env.VITEST ? { fs: { strict: false } } : {}),
    proxy: {
      '/api/lead': { target: 'http://127.0.0.1:8787', rewrite: () => '/lead' },
      '/api/requests': { target: 'http://127.0.0.1:8787', rewrite: () => '/requests' },
      '/api/booking': { target: 'http://127.0.0.1:8787', rewrite: () => '/booking' },
    },
    headers: {
      'Cross-Origin-Opener-Policy':   'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
  build: {
    // Workers must bundle three inline (see worker config note above),
    // so their chunks will always be large. Raise the warning threshold
    // to avoid noise for those unavoidable bundles.
    chunkSizeWarningLimit: 5000,
    // Vercel's build machine has 8 GB and the build sits near the 6 GB heap:
    // gzip-sizing every chunk and reading files wide in parallel are what tip
    // it into OOM. Neither changes the output.
    reportCompressedSize: false,
    rollupOptions: {
      maxParallelFileOps: 4,
      // Second HTML entry: the client-only Shopify bulk import builder
      // (/shopify/bulk/). It lives outside public/ so Vite bundles its TS.
      input: {
        main: path.resolve(__dirname, 'index.html'),
        // The blog's own entry, without the 3D engine (src/reader-main.tsx).
        reader: path.resolve(__dirname, 'reader.html'),
        // What the link of a round opens, without the app (src/round-link-main.ts).
        roundLink: path.resolve(__dirname, 'round/index.html'),
        shopifyBulk: path.resolve(__dirname, 'shopify/bulk/index.html'),
      },
      onwarn(warning, defaultHandler) {
        // The EN locale files are intentionally both statically imported
        // (bundled eagerly so first render has translations) AND referenced
        // via the lazyLoader.ts dynamic template (which Rollup resolves
        // statically). The runtime guard `language === DEFAULT_LOCALE` means
        // the dynamic path is never actually exercised for EN, but Rollup
        // can't know that. Suppress this known-harmless warning.
        if (
          warning.code === 'MODULE_LEVEL_DIRECTIVE' ||
          (warning.message?.includes('dynamically imported') &&
           warning.message?.includes('/locales/en/'))
        ) return
        defaultHandler(warning)
      },
      output: {
        manualChunks(id) {
          // The English texts of the viewer, in one file: the blog can ask for any of
          // them by name, and without this each would be a request of its own at start.
          const text = /\/src\/locales\/en\/([\w-]+)\.json/.exec(id)?.[1]
          if (text) return READER_LOCALES.includes(text) || LAZY_EN.includes(text) ? undefined : 'locales-en'
          // Vite's import() helper: Rollup had put it in vendor-ui, and every page that
          // uses import() then loaded that whole file.
          if (id.includes('vite/preload-helper')) return 'vendor-core'
          if (!id.includes('node_modules')) return
          // What the blog and the app both use: React, motion, translations, analytics.
          const pkg = /.*\/node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(id)?.[1]
          const icon = pkg === 'lucide-react' && /\/icons\/([\w-]+)\.js$/.exec(id)?.[1]
          if (icon && (ownIcons ??= workspaceIcons(path.resolve(__dirname, 'src'))).has(icon)) return 'workspace-icons'
          if (pkg && READER_VENDOR.includes(pkg)) return 'vendor-core'
          // GIS-only deps must ride with the LAZY geo chunks: 3d-tiles-renderer
          // contains '/three/' in its internal layout (would land in the eager
          // vendor-three) and proj4 (+ its deps) would fall into vendor-ui.
          // Returning undefined lets Rollup co-locate them with their importer
          // — the dynamically imported geo-system / placement chunks.
          if (
            id.includes('3d-tiles-renderer') ||
            id.includes('/proj4/') || id.includes('/wkt-parser/') || id.includes('/mgrs/') ||
            id.includes('/suncalc/') || id.includes('/tz-lookup/') ||
            // leaflet powers the placement minimap inside the (lazy) GeoPanel
            id.includes('/leaflet/')
          ) return
          // MCAP is used only when a user exports or opens a temporal point
          // recording. Keep the reader and optional WASM decompressors out of
          // the eager React/UI vendor chunk; their dynamic imports stay lazy.
          if (
            id.includes('@mcap/') || id.includes('@foxglove/crc') ||
            id.includes('@foxglove/wasm-') || id.includes('/heap-js/') ||
            id.includes('/protobufjs/') || id.includes('/@protobufjs/')
          ) return
          // Clerk (F2 auth) must NEVER ride in the eager vendor-ui chunk
          // (invariant I-1: zero auth bytes for the anonymous user). main.tsx
          // imports it dynamically and only when a publishable key is set —
          // naming the chunk (vendor-auth, docs-planning/01 §3.3) keeps it a
          // single lazy, opt-in file that is easy to audit in dist/.
          // Its own two dependencies ride along: from vendor-ui they made the blog,
          // which loads the session but not that file, download all of it.
          if (id.includes('@clerk/') || id.includes('/@tanstack/query-core/') || id.includes('/dequal/')) return 'vendor-auth'
          // exceljs (F5 COBie writer) must NOT land in the eager vendor-ui
          // chunk — the F5-01 gate pins it to "its own lazy chunk, never the
          // main bundle". src/lib/cobie/xlsx.ts imports it dynamically, so
          // returning undefined lets Rollup co-locate it with that importer.
          if (id.includes('/exceljs/')) return
          // Spark (Gaussian splats, ~3 MB) is imported only by
          // src/lib/splat/splat-layer.ts when a splat is opened: own lazy chunk.
          if (id.includes('@sparkjsdev/')) return 'vendor-spark'
          // three.js — large 3D engine, changes infrequently
          if (id.includes('/three/')) return 'vendor-three'
          // IFC engine — @thatopen/* + web-ifc JS side
          if (id.includes('@thatopen/') || id.includes('/web-ifc/')) return 'vendor-ifc'
          // Everything else in node_modules (React, Framer, Radix, Zustand…)
          // Kept as one chunk to avoid circular-dependency warnings from
          // cross-imports between React ecosystem packages.
          return 'vendor-ui'
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./scripts/vitest-node22.setup.ts'],
    globals: true,
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'scripts/**/*.test.ts', 'mcp/test/**/*.test.ts', 'server/**/*.test.ts'],
  },
})
