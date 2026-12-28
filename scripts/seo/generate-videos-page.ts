// ─── /videos/ ×10: every launch clip on one page ─────────────────────────────
// The film on top, then one figure per clip in public/media/launch/manifest.json:
// title (from the manifest), length, one line saying what it shows, a link to
// the landing or guide that explains it and the vertical cut for social media.
// Copy, order and links: src/lib/videos/videos-page.ts (shared with the home).
// A new clip in the manifest appears here after regenerating.
//
// Every <video> is preload="none" with a poster; only the film's poster loads
// eagerly. Usage: npx tsx scripts/seo/generate-videos-page.ts (npm run seo:videos)

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { applyChrome } from './landing-chrome'
import { CSS as CORE_CSS } from './generate-core-landings'
import {
  FEATURED, MANIFEST_DATE, SOON, VIDEOS_COPY, VIDEO_LANGS, allClips, clipHref, clipLine, isNewScreen, mbLabel, secsLabel, shapeOf, videosPath,
  type VideoClip, type VideoLang,
} from '../../src/lib/videos/videos-page'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const PUBLIC = join(ROOT, 'public')
export const SITE = 'https://www.ifcvieweronline.eu'
export const LASTMOD = MANIFEST_DATE
export const LANGS = VIDEO_LANGS
const OG_LOCALE: Record<VideoLang, string> = { en: 'en_US', es: 'es_ES', de: 'de_DE', fr: 'fr_FR', pt: 'pt_PT', it: 'it_IT', ca: 'ca_ES', zh: 'zh_CN', ja: 'ja_JP', th: 'th_TH' }

const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const json = (v: unknown) => JSON.stringify(v, null, 2).replace(/</g, '\\u003c')
const appPath = (l: VideoLang) => (l === 'en' ? '/' : `/${l}/`)
export const pageUrl = (l: VideoLang): string => `${SITE}${videosPath(l)}`
const isoDuration = (s: number) => `PT${Math.round(s)}S`

function hreflang(): string {
  return [...LANGS.map((l) => `  <link rel="alternate" hreflang="${l}" href="${pageUrl(l)}" />`),
    `  <link rel="alternate" hreflang="x-default" href="${pageUrl('en')}" />`].join('\n')
}

const CSS = `${CORE_CSS}
    .film { margin-top: 32px; }
    .clips { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 40px 28px; }
    .vid video { display: block; width: 100%; height: auto; aspect-ratio: 16 / 9; border-radius: var(--r-media); border: 1px solid var(--lc-line); background: var(--lc-panel); }
    .vid h3 { font-size: 17px; font-weight: 650; line-height: 1.3; margin: 14px 0 4px; }
    .vid h2 { margin: 18px 0 6px; max-width: none; }
    .vid .len { font-weight: 400; color: var(--lc-text-3); font-size: 14px; margin-left: 6px; }
    .vid p { font-size: 15px; color: var(--lc-text-2); max-width: 720px; }
    .vid .more { display: flex; flex-wrap: wrap; gap: 6px 20px; margin-top: 8px; font-size: 15px; }
    .vid .more a + a { color: var(--lc-text-2); }
    @media (max-width: 760px) { .clips { grid-template-columns: 1fr; gap: 36px; } }
`

function videoTag(c: VideoClip, label: string): string {
  const v = c.landscape
  return `<video controls playsinline preload="none" width="${v.width}" height="${v.height}" poster="${v.poster}" aria-label="${esc(label)}">
            <source src="${v.src}" type="video/mp4" />
          </video>`
}

function links(c: VideoClip, l: VideoLang): string {
  const t = VIDEOS_COPY[l]
  const vert = c.vertical
    ? `\n            <a href="${c.vertical.src}" download data-cut="vertical">${esc(t.vertical.replace('{shape}', shapeOf(c.vertical)).replace('{mb}', mbLabel(c.vertical.bytes)))}</a>`
    : ''
  return `<p class="more">
            <a href="${clipHref(c.id, l)}">${esc(t.more)}</a>${vert}
          </p>`
}

function figure(c: VideoClip, l: VideoLang, featured: boolean): string {
  const h = featured ? 'h2' : 'h3'
  return `<figure class="vid${featured ? ' film' : ''}" id="${esc(c.id)}" data-clip="${esc(c.id)}">
          ${videoTag(c, c.title)}
          <figcaption>
            <${h}>${esc(c.title)}<span class="len">${esc(secsLabel(c.landscape.duration, l))}</span></${h}>
            <p>${esc(clipLine(c.id, l))}${isNewScreen(c.id) ? ` ${esc(SOON[l])}` : ''}</p>
            ${links(c, l)}
          </figcaption>
        </figure>`
}

/** The page as the template writes it, before the shared chrome. */
export function renderRaw(l: VideoLang): string {
  const t = VIDEOS_COPY[l]
  const clips = allClips(l)
  const film = clips.find((c) => c.id === FEATURED) ?? clips[0]
  const rest = clips.filter((c) => c !== film)
  const canonical = pageUrl(l)
  const app = appPath(l)
  const img = `${SITE}${film.landscape.poster}`
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'CollectionPage', '@id': canonical, url: canonical, name: t.title, description: t.desc, inLanguage: l,
        isPartOf: { '@id': `${SITE}/` }, dateModified: LASTMOD,
        hasPart: clips.map((c) => ({ '@id': `${canonical}#${c.id}` })) },
      ...clips.map((c) => ({
        '@type': 'VideoObject', '@id': `${canonical}#${c.id}`, name: c.title, description: clipLine(c.id, l),
        thumbnailUrl: `${SITE}${c.landscape.poster}`, contentUrl: `${SITE}${c.landscape.src}`, uploadDate: c.landscape.date,
        duration: isoDuration(c.landscape.duration), inLanguage: c.landscape.lang, width: c.landscape.width, height: c.landscape.height,
      })),
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: t.home, item: `${SITE}${app}` },
        { '@type': 'ListItem', position: 2, name: t.nav, item: canonical },
      ] },
    ],
  }

  return `<!doctype html>
<html lang="${l}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(t.title)}</title>
  <meta name="description" content="${esc(t.desc)}" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-video-preview:-1" />
  <link rel="canonical" href="${canonical}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${canonical}" />
  <meta property="og:title" content="${esc(t.title)}" />
  <meta property="og:description" content="${esc(t.desc)}" />
  <meta property="og:site_name" content="IFC Viewer Online" />
  <meta property="og:locale" content="${OG_LOCALE[l]}" />
  <meta property="og:image" content="${img}" />
  <meta property="og:image:width" content="${film.landscape.width}" />
  <meta property="og:image:height" content="${film.landscape.height}" />
  <meta property="og:image:alt" content="${esc(film.title)}" />
  <meta property="og:video" content="${SITE}${film.landscape.src}" />
  <meta property="og:video:type" content="video/mp4" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(t.title)}" />
  <meta name="twitter:description" content="${esc(t.desc)}" />
  <meta name="twitter:image" content="${img}" />
${hreflang()}
  <link rel="preload" as="image" href="${film.landscape.poster}" fetchpriority="high" />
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
        <p class="badge">${esc(t.kicker)}</p>
        <h1>${esc(t.h1)}</h1>
        <p class="lead">${esc(t.lead)}</p>
        ${figure(film, l, true)}
      </div>
    </section>

    <section class="section">
      <div class="container">
        <h2>${esc(t.allH)}</h2>
        <p class="sub">${esc(t.allSub)}</p>
        <div class="clips">
        ${rest.map((c) => figure(c, l, false)).join('\n        ')}
        </div>
      </div>
    </section>

    <section class="bottom">
      <div class="container">
        <h2>${esc(t.bottomH)}</h2>
        <p>${esc(t.bottomP)}</p>
        <a href="${app}" class="btn">${esc(t.cta)}</a>
      </div>
    </section>
  </main>
  <footer>
    <div class="container">
      <div class="links">
        <a href="${app}">${esc(t.home)}</a>
${LANGS.filter((x) => x !== l).map((x) => `        <a href="${videosPath(x)}" hreflang="${x}" lang="${x}">${x.toUpperCase()}</a>`).join('\n')}
      </div>
      <p class="copy">IFC Viewer Online © 2026 · MIT</p>
    </div>
  </footer>
</body>
</html>
`
}

export function render(l: VideoLang): string {
  return applyChrome(renderRaw(l))
}

// ── sitemap.xml / llms.txt ────────────────────────────────────────────────────
export const SITEMAP_START = '  <!-- videos-page:start (scripts/seo/generate-videos-page.ts) -->'
export const SITEMAP_END = '  <!-- videos-page:end -->'

export function sitemapBlock(): string {
  return LANGS.map((l) => `  <url>
    <loc>${pageUrl(l)}</loc>
    <lastmod>${LASTMOD}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>${l === 'en' ? '0.7' : '0.6'}</priority>
${LANGS.map((x) => `    <xhtml:link rel="alternate" hreflang="${x}" href="${pageUrl(x)}" />`).join('\n')}
    <xhtml:link rel="alternate" hreflang="x-default" href="${pageUrl('en')}" />
  </url>`).join('\n')
}

export function updateSitemap(xml: string): string {
  const x = xml.replace(/\r\n/g, '\n')
  const a = x.indexOf(SITEMAP_START), b = x.indexOf(SITEMAP_END)
  const out = a >= 0 && b > a ? x.slice(0, a).replace(/[ \t]*$/, '') + x.slice(b + SITEMAP_END.length).replace(/^\n/, '') : x
  const block = `${SITEMAP_START}\n${sitemapBlock()}\n${SITEMAP_END}\n`
  // Before the core landings' block, which that generator always moves to the end.
  const core = out.indexOf('  <!-- core-landings:start')
  return core >= 0 ? out.slice(0, core) + block + out.slice(core) : out.replace('</urlset>', `${block}</urlset>`)
}

const LLMS_START = '<!-- videos-page:start -->', LLMS_END = '<!-- videos-page:end -->'
export function updateLlms(text: string): string {
  const block = `${LLMS_START}\n- ${VIDEOS_COPY.en.nav} (EN, + 9 languages): ${pageUrl('en')}\n${LLMS_END}`
  const a = text.indexOf(LLMS_START), b = text.indexOf(LLMS_END)
  if (a >= 0 && b > a) return text.slice(0, a) + block + text.slice(b + LLMS_END.length)
  return text.replace(/## Related pages\r?\n/, (m) => `${m}\n${block}\n`)
}

function main(): void {
  for (const l of LANGS) {
    const out = join(PUBLIC, videosPath(l), 'index.html')
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, render(l))
  }
  const sm = join(PUBLIC, 'sitemap.xml')
  writeFileSync(sm, updateSitemap(readFileSync(sm, 'utf8')))
  const ll = join(PUBLIC, 'llms.txt')
  writeFileSync(ll, updateLlms(readFileSync(ll, 'utf8')))
  console.log(`videos-page: ${LANGS.length} pages`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
