// ─── generate-solution-landings ───────────────────────────────────────────────
// Two pages per buyer × ten languages, written as static pages into public/
// (doc 24 §4, points 2 and 4):
//
//   contractors   /for-contractors/   contractors and developers who RECEIVE models (Project plan)
//   engineering   /for-engineering/   engineering firms and studios that DELIVER them (Project plan)
//
// The one-off report is bought online; Project starts by e-mail, with a guided
// free pilot. Each page leads to its own.
// Copy in solution-landings/copy-<lang>.ts, facts and sources in pages.ts, the
// look is the core landings' CSS, and the shared header and colour tokens come
// from landing-chrome.ts, applied here so the files on disk are final.
//
// Usage:
//   npx tsx scripts/seo/generate-solution-landings.ts [--rights]
//
// --rights rewrites the .jpg captures in public/screens/clear/ with their
// IPTC rights metadata (run once after encoding new captures).

import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { applyChrome } from './landing-chrome'
import { withRights } from './image-metadata'
import { CSS as CORE_CSS } from './generate-core-landings'
import { pricingPath } from '../../src/lib/pricing/pricing-paths'
import { VALIDATOR_SLUG } from '../../src/lib/localized-landings'
import {
  HERO, IMAGE_COPYRIGHT, IMAGE_CREDIT, LANGS, LASTMOD, POSTS, ROLE, SITE, SLUGS, SOLUTIONS, SOURCES, STORY,
} from './solution-landings/pages'
import type { Lang, PageCopy, Section, Solution, SourceKey } from './solution-landings/types'
import { COPY } from './solution-landings/copy'
import { CLEAR_STORY, storyCss, storyPicture, storyPreload, storySection, storySrc, type StoryStep } from './clear-story'
import { jpgSize } from './jpg-size'
import { SLUGS as OFFER_SLUGS } from './offer-landings/pages'
import { COPY as OFFER_COPY } from './offer-landings/copy'
import type { Offer } from './offer-landings/types'

export { COPY }

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const PUBLIC = join(ROOT, 'public')
const OG_LOCALE: Record<Lang, string> = { en: 'en_US', es: 'es_ES', de: 'de_DE', fr: 'fr_FR', pt: 'pt_PT', it: 'it_IT', ca: 'ca_ES', zh: 'zh_CN', ja: 'ja_JP', th: 'th_TH' }

const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const json = (v: unknown) => JSON.stringify(v, null, 2).replace(/</g, '\\u003c')
const pre = (l: Lang) => (l === 'en' ? '' : `/${l}`)
const appPath = (l: Lang) => (l === 'en' ? '/' : `/${l}/`)

export const page = (s: Solution, l: Lang): PageCopy => COPY[l].pages[s]
export const pagePath = (s: Solution, l: Lang): string => `/${SLUGS[s][l]}/`
export const pageUrl = (s: Solution, l: Lang): string => `${SITE}${pagePath(s, l)}`
/** The plan on /pricing/, opened by ?role=. */
export const planHref = (s: Solution, l: Lang): string => `${pricingPath(l)}?role=${ROLE[s]}`
/** The paid offer each buyer page leads to (D-370): delivery control for those who receive, the one-off report for those who deliver. */
export const OFFER: Record<Solution, Offer> = { contractors: 'delivery', engineering: 'report' }
export const offerPath = (s: Solution, l: Lang): string => `/${OFFER_SLUGS[OFFER[s]][l]}/`
/** The page's call to action. Both pages are about Project, which starts with the pilot: its form is on the delivery page. */
export const ctaHref = (_: Solution, l: Lang): string => `/${OFFER_SLUGS.delivery[l]}/#early-access`
export const ctaText = (_: Solution, l: Lang): string => OFFER_COPY[l].pages.delivery.cta
function offerBox(s: Solution, l: Lang): string {
  const o = OFFER_COPY[l].pages[OFFER[s]]
  return `<p class="offer-box"><a href="${offerPath(s, l)}" data-cta="solution_${s}_offer"><strong>${esc(o.nav)}</strong></a> · ${esc(o.h1[1])}</p>`
}
/** The captures of a page, in its language: the one at the top, then the story's. */
export const shots = (s: Solution, l: Lang): string[] => [HERO[s], ...STORY[s]].map((x) => `${SITE}${storySrc(x, l)}`)
export const postPath = (k: keyof typeof POSTS, l: Lang) => `${pre(l)}/blog/${POSTS[k]}/`
/** The post the second link of each hero opens. */
const HERO_POST: Record<Solution, keyof typeof POSTS> = { contractors: 'postReception', engineering: 'postClash' }

/** Where a [text](key) link goes, in the page's language. */
export function linkTarget(key: string, l: Lang, s: Solution): string | null {
  switch (key) {
    case 'viewer': return appPath(l)
    case 'pricing': return planHref(s, l)
    case 'contractors': case 'engineering': return pagePath(key, l)
    case 'postReception': case 'postClash': case 'postBatch': case 'postSupplier': return postPath(key, l)
    case 'validator': return l === 'en' ? '/ifc-validator/' : `/${l}/${VALIDATOR_SLUG[l]}/`
    case 'fix': return `${pre(l)}/fix/`
    default: return null
  }
}

const LINK = /\[([^\]]+)\]\(([a-zA-Z]+)\)/g
function rich(t: string, l: Lang, s: Solution): string {
  return esc(t).replace(LINK, (_m, text: string, key: string) => {
    const href = linkTarget(key, l, s)
    if (!href) throw new Error(`unknown link key "${key}" in ${l}: ${t.slice(0, 60)}`)
    return `<a href="${href}">${text}</a>`
  })
}
export const plain = (t: string) => t.replace(LINK, '$1')

function sourceNote(keys: SourceKey[] | undefined, l: Lang): string {
  if (!keys?.length) return ''
  const ui = COPY[l].ui
  const links = keys.map((k) => `<a href="${SOURCES[k].url}" rel="nofollow noopener">${esc(SOURCES[k].label)}</a> (${esc(ui.readOn)} <time datetime="${SOURCES[k].read}">${SOURCES[k].read}</time>)`).join(', ')
  return `\n        <p class="src" data-sources="${keys.join(' ')}">${esc(ui.sources)}: ${links}</p>`
}

/** The picture at the top, with what it does for you under it. */
const heroFigure = (x: StoryStep, l: Lang): string => `<figure class="shot">
          <a href="${storySrc(x, l)}">${storyPicture(x, l, true)}</a>
          <figcaption>${esc(CLEAR_STORY[l].steps[x].p)}</figcaption>
        </figure>`

/**
 * The sections of the copy, without what the pictures above have already told:
 * the opening text about the problem, and the steps that a screen of STORY or another step shows.
 */
const KEPT: Record<Solution, readonly number[]> = { contractors: [2, 3, 5], engineering: [0, 1, 4, 5] }
function told(s: Solution, l: Lang): Section[] {
  return page(s, l).sections.filter((x) => x.kind !== 'text').map((x) => (x.kind === 'flow' ? { ...x, steps: KEPT[s].map((i) => x.steps[i]) } : x))
}

function section(sec: Section, s: Solution, l: Lang): string {
  const ui = COPY[l].ui
  let body = ''
  switch (sec.kind) {
    case 'text':
      body = sec.ps.map((x) => `<p class="prose">${rich(x, l, s)}</p>`).join('\n        ')
      break
    case 'cols':
      body = `<div class="cols">
${sec.cols.map((c) => `          <div class="col"><h3>${esc(c.h)}</h3><ul>
${c.items.map((i) => `            <li>${rich(i, l, s)}</li>`).join('\n')}
          </ul></div>`).join('\n')}
        </div>`
      break
    case 'table':
      body = `<div class="table-wrap"><table class="${sec.head.length > 2 ? 'cmp' : 'facts'}">
          <thead><tr>${sec.head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>
          <tbody>
${sec.rows.map((r) => `            <tr><th scope="row">${esc(r[0])}</th>${r.slice(1).map((c, i) => `<td data-h="${esc(sec.head[i + 1])}">${rich(c, l, s)}</td>`).join('')}</tr>`).join('\n')}
          </tbody>
        </table></div>${sec.after ? `\n${sec.after.map((a) => `        <p class="after">${rich(a, l, s)}</p>`).join('\n')}` : ''}`
      break
    case 'flow':
      body = `<ol class="flow">
${sec.steps.map((st) => `          <li>
            <div class="flow-text"><h3>${esc(st.h)}</h3><p>${rich(st.p, l, s)}</p></div>
          </li>`).join('\n')}
        </ol>`
      break
  }
  const sub = 'sub' in sec && sec.sub ? `\n        <p class="sub">${rich(sec.sub, l, s)}</p>` : ''
  return `    <section class="section">
      <div class="container">
        <p class="label">${esc(sec.label)}</p>
        <h2>${esc(sec.h2)}</h2>${sub}
        ${body}${'sources' in sec ? sourceNote(sec.sources, l) : ''}
      </div>
    </section>`
}

function hreflang(s: Solution): string {
  return [...LANGS.map((l) => `  <link rel="alternate" hreflang="${l}" href="${pageUrl(s, l)}" />`),
    `  <link rel="alternate" hreflang="x-default" href="${pageUrl(s, 'en')}" />`].join('\n')
}

function imageObject(x: StoryStep, l: Lang): Record<string, unknown> {
  const url = `${SITE}${storySrc(x, l)}`, { w, h } = jpgSize(storySrc(x, l))
  return {
    '@type': 'ImageObject', '@id': `${url}#image`, contentUrl: url, url,
    width: w, height: h, name: CLEAR_STORY[l].steps[x].alt, caption: CLEAR_STORY[l].steps[x].p, inLanguage: l,
    representativeOfPage: true,
    creator: { '@type': 'Organization', name: 'IFC Viewer Online', url: `${SITE}/` },
    creditText: IMAGE_CREDIT, copyrightNotice: IMAGE_COPYRIGHT,
    license: `${SITE}/terms/`, acquireLicensePage: `${SITE}/terms/`,
  }
}

const CSS = `${CORE_CSS}
    .flow { list-style: none; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 32px 48px; }
    .flow h3 { font-size: 18px; font-weight: 650; margin-bottom: 8px; }
    .flow p { font-size: 15px; color: var(--lc-text-2); }
    .tag { display: inline-block; font-size: 13px; font-weight: 600; color: var(--lc-text-2); border: 1px solid var(--lc-line); border-radius: 6px; padding: 1px 8px; margin-bottom: 10px; }
    .offer-box { margin-top: 20px; font-size: 16px; color: var(--lc-text-2); max-width: 720px; }
    .offer-box a { color: var(--lc-text); }
    .preview-note { border: 1px solid var(--lc-line); border-radius: 10px; background: var(--lc-panel); padding: 14px 18px; color: var(--lc-text-2); }
    ${storyCss('--lc-line', '--lc-text-2')}
    @media (max-width: 860px) { .flow { grid-template-columns: 1fr; } }
`

/** The page as the template writes it, before the shared chrome. */
export function renderRaw(s: Solution, l: Lang): string {
  const p = page(s, l), ui = COPY[l].ui
  const canonical = pageUrl(s, l)
  const hero = HERO[s], image = `${SITE}${storySrc(hero, l)}`, size = jpgSize(storySrc(hero, l))
  const app = appPath(l)
  const other = SOLUTIONS.find((x) => x !== s)!
  const posts = (Object.keys(POSTS) as (keyof typeof POSTS)[])
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', '@id': canonical, url: canonical, name: p.title, description: p.desc, inLanguage: l,
        isPartOf: { '@id': `${SITE}/` }, primaryImageOfPage: { '@id': `${image}#image` }, dateModified: LASTMOD },
      imageObject(hero, l),
      { '@type': 'FAQPage', mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: plain(a) } })) },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: ui.home, item: `${SITE}${app}` },
        { '@type': 'ListItem', position: 2, name: p.nav, item: canonical },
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
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <link rel="canonical" href="${canonical}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${canonical}" />
  <meta property="og:title" content="${esc(p.title)}" />
  <meta property="og:description" content="${esc(p.desc)}" />
  <meta property="og:site_name" content="IFC Viewer Online" />
  <meta property="og:locale" content="${OG_LOCALE[l]}" />
  <meta property="og:image" content="${image}" />
  <meta property="og:image:width" content="${size.w}" />
  <meta property="og:image:height" content="${size.h}" />
  <meta property="og:image:alt" content="${esc(CLEAR_STORY[l].steps[hero].alt)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(p.title)}" />
  <meta name="twitter:description" content="${esc(p.desc)}" />
  <meta name="twitter:image" content="${image}" />
${hreflang(s)}
  ${storyPreload(hero, l)}
  <link rel="icon" href="/favicon.ico" sizes="48x48" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
  <link rel="stylesheet" href="/fonts.css" />
  <script type="application/ld+json">
${json(ld)}
  </script>
  <style>${CSS}  </style>
</head>
<body>
  <header>
    <div class="container"><a href="${app}" class="nav-cta">IFC Viewer Online</a></div>
  </header>
  <main>
    <section class="hero">
      <div class="container">
        <p class="badge">${esc(p.kicker)}</p>
        <h1>${esc(p.h1[0])} <span>${esc(p.h1[1])}</span></h1>
        <p class="lead">${rich(p.lead, l, s)}</p>
        <div class="go">
          <a href="${ctaHref(s, l)}" class="btn" data-cta="solution_${s}">${esc(ctaText(s, l))}</a>
          <a href="${postPath(HERO_POST[s], l)}" class="alt">${esc(p.cta2)}</a>
        </div>
        ${offerBox(s, l)}
        ${heroFigure(hero, l)}
        <p class="note preview-note">${esc(p.note)}</p>
      </div>
    </section>

    <div class="container">${storySection(l, STORY[s])}</div>

${told(s, l).map((x) => section(x, s, l)).join('\n\n')}

    <section class="section">
      <div class="container">
        <p class="label">${esc(ui.faqLabel)}</p>
        <h2>${esc(ui.faqTitle)}</h2>
        <div class="faq">
${p.faq.map(([q, a]) => `          <div><h3>${esc(q)}</h3><p>${rich(a, l, s)}</p></div>`).join('\n')}
        </div>${sourceNote(p.faqSources, l)}
      </div>
    </section>

    <section class="section">
      <div class="container">
        <p class="label">${esc(ui.related)}</p>
        <ul class="related">
          <li><a href="${pagePath(other, l)}">${esc(page(other, l).nav)}</a></li>
          <li><a href="${offerPath(s, l)}">${esc(OFFER_COPY[l].pages[OFFER[s]].nav)}</a></li>
${posts.map((k) => `          <li><a href="${postPath(k, l)}">${esc(ui[k])}</a></li>`).join('\n')}
          <li><a href="${pricingPath(l)}">${esc(ui.pricing)}</a></li>
        </ul>
      </div>
    </section>

    <section class="bottom">
      <div class="container">
        <h2>${esc(p.bottom[0])}</h2>
        <p>${esc(p.bottom[1])}</p>
        <a href="${ctaHref(s, l)}" class="btn" data-cta="solution_${s}_bottom">${esc(ctaText(s, l))}</a>
      </div>
    </section>
  </main>
  <footer>
    <div class="container">
      <div class="links">
        <a href="${app}">${esc(ui.home)}</a>
${SOLUTIONS.map((x) => `        <a href="${pagePath(x, l)}">${esc(page(x, l).nav)}</a>`).join('\n')}
        <a href="${pricingPath(l)}">${esc(ui.pricing)}</a>
      </div>
      <p class="copy">IFC Viewer Online © 2026 · MIT</p>
    </div>
  </footer>
</body>
</html>
`
}

export function render(s: Solution, l: Lang): string {
  return applyChrome(renderRaw(s, l))
}

// ── sitemap.xml / llms.txt ────────────────────────────────────────────────────
export const SITEMAP_START = '  <!-- solution-landings:start (scripts/seo/generate-solution-landings.ts) -->'
export const SITEMAP_END = '  <!-- solution-landings:end -->'

export function sitemapBlock(): string {
  return SOLUTIONS.flatMap((s) => LANGS.map((l) => `  <url>
    <loc>${pageUrl(s, l)}</loc>
    <lastmod>${LASTMOD}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>${l === 'en' ? '0.9' : '0.8'}</priority>
${LANGS.map((x) => `    <xhtml:link rel="alternate" hreflang="${x}" href="${pageUrl(s, x)}" />`).join('\n')}
    <xhtml:link rel="alternate" hreflang="x-default" href="${pageUrl(s, 'en')}" />
${shots(s, l).map((x) => `    <image:image><image:loc>${x}</image:loc></image:image>`).join('\n')}
  </url>`)).join('\n')
}

export function updateSitemap(xml: string): string {
  const x = xml.replace(/\r\n/g, '\n')
  const a = x.indexOf(SITEMAP_START), b = x.indexOf(SITEMAP_END)
  const out = a >= 0 && b > a ? x.slice(0, a).replace(/[ \t]*$/, '') + x.slice(b + SITEMAP_END.length).replace(/^\n/, '') : x
  // Before the core landings' block, which that generator always moves to the end.
  const block = `${SITEMAP_START}\n${sitemapBlock()}\n${SITEMAP_END}\n`
  const core = out.indexOf('  <!-- core-landings:start')
  return core >= 0 ? out.slice(0, core) + block + out.slice(core) : out.replace('</urlset>', `${block}</urlset>`)
}

const LLMS_START = '<!-- solution-landings:start -->', LLMS_END = '<!-- solution-landings:end -->'
export function updateLlms(text: string): string {
  const lines = SOLUTIONS.map((s) => `- ${page(s, 'en').nav} (EN, + 9 languages): ${pageUrl(s, 'en')}`).join('\n')
  const block = `${LLMS_START}\n${lines}\n${LLMS_END}`
  const a = text.indexOf(LLMS_START), b = text.indexOf(LLMS_END)
  if (a >= 0 && b > a) return text.slice(0, a) + block + text.slice(b + LLMS_END.length)
  return text.replace(/## Related pages\r?\n/, (m) => `${m}\n${block}\n`)
}

function writeRights(): number {
  const dir = join(PUBLIC, 'screens/clear')
  let n = 0
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.jpg'))) {
    const p = join(dir, f)
    writeFileSync(p, withRights(readFileSync(p), {
      creator: 'IFC Viewer Online', credit: IMAGE_CREDIT, copyright: IMAGE_COPYRIGHT,
      webStatement: `${SITE}/terms/`, licensorUrl: `${SITE}/terms/`,
      description: `IFC Viewer Online workspace preview with sample data: ${f.replace(/\.jpg$/, '').replace(/-/g, ' ')}`, sourceType: 'screenCapture',
    }))
    n++
  }
  return n
}

function main(): void {
  const images = process.argv.includes('--rights') ? writeRights() : 0
  let pages = 0
  for (const s of SOLUTIONS) for (const l of LANGS) {
    const out = join(PUBLIC, SLUGS[s][l], 'index.html')
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, render(s, l))
    pages++
  }
  const sm = join(PUBLIC, 'sitemap.xml')
  writeFileSync(sm, updateSitemap(readFileSync(sm, 'utf8')))
  const ll = join(PUBLIC, 'llms.txt')
  writeFileSync(ll, updateLlms(readFileSync(ll, 'utf8')))
  console.log(`solution-landings: ${pages} pages, ${images} images tagged`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
