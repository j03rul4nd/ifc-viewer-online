// ── What a crawler is told about the home page's pictures ────────────────────
//
// The home is a client-rendered page: its <img> tags exist only after the app
// has run. Google renders it, but the image index, Bing and every link preview
// read the HTML as served. So each home (EN and the nine language shells) also
// states its pictures statically, from the same list the page renders
// (src/components/landing/home-showcase.ts):
//
//   • <figure>s in the static text, with the alt text in the page's language
//   • ImageObject JSON-LD with creator, credit and licence (what Google Images
//     shows under "Licensable", and the same thing the files' own IPTC says)
//   • <image:image> entries in the sitemap
//   • a preload for the first picture, which is the page's largest paint
//
// EN is written into dist/index.html by the LAST build plugin (vite.config):
// the blog, fix and legal generators use that file as their template, and none
// of this belongs on their pages.

import {
  HERO_IMAGE, HOME_IMAGE_DIR, SHOT_IMAGES, SHOT_ORDER, SHOWCASE_COPY, imageIn, type HomeImage, type ShotId,
} from '../../src/components/landing/home-showcase'
import { homeLang } from '../../src/components/landing/home-copy'
import { clip } from '../../src/components/landing/home-film'

const SITE = (process.env.VITE_SITE_URL || 'https://www.ifcvieweronline.eu').replace(/\/$/, '')

const CREDIT = 'IFC Viewer Online · map data © OpenStreetMap contributors'
const COPYRIGHT = '© 2026 IFC Viewer Online · map data © OpenStreetMap contributors (ODbL)'

export interface HomePicture {
  /** Absolute URL of the .jpg — the one that is indexed. */
  url: string
  width: number
  height: number
  alt: string
  /** The visible text next to it on the page. */
  caption: string
  image: HomeImage
}

/** The home's pictures in page order, described in `lang`. */
export function homePictures(lang: string): HomePicture[] {
  const c = SHOWCASE_COPY[homeLang(lang)]
  const of = (image: HomeImage, alt: string, caption: string): HomePicture => ({
    url: `${SITE}/${HOME_IMAGE_DIR}${image.file}.jpg`, width: image.width, height: image.height, alt, caption, image,
  })
  return [
    of(HERO_IMAGE, c.heroAlt, c.heroCaption),
    ...SHOT_ORDER.map((id) => of(imageIn(SHOT_IMAGES[id], homeLang(lang)), c.shots[id].alt, `${c.shots[id].title}. ${c.shots[id].body}`)),
  ]
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** The first picture with its caption, under the static h1. */
export function heroFigure(lang: string): string {
  const [p] = homePictures(lang)
  return `<figure><img src="${p.url}" alt="${esc(p.alt)}" width="${p.width}" height="${p.height}" loading="lazy" /><figcaption>${esc(p.caption)}</figcaption></figure>`
}

/** A capture inside its own section (home-story-html.ts, home-open-html.ts); the words about it are beside it. */
export function shotFigure(lang: string, id: ShotId): string {
  const p = homePictures(lang)[1 + SHOT_ORDER.indexOf(id)]
  // The .jpg is for whoever reads the HTML; a browser takes the .webp files the page shows a moment later.
  const at = (suffix: string) => `/${HOME_IMAGE_DIR}${p.image.file}-${suffix}.webp`
  const phone = p.image.phone ? `<source media="(max-width: 639px)" type="image/webp" srcset="${at('phone')}">` : ''
  const set = p.image.webp.map((w) => `${at(String(w))} ${w}w`).join(', ')
  return `<figure><picture>${phone}<source type="image/webp" srcset="${set}" sizes="(max-width: 767px) 100vw, 600px"><img src="${p.url}" alt="${esc(p.alt)}" width="${p.width}" height="${p.height}" loading="lazy" /></picture></figure>`
}

/** schema.org ImageObject nodes; the first is the page's primary image. */
export function imageObjects(lang: string): Array<Record<string, unknown>> {
  return homePictures(lang).map((p, i) => ({
    '@type': 'ImageObject',
    '@id': `${p.url}#image`,
    contentUrl: p.url,
    url: p.url,
    width: p.width,
    height: p.height,
    name: p.alt,
    caption: p.caption,
    inLanguage: homeLang(lang),
    ...(i === 0 ? { representativeOfPage: true } : {}),
    creator: { '@type': 'Organization', name: 'IFC Viewer Online', url: `${SITE}/` },
    creditText: CREDIT,
    copyrightNotice: COPYRIGHT,
    license: `${SITE}/terms/`,
    acquireLicensePage: `${SITE}/terms/`,
  }))
}

/** `<image:image>` lines for the home's <url> entry in the sitemap. */
export function sitemapImages(lang: string): string {
  return homePictures(lang).map((p) => `    <image:image><image:loc>${p.url}</image:loc></image:image>`).join('\n')
}

/** Preloads for the first picture: the upright film's still under 640 px, the window above. */
export function heroPreloads(base = '/', lang = 'en'): string {
  const dir = `${base}${HOME_IMAGE_DIR}`
  const set = HERO_IMAGE.webp.map((w) => `${dir}${HERO_IMAGE.file}-${w}.webp ${w}w`).join(', ')
  return [
    `<link rel="preload" as="image" type="image/webp" href="${base}${clip('cover-tall', homeLang(lang)).poster.slice(1)}" media="(max-width: 639px)" fetchpriority="high" />`,
    `<link rel="preload" as="image" type="image/webp" imagesrcset="${set}" imagesizes="(max-width: 1240px) 100vw, 1200px" media="(min-width: 640px)" fetchpriority="high" />`,
  ].join('\n    ')
}

/** Escape < > & in JSON so it is safe inside a <script> tag. */
function jsonEsc(s: string): string {
  return s.replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
}

const MARK = '<!-- home-images -->'

/**
 * Add the English home's pictures to dist/index.html: preload and JSON-LD in
 * the head, the first one in a <noscript>. Idempotent.
 */
export function injectHomeImages(html: string, base = '/'): string {
  if (html.includes(MARK)) return html
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': `${SITE}/#webpage`,
    url: `${SITE}/`,
    inLanguage: 'en',
    primaryImageOfPage: { '@id': `${homePictures('en')[0].url}#image` },
    image: imageObjects('en'),
  }
  const head = `    ${MARK}\n    ${heroPreloads(base)}\n    <script type="application/ld+json">${jsonEsc(JSON.stringify(ld))}</script>\n  </head>`
  const body = `<noscript>\n${heroFigure('en')}\n</noscript>\n</body>`
  return html.replace('</head>', head).replace('</body>', body)
}

/** Add `<image:image>` entries to the home `<url>` blocks of a sitemap. Idempotent. */
export function addHomeImagesToSitemap(xml: string, langs: readonly string[]): string {
  let out = xml
  for (const lang of langs) {
    const loc = `<loc>${SITE}${lang === 'en' ? '/' : `/${lang}/`}</loc>`
    const at = out.indexOf(loc)
    if (at < 0) continue
    const end = out.indexOf('</url>', at)
    if (end < 0 || out.slice(at, end).includes('<image:image>')) continue
    out = `${out.slice(0, end)}${sitemapImages(lang).replace(/^ {4}/, '  ')}\n  ${out.slice(end)}`
  }
  if (!out.includes('xmlns:image=')) {
    out = out.replace('<urlset ', '<urlset xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" ')
  }
  return out
}
