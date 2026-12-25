// ─── generate-tool-landings ───────────────────────────────────────────────────
// Three tool landings × ten languages, written as static pages into public/
// (the same pattern as the hand-authored landings: public/<slug>/index.html).
//
//   editor          "free ifc editor", "ifc editor online", "ifc file editor"…
//   classification  "ifc classification checking", "bim property set validation"…
//   health          "model health check ifc", "pdf report ifc checking"…
//
// Topics and wording come from Search Console (3 months to 2026-10-24): each
// group had ~1.2–1.6k impressions and no page of its own.
//
// Images are captures of the app in the page's language
// (scripts/seo/landing-captures/capture.cjs writes them into
// public/images/landings/) or, where landing-pictures.mjs says so, figures drawn
// from our sample files (scripts/blog/explainer-figures.mjs), published under descriptive file names with alt
// text, width/height, WebP renditions, ImageObject data, IPTC rights inside the
// .jpg and image entries in sitemap.xml — so they can rank in Google Images.
// landing-pictures.mjs holds the markup and the metadata, shared with the demo
// landings.
//
// Usage (then `npm run seo:chrome`):
//   npx tsx scripts/seo/generate-tool-landings.mjs

import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as A from './tool-landings/content-a.mjs'
import * as B from './tool-landings/content-b.mjs'
import { LINKS, WORKED } from './tool-landings/worked-examples.mjs'
import { filesOf, toolShot, imageObject, jpgUrl, pictureHtml, preloadHtml, rightsOf, sitemapImage } from './landing-pictures.mjs'
import { withRights } from './image-metadata.ts'
import { COPY as CORE } from './generate-core-landings.ts'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const PUBLIC = join(ROOT, 'public')
const SITE = 'https://www.ifcvieweronline.eu'
const LANGS = ['en', 'es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th']
const CONCEPTS = ['editor', 'classification', 'health']
const OG_LOCALE = { en: 'en_US', es: 'es_ES', de: 'de_DE', fr: 'fr_FR', pt: 'pt_PT', it: 'it_IT', ca: 'ca_ES', zh: 'zh_CN', ja: 'ja_JP', th: 'th_TH' }
const SAMPLE = 'https://raw.githubusercontent.com/youshengCode/IfcSampleFiles/main/Ifc4_SampleHouse.ifc'
/** What the live viewer on the page opens; the sample house where a topic names none. */
const DEMO = { editor: `${SITE}/samples/ifc/hello-world.ifc`, classification: `${SITE}/samples/ifc/steel-hall.ifc` }
const LASTMOD = { editor: '2026-12-24', classification: '2026-12-24', health: '2026-11-10' }
/** The container is 1040 px wide with 20 px gutters. */
const SIZES = '(max-width: 1040px) 100vw, 1000px'
const FIX_LABEL = { en: 'Fix IFC errors', es: 'Corregir errores IFC', de: 'IFC-Fehler beheben', fr: 'Corriger les erreurs IFC', pt: 'Corrigir erros IFC', it: 'Correggere errori IFC', ca: 'Corregir errors IFC', zh: '修复 IFC 错误', ja: 'IFC エラーの修正', th: 'แก้ข้อผิดพลาด IFC' }

const UI = { ...A.UI, ...B.UI }
const page = (c, l) => (A.PAGES[c][l] ?? B.PAGES[c][l])

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const url = (c, l) => `${SITE}/${page(c, l).slug}/`
const imgUrl = (shot) => jpgUrl(shot.file)
/** The shots of a page with the size and origin of each picture. */
const shotsOf = (c, l) => page(c, l).shots.map((s, i) => ({ ...s, ...toolShot(c, i) }))
const picture = (shot, eager = false) => pictureHtml({ file: shot.file, width: shot.width, height: shot.height, alt: shot.alt, sizes: SIZES, eager })
const json = (v) => JSON.stringify(v, null, 2).replace(/</g, '\\u003c')

/** Text with `[words](key)` links to worked-examples.mjs LINKS. */
const linked = (text, home) => esc(text).replace(/\[([^\]]+)\]\((\w+)\)/g, (_, words, key) => {
  if (!LINKS[key]) throw new Error(`unknown link ${key}`)
  return `<a href="${esc(LINKS[key](home))}">${words}</a>`
})

const WORKED_CSS = `
    .steps { list-style: none; counter-reset: step; display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; margin: 24px 0 56px; }
    .steps li { counter-increment: step; background: rgba(255,255,255,0.025); border: 1px solid rgba(255,255,255,0.07); border-radius: 10px; padding: 18px 20px; font-size: 15px; color: rgba(255,255,255,0.7); }
    .steps b { display: block; color: #ecebe7; margin-bottom: 6px; }
    .steps b::before { content: counter(step) ". "; color: #55CAC3; }
    .facts { width: 100%; border-collapse: collapse; font-size: 15px; }
    .facts th, .facts td { text-align: left; vertical-align: top; padding: 12px 14px; border-bottom: 1px solid rgba(255,255,255,0.1); }
    .facts thead th { font-size: 14px; color: rgba(255,255,255,0.62); font-weight: 500; }
    .facts tbody th { font-weight: 600; width: 34%; }
    .facts td { color: rgba(255,255,255,0.7); }
    .facts td:nth-child(2) { color: #ecebe7; width: 18%; }
    .try p { font-size: 16px; line-height: 1.65; color: rgba(255,255,255,0.7); max-width: 720px; margin-bottom: 14px; }
    .try a { color: #55CAC3; text-decoration: underline; }
    .try figure { margin-top: 32px; }
    @media (max-width: 640px) {
      .facts thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
      .facts tr { display: block; padding: 14px 0; border-bottom: 1px solid rgba(255,255,255,0.1); }
      .facts tbody th, .facts td, .facts td:nth-child(2) { display: block; width: auto; padding: 2px 0; border: 0; }
    }`

/**
 * These two pages open with a drawing, whose texts and labels reach both edges: it is
 * shown whole. The screenshots of the other landings run off the window (landing-chrome.ts);
 * `body` makes these rules win over those.
 */
const DRAWN_HERO_CSS = `
    @media (min-width: 1000px) {
      body section.hero .split .shot { width: min(calc(50vw - 24px), 860px); }
      body section.hero .split .shot img { height: auto; object-fit: contain; border-radius: 12px; border-right: 1px solid var(--lc-line); }
    }`

/** Steps (where a topic has them) and the table that answers the search. */
function workedHtml(w) {
  const [title, sub, head, rows] = w.table
  const steps = w.steps ? `        <h2>${esc(w.steps[0])}</h2>
        <ol class="steps">
${w.steps[1].map(([h, b]) => `          <li><b>${esc(h)}</b>${esc(b)}</li>`).join('\n')}
        </ol>
` : ''
  return `    <section class="section">
      <div class="container">
${steps}        <h2>${esc(title)}</h2>
        <p class="sub">${esc(sub)}</p>
        <table class="facts">
          <thead><tr>${head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>
          <tbody>
${rows.map(([a, b, d]) => `            <tr><th scope="row">${esc(a)}</th><td>${esc(b)}</td><td>${esc(d)}</td></tr>`).join('\n')}
          </tbody>
        </table>
      </div>
    </section>

`
}

function hreflang(c) {
  return [...LANGS.map((l) => `  <link rel="alternate" hreflang="${l}" href="${url(c, l)}" />`),
    `  <link rel="alternate" hreflang="x-default" href="${url(c, 'en')}" />`].join('\n')
}

function render(c, l) {
  const p = page(c, l)
  const ui = UI[l]
  const depth = p.slug.split('/').length
  const root = '../'.repeat(depth)
  const app = l === 'en' ? root : `${root}${l}/`
  const canonical = url(c, l)
  const shots = shotsOf(c, l), hero = shots[0]
  const w = WORKED[c]?.[l]
  const others = CONCEPTS.filter((x) => x !== c)
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', '@id': canonical, url: canonical, name: p.title, description: p.desc, inLanguage: l,
        isPartOf: { '@id': `${SITE}/` }, primaryImageOfPage: { '@id': `${imgUrl(hero)}#image` } },
      { '@type': 'SoftwareApplication', name: `IFC Viewer Online — ${p.h1}`, url: `${SITE}/`,
        applicationCategory: 'AEC / BIM software', operatingSystem: 'Any (browser-based — Windows, macOS, Linux)',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
        featureList: p.features.map(([h]) => h), screenshot: p.shots.map((s) => imgUrl(s)) },
      ...shots.map((s, i) => imageObject({ file: s.file, width: s.width, height: s.height, alt: s.alt, caption: s.cap, lang: l, primary: i === 0 })),
      { '@type': 'FAQPage', mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: ui.home, item: `${SITE}/${l === 'en' ? '' : l + '/'}` },
        { '@type': 'ListItem', position: 2, name: p.h1, item: canonical },
      ] },
    ],
  }

  return `<!doctype html>
<html lang="${l}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(p.title)}</title>
  <meta name="description" content="${esc(p.desc)}" />
  <meta name="keywords" content="${esc(p.keywords)}" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <link rel="canonical" href="${canonical}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${canonical}" />
  <meta property="og:title" content="${esc(p.title)}" />
  <meta property="og:description" content="${esc(p.desc)}" />
  <meta property="og:site_name" content="IFC Viewer Online" />
  <meta property="og:locale" content="${OG_LOCALE[l]}" />
  <meta property="og:image" content="${imgUrl(hero)}" />
  <meta property="og:image:width" content="${hero.width}" />
  <meta property="og:image:height" content="${hero.height}" />
  <meta property="og:image:alt" content="${esc(hero.alt)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(p.title)}" />
  <meta name="twitter:description" content="${esc(p.desc)}" />
  <meta name="twitter:image" content="${imgUrl(hero)}" />
${hreflang(c)}
  ${preloadHtml({ file: hero.file, width: hero.width, sizes: SIZES })}
  <link rel="icon" href="/favicon.ico" sizes="48x48" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
  <link rel="stylesheet" href="/fonts.css" />
  <script type="application/ld+json">
${json(ld)}
  </script>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { background: #100F0C; color: #ecebe7; font-family: 'Geist', -apple-system, BlinkMacSystemFont, 'Noto Sans', sans-serif; line-height: 1.5; }
    a { color: inherit; text-decoration: none; }
    .container { max-width: 1040px; margin: 0 auto; padding: 0 20px; }
    header { border-bottom: 1px solid rgba(255,255,255,0.06); padding: 16px 0; }
    .header-inner { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .logo { font-size: 14px; font-weight: 600; color: #55CAC3; }
    .nav-cta { font-size: 13px; color: rgba(255,255,255,0.6); padding: 6px 14px; border: 1px solid rgba(255,255,255,0.12); border-radius: 6px; white-space: nowrap; }
    .nav-cta:hover { color: #fff; border-color: rgba(255,255,255,0.3); }
    .hero { padding: 56px 0 40px; }
    .badge { font-size: 14px; color: rgba(255,255,255,0.62); margin-bottom: 18px; font-weight: 500; }
    h1 { font-size: clamp(1.9rem, 5vw, 3rem); font-weight: 700; line-height: 1.1; letter-spacing: -0.03em; margin-bottom: 18px; }
    .accent { color: #55CAC3; }
    .lead { font-size: 17px; line-height: 1.65; color: rgba(255,255,255,0.62); max-width: 640px; margin: 0 0 30px; }
    .cta { display: inline-flex; align-items: center; gap: 8px; background: #0A8481; color: #fff; padding: 13px 26px; border-radius: 8px; font-size: 15px; font-weight: 600; }
    .cta:hover { background: #0A8481; }
    .note { font-size: 12px; color: rgba(255,255,255,0.4); margin-top: 12px; }
    .shot { margin: 40px 0 0; }
    figure { margin: 0; }
    figure img { display: block; width: 100%; height: auto; border-radius: 8px; border: 1px solid rgba(255,255,255,0.12); background: #111; }
    figcaption { font-size: 14px; color: rgba(255,255,255,0.62); margin-top: 10px; }
    .section { padding: 56px 0; border-top: 1px solid rgba(255,255,255,0.06); }
    .label { font-size: 11px; font-weight: 600; letter-spacing: 0.12em; color: #55CAC3; text-transform: uppercase; margin-bottom: 10px; }
    h2 { font-size: clamp(1.4rem, 3vw, 1.9rem); font-weight: 700; letter-spacing: -0.02em; margin-bottom: 10px; }
    .sub { font-size: 15px; color: rgba(255,255,255,0.55); margin-bottom: 30px; max-width: 680px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 14px; }
    .card { background: rgba(255,255,255,0.025); border: 1px solid rgba(255,255,255,0.07); border-radius: 10px; padding: 18px 20px; }
    .card h3 { font-size: 14px; font-weight: 600; margin-bottom: 6px; }
    .card p { font-size: 13px; color: rgba(255,255,255,0.55); line-height: 1.6; }
    .faq { border: 1px solid rgba(255,255,255,0.07); border-radius: 12px; overflow: hidden; }
    .faq div { padding: 20px 24px; border-bottom: 1px solid rgba(255,255,255,0.05); }
    .faq div:last-child { border-bottom: none; }
    .faq h3 { font-size: 15px; font-weight: 600; margin-bottom: 8px; }
    .faq p { font-size: 14px; color: rgba(255,255,255,0.58); line-height: 1.65; }
    .bottom { text-align: center; padding: 56px 0 72px; border-top: 1px solid rgba(255,255,255,0.06); }
    .bottom p { font-size: 14px; color: rgba(255,255,255,0.5); margin: 8px 0 26px; }
    footer { border-top: 1px solid rgba(255,255,255,0.06); padding: 24px 0; text-align: center; }
    .links { display: flex; justify-content: center; gap: 18px; flex-wrap: wrap; margin-bottom: 10px; }
    .links a { font-size: 12px; color: rgba(255,255,255,0.45); }
    .links a:hover { color: #fff; }
    .copy { font-size: 11px; color: rgba(255,255,255,0.3); }${w ? WORKED_CSS + DRAWN_HERO_CSS : ''}
  </style>
</head>
<body>
  <header>
    <div class="container header-inner">
      <a href="${app}" class="logo">IFC Viewer Online</a>
      <a href="${app}" class="nav-cta">${esc(ui.nav)}</a>
    </div>
  </header>
  <main>
    <section class="hero">
      <div class="container">
        <p class="badge">${esc(p.badge)}</p>
        <h1>${esc(p.h1)}<br><span class="accent">${esc(p.h1Accent)}</span></h1>
        <p class="lead">${esc(p.lead)}</p>
        <a href="${app}" class="cta">${esc(p.cta)} →</a>
        <p class="note">${esc(ui.note)}</p>
        <figure class="shot">
          ${picture(hero, true)}
          <figcaption>${esc(hero.cap)}</figcaption>
        </figure>
      </div>
    </section>

${w ? workedHtml(w) : ''}    <section class="section">
      <div class="container">
        <p class="label">${esc(ui.featLabel)}</p>
        <h2>${esc(p.featTitle)}</h2>
        <p class="sub">${esc(p.featSub)}</p>
        <div class="grid">
${p.features.map(([h, b]) => `          <div class="card"><h3>${esc(h)}</h3><p>${esc(b)}</p></div>`).join('\n')}
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container${w ? ' try' : ''}">
        ${w ? `<h2>${esc(w.tryIt[0])}</h2>
${w.tryIt[1].map((t) => `        <p>${linked(t, app)}</p>`).join('\n')}` : `<p class="label">${esc(ui.shotsLabel)}</p>`}
        <figure>
          ${picture(shots[1])}
          <figcaption>${esc(p.shots[1].cap)}</figcaption>
        </figure>
        <div data-live-embed data-app="${app}" data-model="${DEMO[c] ?? SAMPLE}" data-validate data-panel data-lang="${l}"
             data-title="${esc(p.h1)}" data-cta="${esc(p.cta)}" data-sub="${esc(CORE[l].ui.embedSub)}" style="--le-h:560px;margin-top:32px"></div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <p class="label">${esc(ui.faqLabel)}</p>
        <h2>${esc(ui.faqTitle)}</h2><br/>
        <div class="faq">
${p.faq.map(([q, a]) => `          <div><h3>${esc(q)}</h3><p>${esc(a)}</p></div>`).join('\n')}
        </div>
      </div>
    </section>

    <section class="bottom">
      <div class="container">
        <h2>${esc(p.bottom[0])}</h2>
        <p>${esc(p.bottom[1])}</p>
        <a href="${app}" class="cta">${esc(p.cta)} →</a>
      </div>
    </section>
  </main>
  <footer>
    <div class="container">
      <div class="links">
        <a href="${app}">${esc(ui.home)}</a>
${others.map((o) => `        <a href="${root}${page(o, l).slug}/">${esc(page(o, l).h1)}</a>`).join('\n')}
        <a href="${root}${l === 'en' ? '' : l + '/'}fix/">${esc(FIX_LABEL[l])}</a>
        <a href="https://github.com/j03rul4nd/ifc-viewer-online" rel="noopener noreferrer">GitHub</a>
      </div>
      <p class="copy">IFC Viewer Online © 2026 · Free · Open source · MIT</p>
    </div>
  </footer>
  <script defer src="${root}seo/live-embed.js"></script>
</body>
</html>
`
}

// ── sitemap.xml / llms.txt: one marked block each, replaced on every run ──────
function replaceBlock(text, start, end, body) {
  const block = `${start}\n${body}\n${end}`
  const i = text.indexOf(start), j = text.indexOf(end)
  if (i >= 0 && j > i) return text.slice(0, i) + block + text.slice(j + end.length)
  return null
}

function sitemapBlock() {
  return CONCEPTS.flatMap((c) => LANGS.map((l) => {
    const p = page(c, l)
    return `  <url>
    <loc>${url(c, l)}</loc>
    <lastmod>${LASTMOD[c]}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.85</priority>
${LANGS.map((x) => `    <xhtml:link rel="alternate" hreflang="${x}" href="${url(c, x)}" />`).join('\n')}
    <xhtml:link rel="alternate" hreflang="x-default" href="${url(c, 'en')}" />
${p.shots.map((s) => sitemapImage(s.file)).join('\n')}
  </url>`
  })).join('\n')
}

function main() {
  let written = 0, images = 0
  const missing = []
  for (const c of CONCEPTS) for (const l of LANGS) {
    const p = page(c, l)
    if (!p) throw new Error(`no copy for ${c}/${l}`)
    for (const s of shotsOf(c, l)) {
      const [jpg, ...webp] = filesOf(s.file, s.width).map((rel) => join(PUBLIC, rel))
      for (const file of [jpg, ...webp]) if (!existsSync(file)) missing.push(file.slice(PUBLIC.length + 1))
      // Credit, copyright and licence inside the file, as the ImageObject says.
      if (existsSync(jpg)) { writeFileSync(jpg, withRights(readFileSync(jpg), rightsOf({ alt: s.alt, render: s.render }))); images++ }
    }
    const out = join(PUBLIC, p.slug, 'index.html')
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, render(c, l))
    written++
  }

  const smPath = join(PUBLIC, 'sitemap.xml')
  let sm = readFileSync(smPath, 'utf8')
  const S0 = '  <!-- tool-landings:start (scripts/seo/generate-tool-landings.mjs) -->', S1 = '  <!-- tool-landings:end -->'
  sm = replaceBlock(sm, S0, S1, sitemapBlock()) ?? sm.replace('</urlset>', `${S0}\n${sitemapBlock()}\n${S1}\n</urlset>`)
  writeFileSync(smPath, sm)

  const llPath = join(PUBLIC, 'llms.txt')
  let ll = readFileSync(llPath, 'utf8')
  const L0 = '<!-- tool-landings:start -->', L1 = '<!-- tool-landings:end -->'
  const lines = CONCEPTS.map((c) => `- ${page(c, 'en').h1} (EN, + 9 languages): ${url(c, 'en')}`).join('\n')
  ll = replaceBlock(ll, L0, L1, lines) ?? ll.replace(/## Related pages\r?\n/, (m) => `${m}\n${L0}\n${lines}\n${L1}\n`)
  writeFileSync(llPath, ll)

  console.log(`${written} pages, ${images} images stamped with their rights`)
  if (missing.length) { console.error(`MISSING images (${missing.length}): ${missing.join(', ')}`); process.exitCode = 1 }
}

main()
