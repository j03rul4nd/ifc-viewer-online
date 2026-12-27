// ─── generate-organic-pages ───────────────────────────────────────────────────
// Two pages for searches that already reached us without a page that answers them
// (Search Console, 24 Nov – 21 Dec 2026):
//
//   /ifc-sample-files/              «ifc sample files», «ifc examples», «free ifc models»: people want the file
//   /iso-19650-file-name-checker/   «naming convention checking bim»: people want to test a name
//
// Written into public/ like the other landings; the shared header, footer and
// colour tokens come from landing-chrome.ts. Copy and data in organic-pages/.
//
// Usage: npx tsx scripts/seo/generate-organic-pages.ts

import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { applyChrome } from './landing-chrome'
import { CSS as CORE_CSS } from './generate-core-landings'
import { replaceSitemapBlock } from './sitemap-block'
import { VALIDATOR_SLUG } from '../../src/lib/localized-landings'
import { ELSEWHERE, FAULT_COPY, FAULTS, PAGE_LANGS, SAMPLE_COPY, SAMPLE_SLUG, SAMPLES, type PageLang } from './organic-pages/samples'
import { PLACED, PLACED_COPY } from './organic-pages/placed'
import { ISO_COPY, ISO_LANGS, ISO_SLUG, type IsoLang } from './organic-pages/iso-name'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const PUBLIC = join(ROOT, 'public')
export const SITE = 'https://www.ifcvieweronline.eu'
export const LASTMOD = '2026-12-28'
export const SAMPLE_DIR = 'samples/ifc'
const HERO = 'demo-thumbs/sample-tower.jpg'
const LOCALE: Record<PageLang, string> = { en: 'en_US', es: 'es_ES', de: 'de_DE', fr: 'fr_FR' }
const EXAMPLES: Record<PageLang, string> = { en: 'ifc-viewer-examples', es: 'es/ejemplos-visor-ifc', de: 'de/ifc-viewer-beispiele', fr: 'fr/exemples-visionneuse-ifc' }

const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const app = (l: PageLang) => (l === 'en' ? '/' : `/${l}/`)
const blog = (l: PageLang, slug: string) => `${app(l)}blog/${slug}/`
const validator = (l: PageLang) => (l === 'en' ? '/ifc-validator/' : `/${l}/${VALIDATOR_SLUG[l]}/`)

export interface Facts { schema: string; bytes: number; storeys: number; objects: number }
/** What the page says about a file, read from the file. */
export function factsOf(file: string): Facts {
  const path = file.startsWith('/') ? join(PUBLIC, file) : join(PUBLIC, SAMPLE_DIR, file)
  const text = readFileSync(path, 'latin1')
  const count = (type: string) => (text.match(new RegExp(`=\\s*${type}\\(`, 'g')) ?? []).length
  return {
    schema: /FILE_SCHEMA\s*\(\s*\(\s*'([^']+)'/.exec(text)?.[1] ?? '',
    bytes: statSync(path).size, storeys: count('IFCBUILDINGSTOREY'), objects: count('IFCPRODUCTDEFINITIONSHAPE'),
  }
}
export function sizeText(bytes: number, l: PageLang): string {
  const mb = bytes >= 1e6
  return `${new Intl.NumberFormat(l, { maximumFractionDigits: mb ? 1 : 0 }).format(bytes / (mb ? 1e6 : 1e3))} ${l === 'fr' ? (mb ? 'Mo' : 'Ko') : mb ? 'MB' : 'KB'}`
}
export const fileUrl = (file: string) => `${SITE}/${SAMPLE_DIR}/${file}`
const openHref = (file: string, l: PageLang) => `${app(l)}?model=${encodeURIComponent(fileUrl(file))}&name=${encodeURIComponent(file)}`

const CSS = `${CORE_CSS}
    .files { list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 16px; margin-top: 28px; }
    .files li { display: flex; flex-direction: column; background: var(--lc-panel); border: 1px solid var(--lc-line); border-radius: var(--r-media); overflow: hidden; }
    .files img { display: block; width: 100%; height: auto; aspect-ratio: 16 / 10; object-fit: cover; border-bottom: 1px solid var(--lc-line); }
    .files .in { display: flex; flex-direction: column; flex: 1; padding: 18px 20px 20px; }
    .files .more { margin-top: 12px; font-size: 14px; }
    .files .more summary { cursor: pointer; padding: 6px 0; }
    .files .more ul { list-style: none; display: grid; gap: 4px; margin-top: 4px; overflow-wrap: anywhere; }
    .files .more li { display: block; background: none; border: 0; border-radius: 0; }
    .files h3 { font-size: 17px; font-weight: 650; margin-bottom: 6px; }
    .files p { font-size: 15px; color: var(--lc-text-2); margin-bottom: 14px; }
    .files dl { display: grid; grid-template-columns: auto 1fr; gap: 4px 14px; font-size: 14px; color: var(--lc-text-2); margin: auto 0 16px; }
    .files dd { text-align: right; color: var(--lc-text); font-variant-numeric: tabular-nums; }
    .files .acts { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; }
    .files .btn { min-height: 44px; font-size: 15px; padding: 0 18px; }
    .files .acts a:not(.btn) { display: inline-flex; align-items: center; min-height: 44px; font-size: 15px; }
    .iso { display: grid; gap: 20px; margin-top: 32px; background: var(--lc-panel); border: 1px solid var(--lc-line); border-radius: var(--r-media); padding: 22px 24px; }
    .iso fieldset { border: 0; display: flex; flex-wrap: wrap; gap: 4px 24px; }
    .iso legend, .iso .lb { display: block; font-size: 15px; font-weight: 600; margin-bottom: 8px; }
    .iso fieldset label { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; font-size: 15px; }
    .iso textarea, .iso input[type=text] { width: 100%; font: 15px/1.6 ui-monospace, Menlo, Consolas, monospace; color: var(--lc-text); background: var(--lc-canvas); border: 1px solid var(--lc-line); border-radius: var(--r-ctl); padding: 10px 12px; min-height: 44px; }
    .iso .sum { font-size: 16px; font-weight: 600; min-height: 1.6em; }
    .iso ul { list-style: none; display: grid; gap: 8px; }
    .iso li { border-left: 3px solid var(--lc-accent); padding: 4px 0 4px 12px; font-size: 15px; color: var(--lc-text-2); }
    .iso li.bad { border-left-color: var(--lc-text); }
    .iso code, .bad-names code { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 14px; color: var(--lc-text); overflow-wrap: anywhere; }
    .iso li code { display: block; }
    @media (min-width: 720px) { .bad-names table.facts th { width: auto; white-space: nowrap; } }
    .iso .parts { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 12px; }
    .iso .parts label { display: flex; flex-direction: column; justify-content: flex-end; gap: 6px; font-size: 14px; color: var(--lc-text-2); }
    .iso .made { display: flex; flex-wrap: wrap; gap: 12px; }
    .iso .made input { flex: 1 1 260px; }
    .iso .btn:disabled { opacity: .45; cursor: default; }
    .iso :focus-visible { outline: 2px solid var(--lc-accent-text); outline-offset: 2px; }
`

interface Shell { l: PageLang; url: string; title: string; desc: string; image: string; alt: string; alternates: string; ld: unknown[]; body: string; home: string; script?: string }
function shell(p: Shell): string {
  const img = `${SITE}/${p.image}`
  return `<!doctype html>
<html lang="${p.l}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(p.title)}</title>
  <meta name="description" content="${esc(p.desc)}" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <link rel="canonical" href="${p.url}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${p.url}" />
  <meta property="og:title" content="${esc(p.title)}" />
  <meta property="og:description" content="${esc(p.desc)}" />
  <meta property="og:site_name" content="IFC Viewer Online" />
  <meta property="og:locale" content="${LOCALE[p.l]}" />
  <meta property="og:image" content="${img}" />
  <meta property="og:image:alt" content="${esc(p.alt)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(p.title)}" />
  <meta name="twitter:description" content="${esc(p.desc)}" />
  <meta name="twitter:image" content="${img}" />
${p.alternates}
  <link rel="icon" href="/favicon.ico" sizes="48x48" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
  <link rel="stylesheet" href="/fonts.css" />
  <script type="application/ld+json">
${JSON.stringify({ '@context': 'https://schema.org', '@graph': p.ld }, null, 2).replace(/</g, '\\u003c')}
  </script>
  <style>${CSS}  </style>
</head>
<body>
  <header>
    <div class="container"><a href="${app(p.l)}" class="nav-cta">IFC Viewer Online</a></div>
  </header>
  <main>
${p.body}
  </main>
  <footer>
    <div class="container">
      <div class="links"><a href="${app(p.l)}">${esc(p.home)}</a></div>
      <p class="copy">IFC Viewer Online © 2026 · MIT</p>
    </div>
  </footer>${p.script ? `\n  <script defer src="${p.script}"></script>` : ''}
</body>
</html>
`
}

const section = (h2: string, body: string, sub = '', id = '') => `    <section class="section"${id ? ` id="${id}"` : ''}>
      <div class="container">
        <h2>${esc(h2)}</h2>${sub ? `\n        <p class="sub">${esc(sub)}</p>` : ''}
        ${body}
      </div>
    </section>`
const faqHtml = (faq: [string, string][]) => `<div class="faq">${faq.map(([q, a]) => `<div><h3>${esc(q)}</h3><p>${esc(a)}</p></div>`).join('')}</div>`
const relatedHtml = (links: [string, string][]) => `<ul class="related">${links.map(([h, t]) => `<li><a href="${h}">${esc(t)}</a></li>`).join('')}</ul>`
const bottom = (h: string, p: string, href: string, cta: string, id: string) => `    <section class="bottom">
      <div class="container"><h2>${esc(h)}</h2><p>${esc(p)}</p><a href="${href}" class="btn" data-cta="${id}">${esc(cta)}</a></div>
    </section>`
const crumbs = (home: string, l: PageLang, name: string, url: string) => ({ '@type': 'BreadcrumbList', itemListElement: [
  { '@type': 'ListItem', position: 1, name: home, item: `${SITE}${app(l)}` }, { '@type': 'ListItem', position: 2, name, item: url }] })
const faqLd = (faq: [string, string][]) => ({ '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) })
function alternates(slugs: Partial<Record<PageLang, string>>, tag = 'link', pad = '  '): string {
  const rows = Object.entries(slugs).map(([l, s]) => [l, `${SITE}/${s}/`]).concat([['x-default', `${SITE}/${slugs.en}/`]])
  return rows.map(([l, h]) => `${pad}<${tag} rel="alternate" hreflang="${l}" href="${h}" />`).join('\n')
}

function placedCards(l: PageLang): string {
  const c = SAMPLE_COPY[l], m = PLACED_COPY[l]
  return PLACED.map((p) => {
    const facts = p.files.map(factsOf), sum = (k: 'bytes' | 'storeys' | 'objects') => facts.reduce((n, f) => n + f[k], 0), one = p.files.length === 1
    const link = (f: string, text: string) => `<a href="${f}" download="${f.split('/').pop()}" data-cta="sample_download" aria-label="${esc(`${c.download}: ${f.split('/').pop()}`)}">${esc(text)}</a>`
    return `
          <li><img src="${p.img}" width="800" height="450" loading="lazy" decoding="async" alt="${esc(`${p.name[l]}, IFC`)}" />
            <div class="in"><h3>${esc(p.name[l])}</h3><p>${esc(p.use[l])}${p.post ? ` <a href="${blog(l, p.post)}">${esc(m.read)}</a>` : ''}</p>
            <dl><dt>${esc(c.schema)}</dt><dd>${[...new Set(facts.map((f) => f.schema))].join(', ')}</dd><dt>${esc(c.size)}</dt><dd>${sizeText(sum('bytes'), l)}${one ? '' : ` · ${esc(m.files(p.files.length))}`}</dd><dt>${esc(c.objects)}</dt><dd>${new Intl.NumberFormat(l).format(sum('objects'))}</dd></dl>
            <div class="acts"><a class="btn" href="${app(l)}?scene=/scenes/${p.scene}.scene.json&amp;validate=0" data-cta="sample_open_map" aria-label="${esc(`${m.open}: ${p.name[l]}`)}">${esc(m.open)}</a>${one ? link(p.files[0], c.download) : ''}</div>${one ? '' : `
            <details class="more"><summary>${esc(m.pick)}</summary><ul>${p.files.map((f) => `<li>${link(f, f.split('/').pop()!)}</li>`).join('')}</ul></details>`}</div>
          </li>`
  }).join('')
}

export function renderSamples(l: PageLang): string {
  const c = SAMPLE_COPY[l], url = `${SITE}/${SAMPLE_SLUG[l]}/`
  const facts = SAMPLES.map((s) => factsOf(s.file))
  const cards = SAMPLES.map((s, i) => `
          <li><img src="/demo-thumbs/${s.thumb}.jpg" width="640" height="400" loading="lazy" decoding="async" alt="${esc(`${s.name[l]}, IFC`)}" />
            <div class="in"><h3>${esc(s.name[l])}</h3><p>${esc(s.use[l])}</p>
            <dl><dt>${esc(c.schema)}</dt><dd>${facts[i].schema}</dd><dt>${esc(c.size)}</dt><dd>${sizeText(facts[i].bytes, l)}</dd><dt>${esc(c.storeys)}</dt><dd>${facts[i].storeys}</dd><dt>${esc(c.objects)}</dt><dd>${new Intl.NumberFormat(l).format(facts[i].objects)}</dd></dl>
            <div class="acts"><a class="btn" href="/${SAMPLE_DIR}/${s.file}" download="${s.file}" data-cta="sample_download" aria-label="${esc(`${c.download}: ${s.name[l]}`)}">${esc(c.download)}</a><a href="${esc(openHref(s.file, l))}" data-cta="sample_open" aria-label="${esc(`${c.open}: ${s.name[l]}`)}">${esc(c.open)}</a></div></div>
          </li>`).join('')
  const body = `    <section class="hero">
      <div class="container">
        <p class="badge">${esc(c.badge)}</p>
        <h1>${esc(c.h1[0])} <span>${esc(c.h1[1])}</span></h1>
        <p class="lead">${esc(c.lead)}</p>
        <div class="go"><a href="#files" class="btn">${esc(c.all)}</a></div>
        <figure class="shot"><img src="/${HERO}" width="640" height="400" alt="${esc(c.heroAlt)}" fetchpriority="high" /><figcaption>${esc(c.heroCap)}</figcaption></figure>
      </div>
    </section>
${section(c.listTitle, `<ul class="files">${cards}
        </ul>
        <p class="note">${esc(c.measured)}</p>`, c.listSub, 'files')}
${section(PLACED_COPY[l].title, `<ul class="files">${placedCards(l)}
        </ul>
        <p class="note">${esc(PLACED_COPY[l].invented)} ${esc(c.measured)}</p>`, PLACED_COPY[l].sub, 'on-the-map')}
${section(FAULT_COPY[l].title, `<div class="table-wrap"><table class="facts"><tbody>${FAULTS.map((f) => `<tr><th scope="row"><a href="/${SAMPLE_DIR}/${f.file}" download="${f.file}" data-cta="sample_download">${esc(f.file)}</a></th><td>${esc(f.expect[l])}. <a href="${blog(l, f.post)}">${esc(FAULT_COPY[l].why)}</a></td></tr>`).join('')}</tbody></table></div>`, FAULT_COPY[l].sub)}
${section(c.whichTitle, `<div class="table-wrap"><table class="facts"><tbody>${c.which.map(([a, b]) => `<tr><th scope="row">${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</tbody></table></div>`)}
${section(c.elseTitle, `<div class="table-wrap"><table class="facts"><tbody>${ELSEWHERE.map((e) => `<tr><th scope="row"><a href="${e.url}" rel="noopener">${esc(e.name)}</a></th><td>${esc(e.what[l])}</td></tr>`).join('')}</tbody></table></div>`, c.elseSub)}
${section(c.licTitle, c.lic.map((x) => `<p class="prose">${esc(x)}</p>`).join('\n        '))}
${section(c.faqTitle, faqHtml(c.faq))}
${section(c.related, relatedHtml([[app(l), c.home], [`/${EXAMPLES[l]}/`, c.examples], [blog(l, 'ifc-file-format-explained'), c.format], [validator(l), c.validator]]))}
${bottom(c.endTitle, c.endBody, app(l), c.endCta, 'samples_viewer')}`
  const ld = [
    { '@type': 'CollectionPage', '@id': url, url, name: c.title, description: c.desc, inLanguage: l, isPartOf: { '@id': `${SITE}/` }, dateModified: LASTMOD },
    { '@type': 'Dataset', name: c.nav, description: c.lead, url, inLanguage: l, isAccessibleForFree: true,
      license: 'https://opensource.org/license/mit', creator: { '@type': 'Organization', name: 'IFC Viewer Online', url: `${SITE}/` },
      distribution: SAMPLES.map((s) => ({ '@type': 'DataDownload', name: s.name[l], contentUrl: fileUrl(s.file), encodingFormat: 'application/x-step' })) },
    faqLd(c.faq), crumbs(c.home, l, c.nav, url),
  ]
  return applyChrome(shell({ l, url, title: c.title, desc: c.desc, image: HERO, alt: c.heroAlt, alternates: alternates(SAMPLE_SLUG), ld, body, home: c.home }))
}

const ISO_IMAGE = 'blog/images/iso-19650-file-name-anatomy.png'
const ISO_SAMPLE = 'TWR-ARQ-Z1-03-M3-A-0001.ifc\nTWR-ARQ-Z1-3-M3-S-0001.ifc\nTWR-ARQ-Z1-03-M3-M-0001-S2-P03.ifc'
export function renderIso(l: IsoLang): string {
  const c = ISO_COPY[l], url = `${SITE}/${ISO_SLUG[l]}/`
  const data = { t: c.js, f18: c.fields18, f21: c.fields21, copy: c.copy, copied: c.copied }
  const example = ['TWR', 'ARQ', 'Z1', '03', 'M3', 'A', '0001']
  const body = `    <section class="hero">
      <div class="container">
        <p class="badge">${esc(c.badge)}</p>
        <h1>${esc(c.h1[0])} <span>${esc(c.h1[1])}</span></h1>
        <p class="lead">${esc(c.lead)}</p>
        <div class="iso" id="isoTool" data-t="${esc(JSON.stringify(data))}">
          <fieldset><legend>${esc(c.edition)}</legend>
            <label><input type="radio" name="isoEd" value="2018" checked /> ${esc(c.e18)}</label>
            <label><input type="radio" name="isoEd" value="2021" /> ${esc(c.e21)}</label>
          </fieldset>
          <div><label class="lb" for="isoIn">${esc(c.input)}</label>
            <textarea id="isoIn" rows="5" autocomplete="off" autocapitalize="off" spellcheck="false" aria-describedby="isoHint">${ISO_SAMPLE}</textarea>
            <p class="note" id="isoHint">${esc(c.hint)}</p></div>
          <p class="sum" id="isoSum" role="status"></p>
          <ul id="isoList"></ul>
        </div>
      </div>
    </section>
${section(c.build, `<div class="iso"><div class="parts">${c.fields18.map((f, i) => `<label>${esc(f)}<input type="text" data-f="${i}" value="${example[i]}" autocomplete="off" spellcheck="false" /></label>`).join('')}</div>
          <div class="made"><input type="text" id="isoOut" readonly aria-label="${esc(c.build)}" /><button type="button" class="btn" id="isoCopy">${esc(c.copy)}</button></div>
          <p class="note" id="isoWhy" role="status"></p></div>`, c.buildSub)}
${section(c.rulesTitle, `<div class="table-wrap"><table class="cmp"><thead><tr>${c.head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${c.rules.map((r) => `<tr><th scope="row">${esc(r[0])}</th><td data-h="${esc(c.head[1])}">${esc(r[1])}</td><td data-h="${esc(c.head[2])}">${esc(r[2])}</td></tr>`).join('')}</tbody></table></div>`, c.rulesSub)}
${section(c.notTitle, c.not.map((x) => `<p class="prose">${esc(x)}</p>`).join('\n        '))}
${section(c.mistakesTitle, `<div class="table-wrap bad-names"><table class="facts"><tbody>${c.mistakes.map(([n, w]) => `<tr><th scope="row"><code>${esc(n)}</code></th><td>${esc(w)}</td></tr>`).join('')}</tbody></table></div>`)}
${section(c.faqTitle, faqHtml(c.faq))}
${section(c.related, relatedHtml([[blog(l, 'iso-19650-file-naming-convention'), c.article], [blog(l, 'iso19650-ifc-checklist'), c.checklist], [validator(l), c.validator], [app(l), c.home]]))}
${bottom(c.endTitle, c.endBody, validator(l), c.endCta, 'iso_validator')}`
  const ld = [
    { '@type': 'WebApplication', '@id': url, url, name: c.nav, description: c.desc, inLanguage: l, applicationCategory: 'BusinessApplication', operatingSystem: 'Any', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }, isPartOf: { '@id': `${SITE}/` } },
    faqLd(c.faq), crumbs(c.home, l, c.nav, url),
  ]
  return applyChrome(shell({ l, url, title: c.title, desc: c.desc, image: ISO_IMAGE, alt: c.h1[0], alternates: alternates(ISO_SLUG), ld, body, home: c.home, script: '/seo/iso-name-tool.js' }))
}

export function sitemapBlock(): string {
  const url = (slugs: Partial<Record<PageLang, string>>, s: string) => `  <url>
    <loc>${SITE}/${s}/</loc>
    <lastmod>${LASTMOD}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
${alternates(slugs, 'xhtml:link', '    ')}
  </url>`
  return ['  <!-- organic-pages:start (scripts/seo/generate-organic-pages.ts) -->',
    ...PAGE_LANGS.map((l) => url(SAMPLE_SLUG, SAMPLE_SLUG[l])), ...ISO_LANGS.map((l) => url(ISO_SLUG, ISO_SLUG[l])),
    '  <!-- organic-pages:end -->', ''].join('\n')
}

function main(): void {
  const write = (slug: string, html: string) => {
    const out = join(PUBLIC, slug, 'index.html')
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, html)
  }
  for (const l of PAGE_LANGS) write(SAMPLE_SLUG[l], renderSamples(l))
  for (const l of ISO_LANGS) write(ISO_SLUG[l], renderIso(l))
  const sm = join(PUBLIC, 'sitemap.xml')
  writeFileSync(sm, replaceSitemapBlock(readFileSync(sm, 'utf8'), 'organic-pages', sitemapBlock(), { after: 'solution-landings' }))
  const ll = join(PUBLIC, 'llms.txt'), text = readFileSync(ll, 'utf8')
  const lines = `- Free IFC sample files to download, IFC4, MIT licence (EN, ES, DE, FR): ${SITE}/${SAMPLE_SLUG.en}/\n- ISO 19650 file name checker and generator (EN, ES): ${SITE}/${ISO_SLUG.en}/`
  if (!text.includes(`${SITE}/${SAMPLE_SLUG.en}/`)) writeFileSync(ll, text.replace(/## Related pages\r?\n/, (m) => `${m}\n${lines}\n`))
  console.log(`organic-pages: ${PAGE_LANGS.length + ISO_LANGS.length} pages`)
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
