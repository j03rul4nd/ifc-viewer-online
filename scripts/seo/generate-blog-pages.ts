// ── Programmatic static shells for blog pages ─────────────────────────────────
//
// Generates one index.html per blog post + one for the blog index at:
//   dist/blog/index.html                  → /blog/
//   dist/blog/<slug>/index.html           → /blog/<slug>/
//
// Each file is a copy of dist/index.html (the full SPA shell) with its
// <title>, description, canonical, Open Graph, Twitter Card, and JSON-LD
// meta tags replaced to match the specific page. This serves two purposes:
//
//   1. GitHub Pages SPA routing — GH Pages serves index.html only from the root.
//      Without these files, visiting /blog/ directly would 404. With them, GitHub
//      Pages finds dist/blog/index.html and serves the correct shell.
//
//   2. SEO — Crawlers and social-share scrapers that don't execute JavaScript
//      still read the <head> section. Each page gets the right title/description
//      and a BlogPosting/Blog JSON-LD schema entry for Google rich snippets.
//
// The SPA reads window.location.pathname on mount and shows the correct route.
// No server-side rendering is needed — Vite's absolute asset URLs (/assets/*.js)
// work correctly from any subdirectory depth.
//
// Invoked from vite.config.ts (closeBundle) after generateRuleFixPages().

import { BLOG_TOOLS, toolById, toolCopy, toolHref } from '../../src/lib/blog-tools'
import { foundationalPosts, lastTouched, topicsFor, whatsNew, type Topic } from '../../src/lib/blog-topics'
import { slugify as slugifyHeading } from '../../src/lib/blog-related'
import { articleToolsCopy } from '../../src/lib/article-tools-copy'
import { markdownPath, markdownUrl, postMarkdown } from '../../src/lib/blog-markdown'
import { cardImage, tileTerm } from '../../src/lib/blog-landing'
import { STATIC_ID } from '../../src/lib/static-article'
import { readerAssets, withAssets } from './reader-assets'
import { validatorLabel, validatorPath } from '../../src/lib/localized-landings'
import path    from 'path'
import { fileURLToPath } from 'url'
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'fs'
import {
  type BlogPost,
  type ContentBlock,
  type RichText,
} from '../../src/lib/blog-posts'
// Every language, the lazily-loaded zh/ja/th packs included: the build needs them all.
import { articleData, articleTag, blogCard, cardsPath } from '../../src/lib/blog-card'
import { EVERY_BLOG_POST } from '../../src/lib/blog-i18n'
import { filterBlogPosts, getBlogHubCopy, sortBlogPosts } from '../../src/lib/blog-hub'
import { editorialCopy } from '../../src/lib/blog-editorial-copy'
import { featureDemoCopy, featureDemoLinks } from '../../src/lib/blog-feature-demo-copy'
import { bimoCopy } from '../../src/components/mascot/bimo-copy'
import { serpWidth } from '../../src/lib/serp-width'
import { HERO_SIZES, hasHeroPicture, heroSources, postCard, postHero, shotSrc } from '../../src/lib/blog-hero'
import { localizedMediaSrc, localizedSrc } from '../../src/lib/blog-image-lang'
import { withRights, type DigitalSourceType, type ImageRights } from './image-metadata'
import { explainerCss, explainerFigure } from '../iso/figure'
import { standaloneTokens } from '../iso/palette'
import type { SceneId } from '../iso/scenes'

const SITE = (process.env.VITE_SITE_URL || 'https://www.ifcvieweronline.eu').replace(/\/$/, '')
const OG_IMAGE = `${SITE}/og-image.png`

/**
 * The publisher of every article is the product, not a person: Google reads
 * `publisher` as the organisation behind the site and expects its logo.
 * Authorship stays with the byline on each post.
 */
const PUBLISHER = {
  '@type': 'Organization',
  '@id': `${SITE}/#organization`,
  name: 'IFC Viewer Online',
  url: `${SITE}/`,
  logo: { '@type': 'ImageObject', url: `${SITE}/brand/logo.svg` },
  founder: { '@type': 'Person', name: 'Joel Benitez', url: 'https://github.com/j03rul4nd' },
}

/**
 * Structured-data dates carry a time and a timezone. Posts store plain
 * `YYYY-MM-DD`; Google's Rich Results test flags that as incomplete, so the
 * date is pinned to midnight UTC — the day stays the one the author wrote.
 */
function isoDateTime(date: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T00:00:00+00:00` : date
}

function breadcrumbLd(items: Array<{ name: string; url: string }>): Record<string, unknown> {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.name, item: item.url })),
  }
}

// Map lang → { prefix in URL, blog title, blog description }.
//
// The post LIST is not part of this table on purpose. Posts are grouped by their
// own `lang` field (see postsFor below), never by which exported array they
// happen to sit in — English posts were once appended to BLOG_POSTS_FR, which
// silently published their shells at /fr/blog/<slug>/ with a French canonical
// while the SPA served them in English. Grouping by the post's own language
// makes that class of mistake impossible to repeat.
export const LANG_CONFIG: Record<string, {
  prefix: string
  blogTitle: string
  blogDesc: string
}> = {
  en: {
    prefix: '',
    blogTitle: 'BIM & IFC Blog — Practical Guides for BIM Coordinators',
    blogDesc: 'Practical guides for BIM coordinators: how to fix IFC validation errors, improve IFC Health Scores, and deliver clean models to the CDE.',
  },
  es: {
    prefix: 'es/',
    blogTitle: 'Blog BIM e IFC — Guías prácticas para coordinadores BIM',
    blogDesc: 'Guías prácticas para coordinadores BIM: cómo corregir errores de validación IFC, mejorar el Health Score y entregar modelos limpios al ECD.',
  },
  de: {
    prefix: 'de/',
    blogTitle: 'BIM & IFC Blog — Praxisanleitungen für BIM-Koordinatoren',
    blogDesc: 'Praxisanleitungen für BIM-Koordinatoren: IFC-Validierungsfehler beheben, Health Scores verbessern und saubere Modelle ans CDE liefern.',
  },
  fr: {
    prefix: 'fr/',
    blogTitle: 'Blog BIM & IFC — Guides pratiques pour coordinateurs BIM',
    blogDesc: 'Guides pratiques pour coordinateurs BIM : corriger les erreurs de validation IFC, améliorer le Health Score et livrer des modèles propres à la GED.',
  },
  pt: {
    prefix: 'pt/',
    blogTitle: 'Blog de BIM e IFC — Guias práticos para coordenadores BIM',
    blogDesc: 'Guias práticos para coordenadores BIM: como corrigir erros de validação IFC, melhorar o Health Score e entregar modelos limpos ao CDE.',
  },
  it: {
    prefix: 'it/',
    blogTitle: 'Blog BIM e IFC — Guide pratiche per BIM coordinator',
    blogDesc: 'Guide pratiche per BIM coordinator: come correggere gli errori di validazione IFC, migliorare l’Health Score e consegnare modelli puliti al CDE.',
  },
  ca: {
    prefix: 'ca/',
    blogTitle: 'Blog BIM i IFC — Guies pràctiques per a coordinadors BIM',
    blogDesc: 'Guies pràctiques per a coordinadors BIM: com corregir errors de validació IFC, millorar l’Health Score i lliurar models nets al CDE.',
  },
  zh: {
    prefix: 'zh/',
    blogTitle: 'BIM 与 IFC 博客——BIM 协调员实用指南',
    blogDesc: '面向 BIM 协调员的实用指南：修复 IFC 验证错误、提高 Health Score，并向 CDE 交付干净的模型。',
  },
  ja: {
    prefix: 'ja/',
    blogTitle: 'BIM・IFCブログ｜BIMコーディネーターの実践ガイド',
    blogDesc: 'BIMコーディネーター向けの実践ガイド。IFCの検証エラーの直し方、Health Scoreの改善、CDEへのクリーンなモデル納品を解説します。',
  },
  th: {
    prefix: 'th/',
    blogTitle: 'บล็อก BIM และ IFC — คู่มือสำหรับผู้ประสานงาน BIM',
    blogDesc: 'คู่มือเชิงปฏิบัติสำหรับผู้ประสานงาน BIM: แก้ข้อผิดพลาดจากการตรวจสอบ IFC ปรับปรุง Health Score และส่งมอบโมเดลที่เรียบร้อยเข้าสู่ CDE',
  },
}

/**
 * Posts belonging to a language, by their own `lang` field (default 'en') —
 * the same rule `getBlogPostsByLang` applies at runtime, so the static shells
 * and the SPA can never disagree about which URL a post lives at.
 */
export function allPostsFor(lang: string): BlogPost[] {
  return EVERY_BLOG_POST.filter(p => (p.lang ?? 'en') === lang)
}

/**
 * The posts of a language that are listed: blog index, topic hubs, sitemap,
 * llms.txt. Unlisted posts (`unlisted: true`) still get their own page — with
 * noindex — but appear in none of these.
 */
export function postsFor(lang: string): BlogPost[] {
  return allPostsFor(lang).filter(p => !p.unlisted)
}

/** The language a URL prefix belongs to ('' → en, 'ja/' → ja). */
function langOf(prefix: string): string {
  return prefix.replace('/', '') || 'en'
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/** HTML-escape a string for use inside attribute values or text content. */
function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** Escape < > & in JSON so they're safe inside <script> tags. */
function jsonEsc(s: string): string {
  return s.replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
}

// ── Meta replacement ──────────────────────────────────────────────────────────

interface PageMeta {
  /** Language of the page, for <html lang> — it picks CJK glyph shapes and the screen-reader voice. */
  lang: string
  title: string
  description: string
  canonical: string
  jsonLd: Record<string, unknown>
  image?: string
  imageAlt?: string
  /** Pixel size of `image`; without it the template's og:image size is dropped, not kept. */
  imageWidth?: number
  imageHeight?: number
  /** The hero's responsive set, so the preload fetches the file the page draws. */
  imageSrcSet?: string
  /** False when the page draws no hero (an article without a real heroImage). */
  preloadImage?: boolean
  alternates?: Array<{ lang: string; href: string }>
  ogType?: 'website' | 'article'
  bodyFallback?: string
  /** The article as data, for the blog's script (blog-card.ts). */
  data?: string
  publishedTime?: string
  modifiedTime?: string
  /** Keep the page out of search results (unlisted posts). */
  noindex?: boolean
  /** The same page as Markdown, for AI assistants. */
  markdown?: string
  section?: string
}

/**
 * Take the dist/index.html template and swap out all page-specific head tags.
 * All Vite asset URLs in the template are absolute (prefixed with the build
 * base), so the resulting HTML works correctly at any URL depth.
 */
const OG_LOCALE: Record<string, string> = {
  en: 'en_US', es: 'es_ES', de: 'de_DE', fr: 'fr_FR', pt: 'pt_PT', it: 'it_IT', ca: 'ca_ES', zh: 'zh_CN', ja: 'ja_JP', th: 'th_TH',
}

function tweakHtml(template: string, meta: PageMeta): string {
  let html = template

  html = html.replace(/(<html\b[^>]*?\blang=")[^"]*(")/, `$1${esc(meta.lang)}$2`)

  html = html.replace(
    /(<meta\s+name="robots"\s+content=")[^"]*(")/,
    meta.noindex ? '$1noindex, follow$2' : '$1index, follow, max-image-preview:large, max-snippet:-1$2',
  )

  // 1. <title>
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(meta.title)}</title>`)

  // 2. meta description
  html = html.replace(
    /(<meta\s+name="description"\s+content=")[^"]*(")/,
    `$1${esc(meta.description)}$2`,
  )

  // 3. canonical link
  html = html.replace(
    /(<link\s+rel="canonical"\s+href=")[^"]*(")/,
    `$1${esc(meta.canonical)}$2`,
  )

  // 4. Open Graph
  html = html.replace(/(<meta\s+property="og:title"\s+content=")[^"]*(")/,       `$1${esc(meta.title)}$2`)
  html = html.replace(/(<meta\s+property="og:description"\s+content=")[^"]*(")/,  `$1${esc(meta.description)}$2`)
  html = html.replace(/(<meta\s+property="og:url"\s+content=")[^"]*(")/,          `$1${esc(meta.canonical)}$2`)
  html = html.replace(/(<meta\s+property="og:type"\s+content=")[^"]*(")/,         `$1${meta.ogType ?? 'website'}$2`)

  html = html.replace(/(<meta\s+property="og:locale"\s+content=")[^"]*(")/, `$1${OG_LOCALE[meta.lang] ?? 'en_US'}$2`)

  // 5. Twitter Card
  html = html.replace(/(<meta\s+name="twitter:title"\s+content=")[^"]*(")/,       `$1${esc(meta.title)}$2`)
  html = html.replace(/(<meta\s+name="twitter:description"\s+content=")[^"]*(")/,  `$1${esc(meta.description)}$2`)

  const preferredImage = meta.image ?? OG_IMAGE
  html = html.replace(/(<meta\s+property="og:image"\s+content=")[^"]*(")/, `$1${esc(preferredImage)}$2`)
  // The template's og:image size describes the home's 1200×630 card. Keep it
  // only when the page still uses that image; otherwise state the real size or
  // none — a wrong size makes previews crop the wrong way.
  const imageSize = meta.imageWidth && meta.imageHeight
    ? { width: meta.imageWidth, height: meta.imageHeight }
    : preferredImage === OG_IMAGE ? { width: 1200, height: 630 } : null
  html = html.replace(/\s*<meta\s+property="og:image:(?:width|height)"\s+content="[^"]*"\s*\/?>/g, '')
  if (imageSize) {
    html = html.replace(/(<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>)/,
      `$1\n    <meta property="og:image:width" content="${imageSize.width}" />\n    <meta property="og:image:height" content="${imageSize.height}" />`)
  }
  // The home's image alts are written for the home's image; each page states its own below.
  html = html.replace(/\s*<meta\s+(?:property="og:image:alt"|name="twitter:image:alt")\s+content="[^"]*"\s*\/?>/g, '')
  if (/<meta\s+name="twitter:image"/.test(html)) {
    html = html.replace(/(<meta\s+name="twitter:image"\s+content=")[^"]*(")/, `$1${esc(preferredImage)}$2`)
  } else {
    html = html.replace('</head>', `  <meta name="twitter:image" content="${esc(preferredImage)}" />\n</head>`)
  }

  // 6. Remove the root hreflang alternates (they'd point to the wrong URL).
  //    Each blog page carries its own cluster (the post's translations), below.
  html = html.replace(/<link\s+rel="alternate"\s+hreflang="[^"]*"\s+href="[^"]*"\s*\/>\s*/g, '')

  // 6b. Drop the home page's JSON-LD. The template is the app's index.html,
  //     whose WebApplication and FAQPage describe the landing — on a blog page
  //     that FAQ isn't visible, and on a post with its own FAQ it made two
  //     conflicting FAQPage blocks. Each page brings its own structured data.
  html = html.replace(/\s*<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/gi, '')

  // 7. Inject blog-specific hreflang + og:image:alt + twitter:image:alt + JSON-LD
  const alternates = meta.alternates?.length
    ? meta.alternates
    : [{ lang: 'en', href: meta.canonical }, { lang: 'x-default', href: meta.canonical }]
  const hreflang = alternates
    .map((alternate) => `<link rel="alternate" hreflang="${esc(alternate.lang)}" href="${esc(alternate.href)}" />`)
    .join('\n  ')

  // og:image:alt derived from title — improves accessibility and social-share clarity
  const imageAlt   = meta.imageAlt ?? meta.title
  const ogAlt      = `<meta property="og:image:alt"  content="${esc(imageAlt)}" />`
  const twitterAlt = `<meta name="twitter:image:alt" content="${esc(imageAlt)}" />`

  const jsonLd = `<script type="application/ld+json">${jsonEsc(JSON.stringify(meta.jsonLd))}</script>`
  const articleMeta = meta.ogType === 'article'
    ? [
        meta.publishedTime ? `<meta property="article:published_time" content="${esc(meta.publishedTime)}" />` : '',
        meta.modifiedTime ? `<meta property="article:modified_time" content="${esc(meta.modifiedTime)}" />` : '',
        meta.section ? `<meta property="article:section" content="${esc(meta.section)}" />` : '',
        meta.markdown ? `<link rel="alternate" type="text/markdown" href="${esc(meta.markdown)}" />` : '',
      ].filter(Boolean).join('\n  ')
    : ''
  const imagePreload = preferredImage !== OG_IMAGE && meta.preloadImage !== false
    ? `<link rel="preload" as="image" href="${esc(preferredImage)}"${meta.imageSrcSet ? ` imagesrcset="${esc(meta.imageSrcSet)}" imagesizes="${HERO_SIZES}"` : ''} fetchpriority="high" />`
    : ''

  // The cards of the language, asked for before the script that wants them has loaded.
  const cards = `<link rel="preload" as="fetch" crossorigin href="${process.env.BASE_PATH || '/'}${cardsPath(meta.lang)}" />`
  if (meta.data) html = html.replace('</body>', () => `  ${meta.data}\n</body>`)

  html = html.replace('</head>', `  ${cards}\n  ${hreflang}\n  ${ogAlt}\n  ${twitterAlt}\n  ${articleMeta}\n  ${imagePreload}\n  ${jsonLd}\n</head>`)

  if (meta.bodyFallback) {
    html = html.replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>\s*/gi, '')
    html = html.replace('<div id="root"></div>', `${meta.bodyFallback}\n    <div id="root"></div>`)
  }

  return html
}

// ── Sitemap entries ───────────────────────────────────────────────────────────

interface SearchImage {
  url: string
  caption: string
  credit?: string
  license?: string
  width?: number
  height?: number
  /** The image that stands for the page: the hero. */
  representative?: boolean
}

const OWN_CREDIT = 'IFC Viewer Online'

/**
 * Who made an image, read from its credit line. Ours start with the brand
 * ("IFC Viewer Online · map data © OpenStreetMap contributors (ODbL)"); a
 * third party's start with their name ("Abreu et al. · CRAS Labs @ FEUP").
 */
function imageCreator(credit: string): Record<string, unknown> {
  const own = credit.startsWith(OWN_CREDIT)
  return own
    ? { '@type': 'Organization', '@id': `${SITE}/#organization`, name: OWN_CREDIT, url: `${SITE}/` }
    : { '@type': 'Organization', name: credit.split(' · ')[0] }
}

/**
 * The copyright line for an image. Our captures of the map are ours *and*
 * show OpenStreetMap data, whose licence asks for its notice wherever the
 * image goes — so the notice travels in the structured data too.
 */
export function imageCopyright(credit: string, year: string): string {
  if (!credit.startsWith(OWN_CREDIT)) return credit
  const osm = /openstreetmap/i.test(credit) ? ' · map data © OpenStreetMap contributors (ODbL)' : ''
  return `© ${year} ${OWN_CREDIT}${osm}`
}

function mediaUrl(src: string): string {
  if (/^https?:\/\//i.test(src)) return src
  return `${SITE}/${src.replace(/^\//, '')}`
}

function postImages(post: BlogPost): SearchImage[] {
  const images: SearchImage[] = []
  const seen = new Set<string>()
  const add = (image: SearchImage): void => {
    if (seen.has(image.url)) return
    seen.add(image.url)
    images.push(image)
  }

  const explicitHero = hasHeroPicture(post)
  if (explicitHero) {
    const heroBlock = post.content.find((block) => block.type === 'image' && block.src === post.heroImage)
    const heroVariant = post.heroImageVariants?.find((variant) => variant.src === post.heroImage)
    add({
      url: mediaUrl(postHero(post)!),
      caption: post.heroAlt ?? post.title,
      credit: post.heroCredit ?? heroBlock?.credit ?? OWN_CREDIT,
      width: heroVariant?.width ?? heroBlock?.width,
      height: heroVariant?.height ?? heroBlock?.height,
      representative: true,
    })
  }
  for (const variant of post.heroImageVariants ?? []) {
    add({
      url: mediaUrl(variant.src),
      caption: post.heroAlt ?? post.title,
      // Crops of the hero carry the hero's credit — the OSM notice included.
      credit: post.heroCredit ?? OWN_CREDIT,
      width: variant.width,
      height: variant.height,
    })
  }
  // Outside English the card only exists when there is no hero (see postCard).
  const english = (post.lang ?? 'en') === 'en'
  if (english || !explicitHero) add({
    url: mediaUrl(postCard(post)),
    caption: `${post.title} — IFC Viewer Online article cover`,
    credit: 'IFC Viewer Online',
    width: english ? 1800 : 1200,
    height: english ? 945 : 630,
  })
  for (const block of post.content) {
    if (block.type === 'image') {
      add({
        url: mediaUrl(localizedSrc(block.src, block.localized, post.lang ?? 'en')),
        caption: block.caption ?? block.alt,
        credit: block.credit,
        license: block.license,
        width: block.width,
        height: block.height,
      })
      if (block.before) add({ url: mediaUrl(block.before.src), caption: block.before.alt, credit: block.credit, license: block.license, width: block.width, height: block.height })
    } else if (block.type === 'tool-demo' || block.type === 'spatial-demo' || block.type === 'sketch-demo') {
      // A live demo shows its poster until the reader starts it — for a
      // crawler, the poster is the picture of the demo. The twin posts'
      // only capture of the full scene is one of these.
      add({ url: mediaUrl(shotSrc(block.poster, post.lang ?? 'en')), caption: block.posterAlt, credit: OWN_CREDIT })
    } else if (block.type === 'video') {
      add({ url: mediaUrl(localizedMediaSrc(block.poster, block.localized, post.lang ?? 'en')), caption: block.caption ?? block.title, credit: OWN_CREDIT })
    }
  }
  return images
}

/**
 * The `imagesrcset` of the hero preload — the same set the SPA's hero draws
 * from (heroSources), and only when every file of it was published.
 */
function heroSrcSet(post: BlogPost, distDir: string): string | undefined {
  if (!post.heroImage?.includes('/')) return undefined
  const sources = heroSources(postHero(post)!)
  if (sources.length < 2) return undefined
  if (!sources.every((s) => existsSync(path.join(distDir, s.src)))) return undefined
  return sources.map((s) => `${mediaUrl(s.src)} ${s.width}w`).join(', ')
}

function articleImageJsonLd(post: BlogPost): Array<Record<string, unknown> | string> {
  const images = postImages(post)
  if (images.length === 0) return [OG_IMAGE]
  const year = (post.dateModified ?? post.date).slice(0, 4)
  return images.map((image) => {
    const credit = image.credit ?? OWN_CREDIT
    return {
      '@type': 'ImageObject',
      url: image.url,
      contentUrl: image.url,
      caption: image.caption,
      ...(image.representative ? { representativeOfPage: true } : {}),
      creditText: credit,
      creator: imageCreator(credit),
      copyrightNotice: imageCopyright(credit, year),
      // Google's image-metadata report wants license + acquireLicensePage as a
      // pair. Our own renders and covers fall back to the site terms; a third
      // party's image under an open licence is licensed by that licence.
      license: image.license ?? `${SITE}/terms/`,
      acquireLicensePage: image.license ?? `${SITE}/terms/`,
      ...(image.width && image.height ? { width: image.width, height: image.height } : {}),
    }
  })
}

/** Keep the visible title focused on the query while preserving the brand on
 * shorter titles. Long title tags are a common source of Google rewrites. */
/** What Google renders. The same budget the rest of the site is held to. */
const TITLE_BUDGET = 60
const DESC_BUDGET = 160

/**
 * The <title> for a post.
 *
 * `seoTitle` wins when the article's own title is too long for a listing; the
 * brand suffix is then appended only if the whole thing still fits, which is the
 * rule the rule-fix pages follow.
 *
 * The threshold used to be 64, which let a 61-64 title through to be truncated.
 * Worth knowing before anyone wonders why no title is branded: the suffix is 20
 * characters and the shortest core title on the site is 42, so at present it
 * fits on none of the 51 posts. It fitted on exactly one under the old 64. The
 * branch is reachable — a 40-character title would take it — it is simply not
 * reached by anything written so far.
 */
function postSeoTitle(post: BlogPost): string {
  const core = post.seoTitle ?? post.title
  const branded = `${core} | IFC Viewer Online`
  // Measured in rendered width: a CJK character is drawn twice as wide.
  return serpWidth(branded) <= TITLE_BUDGET ? branded : core
}

/** The meta description for a post: listing copy first, on-page excerpt after. */
function postSeoDescription(post: BlogPost): string {
  return post.seoDescription ?? post.excerpt
}

function renderRichText(text: RichText, prefix: string): string {
  if (typeof text === 'string') return esc(text)
  return text.map((segment) => {
    if (typeof segment === 'string') return esc(segment)
    if ('cite' in segment) return `${esc(segment.text ?? '')}<sup><a href="#ref-${esc(segment.cite)}">[${esc(segment.cite)}]</a></sup>`
    if ('def' in segment) return `<dfn title="${esc(segment.def)}">${esc(segment.text)}</dfn>`
    if ('to' in segment) {
      return `<a href="/${prefix}blog/${encodeURIComponent(segment.to)}/">${esc(segment.text)}</a>`
    }
    return `<a href="${esc(segment.href)}" rel="noopener noreferrer">${esc(segment.text)}</a>`
  }).join('')
}

const postTitle = (slug: string, lang: string) =>
  EVERY_BLOG_POST.find((p) => p.slug === slug && (p.lang ?? 'en') === lang)?.title ?? slug

/**
 * Render the editorial parts of a post as real HTML, for the page before the app.
 * The SPA remains the interactive experience; this fallback gives non-JS
 * crawlers the correct H1, copy, links and standard <img src> elements instead
 * of the homepage copy inherited from dist/index.html.
 */
function renderFallbackBlock(block: ContentBlock, prefix: string): string {
  switch (block.type) {
    case 'p':
      return `<p>${renderRichText(block.text, prefix)}</p>`
    case 'h2':
      return `<h2 id="${esc(slugifyHeading(block.text))}">${esc(block.text)}</h2>`
    case 'h3':
      return `<h3 id="${esc(slugifyHeading(block.text))}">${esc(block.text)}</h3>`
    case 'ul':
    case 'ol': {
      const items = block.items.map((item) => `<li>${esc(item)}</li>`).join('')
      return `<${block.type} class="post-list">${items}</${block.type}>`
    }
    case 'code':
      return `<pre><code>${esc(block.text)}</code></pre>`
    case 'callout':
    case 'bimo-tip':
      // Not an <aside>: reader modes drop those, and a warning is part of the article.
      return `<div role="note"><p><strong>${esc(block.title ?? editorialCopy(langOf(prefix)).callout[block.type === 'callout' ? block.variant : 'tip'])}:</strong> ${renderRichText(block.text, prefix)}</p></div>`
    case 'bimo-quiz':
      return `<section><h2>${esc(block.title ?? bimoCopy(langOf(prefix)).quiz)}</h2><ol>${block.questions.map((q) => `<li><p>${esc(q.q)}</p><ul>${q.options.map((o, i) => `<li>${i === q.answer ? `<strong>${esc(o)}</strong>` : esc(o)}</li>`).join('')}</ul>${q.why ? `<p>${renderRichText(q.why, prefix)}</p>` : ''}</li>`).join('')}</ol></section>`
    case 'bimo-checklist':
      return `<section><h2>${esc(block.title ?? bimoCopy(langOf(prefix)).checklist)}</h2><ul>${block.items.map((i) => `<li>${renderRichText(i.label, prefix)}${i.hint ? ` — ${renderRichText(i.hint, prefix)}` : ''}</li>`).join('')}</ul></section>`
    case 'takeaways':
      return `<section><h2>${esc(block.title ?? editorialCopy(langOf(prefix)).takeaways)}</h2><ul>${block.items.map((item) => `<li>${renderRichText(item, prefix)}</li>`).join('')}</ul></section>`
    case 'steps':
      return `<ol>${block.items.map((step) => `<li><strong>${esc(step.title)}</strong>${step.body ? ` ${renderRichText(step.body, prefix)}` : ''}${step.detail ? `<p>${renderRichText(step.detail, prefix)}</p>` : ''}</li>`).join('')}</ol>`
    case 'decision':
      return `<section><h3>${esc(block.question)}</h3><dl>${block.options.map((opt) => `<dt>${esc(opt.label)}</dt><dd><strong>${esc(opt.verdict)}</strong> ${renderRichText(opt.body, prefix)}${opt.to ? ` <a href="/${prefix}blog/${encodeURIComponent(opt.to)}/">${esc(opt.linkText ?? editorialCopy(langOf(prefix)).readGuide)}</a>` : ''}</dd>`).join('')}</dl></section>`
    case 'related':
      return `<aside><p><a href="/${prefix}blog/${encodeURIComponent(block.to)}/${block.section ? `#${slugifyHeading(block.section)}` : ''}">${esc(block.section ?? postTitle(block.to, langOf(prefix)))}</a>${block.why ? ` — ${esc(block.why)}` : ''}</p></aside>`
    case 'tool': {
      const tool = toolById(block.id)
      if (!tool) return ''
      const t = toolCopy(tool, langOf(prefix))
      return `<aside><p><a href="${esc(toolHref(tool, langOf(prefix)))}">${esc(t.name)}</a> — ${esc(block.why ?? t.blurb)}</p></aside>`
    }
    case 'foldable-check':
      return `<figure>${block.title ? `<h3>${esc(block.title)}</h3>` : ''}<ul>${Object.values(block.labels.verdicts).map((v) => `<li>${esc(v)}</li>`).join('')}</ul></figure>`
    case 'flood-hazard':
      return `<figure>${block.title ? `<h3>${esc(block.title)}</h3>` : ''}<p>${esc(block.labels.rating)}: HR = d × (v + 0.5) + DF</p><table><tbody>${['&lt; 0.75', '0.75–1.25', '1.25–2.0', '&gt; 2.0'].map((r, i) => `<tr><td>${r}</td><td><strong>${esc(block.labels.classes[i])}</strong></td><td>${esc(block.labels.notes[i])}</td></tr>`).join('')}</tbody></table>${block.caption ? `<figcaption>${esc(block.caption)}</figcaption>` : ''}</figure>`
    case 'bars':
      return `<figure>${block.title ? `<h3>${esc(block.title)}</h3>` : ''}<ul>${block.items.map((item) => `<li>${esc(item.label)}: <strong>${item.value}${esc(block.unit ?? '')}</strong>${item.note ? ` — ${esc(item.note)}` : ''}</li>`).join('')}</ul>${block.caption ? `<figcaption>${esc(block.caption)}</figcaption>` : ''}</figure>`
    case 'image': {
      const width = block.width ? ` width="${block.width}"` : ''
      const height = block.height ? ` height="${block.height}"` : ''
      const before = block.before ? `<figure><img src="${esc(mediaUrl(block.before.src))}" alt="${esc(block.before.alt)}"${width}${height} loading="lazy" decoding="async" /><figcaption>${esc(block.before.labels[0])}</figcaption></figure>` : ''
      return `${before}<figure><img src="${esc(mediaUrl(localizedSrc(block.src, block.localized, langOf(prefix))))}" alt="${esc(block.alt)}"${width}${height} loading="lazy" decoding="async" />${block.caption ? `<figcaption>${esc(block.caption)}</figcaption>` : ''}</figure>`
    }
    case 'spatial-demo':
      return `<section><h2>${esc(block.title)}</h2><p>${esc(block.description)}</p><figure><img src="${esc(mediaUrl(shotSrc(block.poster, langOf(prefix))))}" alt="${esc(block.posterAlt)}" width="800" height="450" loading="lazy" decoding="async" /><figcaption>${esc(block.readyLabel ?? block.title)}</figcaption></figure></section>`
    case 'sketch-demo':
      return `<section><h2>${esc(block.title)}</h2><p>${esc(block.description)}</p><figure><img src="${esc(mediaUrl(shotSrc(block.poster, langOf(prefix))))}" alt="${esc(block.posterAlt)}" width="800" height="500" loading="lazy" decoding="async" /></figure><p><a href="/sketch/">${esc(block.labels.open)}</a></p></section>`
    case 'explainer':
      // The same figure the app fetches, inline: drawing, title and notes in the page's language.
      return `<style>${standaloneTokens()}${explainerCss()}</style>${explainerFigure(block.scene as SceneId, langOf(prefix))}`
    case 'feature-demo': {
      // No iframe for a crawler: what the demo shows, the sample-data note and the ladder.
      const lang = langOf(prefix)
      const c = featureDemoCopy(lang)
      const l = featureDemoLinks({ ...block, lang })
      return `<section><h3>${esc(c.steps[block.step])}</h3><p>${esc(c.body)} ${esc(c.sample)}</p><ol><li><a href="${esc(l.free)}">${esc(c.ladder.free)}</a></li><li><a href="${esc(l.demoStart)}">${esc(c.ladder.demo)}</a></li><li><a href="${esc(l.waitlist)}">${esc(c.ladder.waitlist)}</a> · <a href="${esc(l.talk)}">${esc(c.ladder.talk)}</a></li></ol></section>`
    }
    case 'tool-demo':
      return `<section><h2>${esc(block.title)}</h2><p>${esc(block.description)}</p><figure><img src="${esc(mediaUrl(shotSrc(block.poster, langOf(prefix))))}" alt="${esc(block.posterAlt)}" width="800" height="450" loading="lazy" decoding="async" /></figure><p><a href="/${prefix}">${esc(editorialCopy(langOf(prefix)).post.openInteractiveViewer)}</a></p></section>`
    case 'video': {
      const width = block.width ?? 1280
      const height = block.height ?? 720
      const vlang = langOf(prefix)
      const img = `<img src="${esc(mediaUrl(localizedMediaSrc(block.poster, block.localized, vlang)))}" alt="${esc(block.title)}" width="${width}" height="${height}" loading="lazy" decoding="async" />`
      // No src yet: the video is still being recorded, so the poster links nowhere.
      return `<section><h2>${esc(block.title)}</h2><p>${esc(block.description)}</p><figure>${block.src ? `<a href="${esc(mediaUrl(localizedMediaSrc(block.src, block.localized, vlang)))}">${img}</a>` : img}${block.caption ? `<figcaption>${esc(block.caption)}</figcaption>` : ''}</figure></section>`
    }
    case 'ifc-demo':
      return `<section><h2>${esc(block.title)}</h2><p>${esc(block.description)}</p><p>${esc(block.schema)} · ${esc(block.size)}</p><p><a href="/${prefix}">${esc(editorialCopy(langOf(prefix)).post.openInteractiveViewer)}</a></p></section>`
    case 'embed-configurator':
      return `<section>${block.title ? `<h2>${esc(block.title)}</h2>` : ''}${block.description ? `<p>${esc(block.description)}</p>` : ''}<p><a href="/${prefix}">${esc(editorialCopy(langOf(prefix)).post.bottomCta)}</a></p></section>`
    case 'stat-row':
      return `<ul>${block.stats.map((stat) => `<li><strong>${esc(`${stat.prefix ?? ''}${stat.value}${stat.suffix ?? ''}`)}</strong> — ${esc(stat.label)}</li>`).join('')}</ul>`
    case 'feature-grid':
      return `<section>${block.items.map((item) => `<article><h3>${esc(item.title)}</h3><p>${esc(item.body)}</p></article>`).join('')}</section>`
    case 'comparison':
      return `<section><h3>${esc(block.left.label)}</h3><ul>${block.left.items.map((item) => `<li>${esc(item)}</li>`).join('')}</ul><h3>${esc(block.right.label)}</h3><ul>${block.right.items.map((item) => `<li>${esc(item)}</li>`).join('')}</ul></section>`
    case 'health-score':
      return `<ul>${block.items.map((item) => `<li><strong>${item.score}/100</strong> — ${esc(item.label)}</li>`).join('')}</ul>`
    case 'pull-quote':
      return `<blockquote><p>${esc(block.text)}</p>${block.cite ? `<cite>${esc(block.cite)}</cite>` : ''}</blockquote>`
    case 'ebook-cta':
      return `<aside><h2>${esc(block.headline ?? 'Free IFC delivery handbook')}</h2>${block.body ? `<p>${esc(block.body)}</p>` : ''}<p><a href="/ebook/${block.book === 'bim-information' ? 'bim-information-management/' : ''}">${esc(block.cta ?? 'Get the free handbook')}</a></p></aside>`
    case 'table':
      return `<figure><table><thead><tr>${block.headers.map((header) => `<th>${esc(header)}</th>`).join('')}</tr></thead><tbody>${block.rows.map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>${block.caption ? `<figcaption>${esc(block.caption)}</figcaption>` : ''}</figure>`
  }
}

/** Reading styles of the page the app draws, without the tools only the app has. */
const ARTICLE_CSS = (() => {
  const css = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../src/components/blog/article.css'), 'utf-8')
  const tools = css.indexOf('/* ── Tools'), paper = css.indexOf('/* Printed address')
  if (tools < 0 || paper < tools) throw new Error('article.css lost its section marks')
  return (css.slice(0, tools) + css.slice(paper)).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '\n').trim()
})()

const STATIC_CSS = `
html:not([data-theme]){--bg:#faf9f6;--surface:#fff;--surface-2:#f1efe9;--border:#d9d7d0;--border-strong:#bcbab2;--text:#1c1b16;--text-dim:#4e4d48;--text-faint:#65635e;--accent:#00696a;--accent-2:#005556}
#${STATIC_ID}{position:fixed;inset:0;z-index:40;overflow-y:auto;background:var(--bg);color:var(--text)}
#${STATIC_ID} .sa-top{display:flex;align-items:center;gap:20px;min-height:64px;padding:0 max(16px,calc(50% - 600px));border-bottom:1px solid var(--border);font-size:.9375rem}
#${STATIC_ID} .sa-top a{display:inline-flex;align-items:center;min-height:44px;color:var(--text)}
#${STATIC_ID} .sa-top a:first-child{font-weight:650}
#${STATIC_ID} article{max-width:660px;margin:0 auto;padding:28px 16px 64px;box-sizing:content-box}
#${STATIC_ID} .sa-crumb{margin:0 0 12px;font-size:.875rem;color:var(--text-dim)}
#${STATIC_ID} header{margin-bottom:2rem}
#${STATIC_ID} .post-body a,#${STATIC_ID} .sa-refs a{color:var(--accent-2);text-decoration:underline;text-underline-offset:3px}
#${STATIC_ID} .post-body :is(figure,section,[role=note],pre,dl,aside,blockquote){margin:1.75em 0}
#${STATIC_ID} .post-body [role=note],#${STATIC_ID} .post-body blockquote{padding-left:1em;border-left:3px solid var(--accent-2)}
#${STATIC_ID} .post-body img{display:block;max-width:100%;height:auto;border-radius:8px}
#${STATIC_ID} figcaption{margin-top:.6em;font-size:.875rem;line-height:1.5;color:var(--text-dim)}
#${STATIC_ID} .post-body section :is(h2,h3){font-size:1.1875rem;font-weight:650;line-height:1.3}
#${STATIC_ID} .post-body section :is(ul,ol){list-style:revert;padding-left:1.35em}
#${STATIC_ID} dd{margin:0 0 .8em}#${STATIC_ID} dt{font-weight:600}
#${STATIC_ID} pre{overflow-x:auto;padding:1em;background:var(--surface-2);border-radius:8px;font-size:.875rem;line-height:1.6}
#${STATIC_ID} figure:has(>table){overflow-x:auto}
#${STATIC_ID} table{border-collapse:collapse;min-width:100%;font-size:.9375rem;line-height:1.5}
#${STATIC_ID} :is(th,td){padding:.6em .8em;border-bottom:1px solid var(--border);text-align:left;vertical-align:top}
#${STATIC_ID} .sa-refs{margin-top:3em;font-size:.9375rem;line-height:1.6;color:var(--text-dim)}
#${STATIC_ID} .sa-refs ol{list-style:decimal;padding-left:1.35em}
@media(min-width:640px){#${STATIC_ID} article{padding-top:40px}}
@media print{#${STATIC_ID}{position:static;overflow:visible}#${STATIC_ID} .sa-top{display:none}body:has(>#${STATIC_ID})>#root{display:none!important}}`

const longDate = (date: string, lang: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString(lang === 'en' ? 'en-GB' : lang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/**
 * The whole article as visible HTML, drawn over the app until it has mounted
 * (src/lib/static-article.ts). It used to sit in <noscript>, which reader modes
 * and most AI assistants' extractors throw away before looking for the text.
 */
function postBody(post: BlogPost, prefix: string, primaryImage: SearchImage, srcSet?: string): string {
  const lang = post.lang ?? 'en'
  const ui = editorialCopy(lang)
  const words = articleToolsCopy(lang)
  const updated = post.dateModified && post.dateModified !== post.date ? post.dateModified : undefined
  const hero = post.heroImage
    ? `<figure class="post-hero"><img src="${esc(primaryImage.url)}"${srcSet ? ` srcset="${esc(srcSet)}" sizes="${HERO_SIZES}"` : ''} alt="${esc(post.heroAlt ?? post.title)}" width="${primaryImage.width ?? 1200}" height="${primaryImage.height ?? 675}" fetchpriority="high" decoding="async" /></figure>`
    : ''
  return `<style id="article-static-css">${ARTICLE_CSS}${STATIC_CSS}</style>
    <div id="${STATIC_ID}" class="post-page" lang="${esc(lang)}">
      <nav class="sa-top"><a href="/${prefix}">IFC Viewer Online</a><a href="/${prefix}blog/">${esc(ui.post.backToBlog)}</a></nav>
      <main>
        <article>
          <header>
            <p class="sa-crumb">${esc(post.category)}</p>
            <h1 class="post-title">${esc(post.title)}</h1>
            <p class="post-lead">${esc(post.excerpt)}</p>
            <p class="post-facts"><span>${esc(post.author)}</span> <time datetime="${esc(post.date)}">${esc(ui.post.sheet.published)}: ${esc(longDate(post.date, lang))}</time>${updated ? ` <time datetime="${esc(updated)}">${esc(ui.post.sheet.updated)}: ${esc(longDate(updated, lang))}</time>` : ''} <span>${esc(ui.post.sheet.reading)}: ${esc(ui.post.minutes(post.readTimeMin))}</span></p>
          </header>
          ${hero}
          <div class="post-body">
          ${post.content.map((block) => renderFallbackBlock(block, prefix)).join('\n          ')}
          ${post.categorySlug === 'validation' ? `<p><a href="${SITE}/${validatorPath(lang)}">${esc(validatorLabel(lang))}</a></p>` : ''}
          </div>
          ${post.faqs?.length ? `<section class="post-faq"><h2 id="faq">${esc(words.faq)}</h2>${post.faqs.map((f) => `<div><h3>${esc(f.q)}</h3><p>${esc(f.a)}</p></div>`).join('')}</section>` : ''}
          ${post.references?.length ? `<section class="sa-refs"><h2>${esc(ui.references)}</h2><ol>${post.references.map((r) => `<li id="ref-${esc(r.id)}">${r.url ? `<a href="${esc(r.url)}" rel="noopener noreferrer">${esc(r.title)}</a>` : r.to ? `<a href="/${prefix}blog/${encodeURIComponent(r.to)}/">${esc(r.title)}</a>` : esc(r.title)}${r.source ? `, ${esc(r.source)}` : ''}${r.year ? ` (${esc(r.year)})` : ''}${r.note ? `. ${esc(r.note)}` : ''}</li>`).join('')}</ol></section>` : ''}
        </article>
      </main>
    </div>`
}

/** Sources of the article, for the structured data: what it cites and where. */
function citations(post: BlogPost, prefix: string): Array<Record<string, unknown>> {
  return (post.references ?? []).map((r) => ({
    '@type': 'CreativeWork',
    name: r.title,
    ...(r.source ? { publisher: { '@type': 'Organization', name: r.source } } : {}),
    ...(r.year ? { datePublished: r.year } : {}),
    ...(r.url || r.to ? { url: r.url ?? `${SITE}/${prefix}blog/${r.to}/` } : {}),
  }))
}

/** What the list pages add to STATIC_CSS; their looks come from Blog.tsx's own classes. */
const LIST_CSS = `
#${STATIC_ID} .sl-body{max-width:1120px;margin:0 auto;padding:24px 16px 64px}
#${STATIC_ID} .sl-body article{max-width:none;margin:0;padding:0}
#${STATIC_ID} .sl-body section{margin-top:3.5rem}
#${STATIC_ID} .sl-body h2{margin-bottom:1rem;font-size:1.375rem;font-weight:600;letter-spacing:-.02em}
#${STATIC_ID} .sl-lede{max-width:44em;margin-top:.75rem;line-height:1.6;color:var(--text-dim)}
#${STATIC_ID} .sl-note{margin:-.5rem 0 1.25rem;color:var(--text-dim)}
#${STATIC_ID} .sl-links{display:grid;gap:14px 28px}
#${STATIC_ID} .sl-links a{font-weight:600;color:var(--accent-2)}
#${STATIC_ID} .sl-cards{display:grid;gap:28px 24px}
#${STATIC_ID} :is(.sl-links,.sl-cards) p{margin-top:.25rem;font-size:.9375rem;line-height:1.5;color:var(--text-dim)}
#${STATIC_ID} summary{min-height:44px;padding:10px 0;font-weight:600;cursor:pointer}
@media(min-width:640px){#${STATIC_ID} .sl-body{padding:32px 28px 80px}#${STATIC_ID} :is(.sl-links,.sl-cards){grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(min-width:1024px){#${STATIC_ID} .sl-cards{grid-template-columns:repeat(3,minmax(0,1fr))}}`

/** The picture of a post in a list, as PostThumb in Blog.tsx draws it. */
function listThumb(post: BlogPost, className: string, sizes: string, first = false): string {
  const image = cardImage(post)
  if (!image) return `<span class="ed-tile cat-pill cat-${esc(post.categorySlug)} ${className}" aria-hidden="true">${tileTerm(post) ? `<span class="ed-tile-term">${esc(tileTerm(post)!)}</span>` : ''}</span>`
  const srcSet = image.srcSet?.map((s) => `${mediaPath(s.src)} ${s.width}w`).join(', ')
  return `<span class="ed-thumb ${className}"><img src="${esc(mediaPath(image.src))}"${srcSet ? ` srcset="${esc(srcSet)}" sizes="${sizes}"` : ''} alt="" ${first ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" /></span>`
}
const mediaPath = (src: string): string => /^https?:/.test(src) ? src : `/${src.replace(/^\//, '')}`

const listFacts = (post: BlogPost, lang: string, lead = false): string =>
  `<span class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-[var(--text-faint)]">${lead ? `<span class="text-[var(--text-dim)]">${esc(post.category)}</span>` : ''}<span>${post.readTimeMin} min</span><time datetime="${lastTouched(post)}"${lead ? '' : ' class="hidden sm:inline"'}>${esc(longDate(lastTouched(post), lang))}</time></span>`

const listLead = (post: BlogPost, lang: string, prefix: string, wide = false): string =>
  `<article><a href="/${prefix}blog/${post.slug}/" class="ed-focus group block ${wide ? 'lg:grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-center lg:gap-9' : ''}">${listThumb(post, 'aspect-[16/9] w-full rounded-2xl', '(min-width: 1024px) 640px, 100vw', true)}<span class="block mt-4 ${wide ? 'lg:mt-0' : ''}"><h3 class="block max-w-[26em] text-[22px] sm:text-[27px] font-semibold leading-[1.2] tracking-[-0.025em] text-[var(--text)] text-balance">${esc(post.title)}</h3>${wide ? `<span class="mt-3 hidden lg:block text-[15.5px] leading-[1.6] text-[var(--text-dim)] line-clamp-3">${esc(post.excerpt)}</span>` : ''}<span class="mt-2.5 block">${listFacts(post, lang, true)}</span></span></a></article>`

const listRow = (post: BlogPost, lang: string, prefix: string): string =>
  `<li><a href="/${prefix}blog/${post.slug}/" class="ed-row ed-focus group">${listThumb(post, 'ed-row-thumb', '112px')}<span class="block min-w-0"><h3 class="block text-[15.5px] sm:text-[16px] font-semibold leading-[1.35] tracking-[-0.01em] text-[var(--text)] line-clamp-3 sm:line-clamp-2">${esc(post.title)}</h3><span class="mt-1 block">${listFacts(post, lang)}</span></span></a></li>`

const listLinks = (posts: BlogPost[], prefix: string): string =>
  `<div class="sl-cards">${posts.map((post) => `<article><a href="/${prefix}blog/${post.slug}/" class="ed-card ed-focus group">${listThumb(post, 'ed-card-thumb', '(min-width: 1024px) 350px, (min-width: 640px) 45vw, 112px')}<span class="block min-w-0"><h3 class="block text-[16px] sm:text-[17px] font-semibold leading-[1.35] tracking-[-0.012em] text-[var(--text)] line-clamp-3">${esc(post.title)}</h3></span></a><p>${esc(post.excerpt)}</p></article>`).join('\n          ')}</div>`

/**
 * A list page as HTML that shows before the app starts (src/lib/static-article.ts), laid
 * out like Blog.tsx's so nothing moves when it takes over. Until December 2026 it was in
 * <noscript>, and a phone showed an empty page for seconds.
 */
const listPage = (lang: string, prefix: string, head: string, body: string): string =>
  `<style id="article-static-css">${STATIC_CSS}${LIST_CSS}</style>
    <div id="${STATIC_ID}" lang="${esc(lang)}">
      <nav class="sa-top"><a href="/${prefix}">IFC Viewer Online</a><a href="/${prefix}blog/">Blog</a></nav>
      ${head}
      <main class="sl-body">
        ${body}
      </main>
    </div>
    <script>if(document.documentElement.getAttribute('data-theme')==='light')document.getElementById('${STATIC_ID}').classList.add('lp-light')</script>`

const MASTHEAD = 'max-w-[1120px] mx-auto px-4 sm:px-7 pt-6 sm:pt-9 grid gap-4 lg:grid-cols-[minmax(0,1fr)_460px] lg:items-end lg:gap-10'
const MASTHEAD_TITLE = 'text-[26px] sm:text-[34px] font-semibold leading-[1.12] tracking-[-0.032em] text-[var(--text)] text-balance'

function blogIndexBodyFallback(posts: BlogPost[], lang: string, prefix: string): string {
  const copy = getBlogHubCopy(lang)
  const [lead, ...latest] = whatsNew(posts, 5) // LATEST in Blog.tsx
  const above = new Set([lead, ...latest].map((p) => p?.slug))
  const topics = topicsFor(posts, lang)
  return listPage(lang, prefix, `<header class="${MASTHEAD}" style="margin-bottom:0">
        <h1 class="${MASTHEAD_TITLE}">${esc(copy.heroLead)} <span class="text-[var(--accent-2)]">${esc(copy.heroAccent)}</span></h1>
        <div class="h-12" aria-hidden="true"></div>
      </header>`, `${lead ? `<div class="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-10">
          ${listLead(lead, lang, prefix)}
          <ul class="space-y-1 lg:-mt-2.5">${latest.map((post) => listRow(post, lang, prefix)).join('\n          ')}</ul>
        </div>` : ''}
        <p class="sl-lede">${esc(copy.heroDescription)}</p>
        ${topics.length ? `<section>
          <h2>${esc(copy.topicsTitle)}</h2>
          <p class="sl-note">${esc(copy.topicsDescription)}</p>
          <div class="sl-links">${topics.map((topic) => `<article><h3><a href="/${prefix}blog/topic/${topic.slug}/">${esc(topic.copy.title)}</a></h3><p>${esc(topic.copy.intro)}</p></article>`).join('\n          ')}</div>
        </section>` : ''}
        <section>
          <h2>${esc(copy.allGuidesTitle)}</h2>
          <p class="sl-note">${esc(copy.allGuidesDescription)}</p>
          ${listLinks(sortBlogPosts(posts, 'newest').filter((p) => !above.has(p.slug)), prefix)}
        </section>
        <section>
          <h2>${esc(copy.faqTitle)}</h2>
          ${copy.faqs.map((faq) => `<details><summary>${esc(faq.q)}</summary><p>${esc(faq.a)}</p></details>`).join('\n          ')}
        </section>`)
}

/** A topic hub as HTML: intro, where to start, every guide, the tools. */
function topicBodyFallback(topic: Topic, posts: BlogPost[], lang: string, prefix: string): string {
  const copy = getBlogHubCopy(lang)
  const ordered = orderTopicPosts(topic, posts)
  const hay = [topic.copy.title, topic.copy.intro, ...topic.posts.flatMap((p) => [p.title, ...(p.keywords ?? [])])].join(' ').toLowerCase()
  const tools = BLOG_TOOLS.filter((t) => t.terms.some((term) => hay.includes(term))).slice(0, 3)
  const [first, ...rest] = ordered
  return listPage(lang, prefix, '', `<nav aria-label="Breadcrumb" class="text-[13px] text-[var(--text-faint)]"><a href="/${prefix}blog/">Blog</a> / <span class="text-[var(--text-dim)]">${esc(topic.label)}</span></nav>
        <header class="mt-4 max-w-[760px]" style="margin-bottom:0">
          <p class="text-[13px] font-semibold text-[var(--accent-2)]">${esc(copy.topicEyebrow)} · ${esc(copy.topicGuides(topic.posts.length))}</p>
          <h1 class="mt-2 font-semibold tracking-[-0.03em] leading-[1.15] text-[var(--text)]" style="font-size:clamp(26px,6vw,44px)">${esc(topic.copy.title)}</h1>
          <p class="mt-3 text-[15px] sm:text-[16.5px] leading-[1.65] text-[var(--text-dim)]">${esc(topic.copy.intro)}</p>
        </header>
        ${first ? `<div class="mt-8 sm:mt-10"><p class="mb-3 text-[13px] font-semibold text-[var(--text-faint)]">${esc(copy.startWith)}</p>${listLead(first, lang, prefix, true)}</div>` : ''}
        <section>
          <h2>${esc(copy.topicAllGuides(topic.posts.length))}</h2>
          ${listLinks(rest, prefix)}
        </section>
        ${tools.length ? `<section><h2>${esc(copy.topicTools)}</h2><div class="sl-links">${tools.map((tool) => `<article><h3><a href="${esc(toolHref(tool, lang))}">${esc(toolCopy(tool, lang).name)}</a></h3><p>${esc(toolCopy(tool, lang).blurb)}</p></article>`).join('')}</div></section>` : ''}`)
}

/** The pillar (most referenced) first, then the rest by last update — as the SPA shows them. */
function orderTopicPosts(topic: Topic, posts: BlogPost[]): BlogPost[] {
  const [pillar] = foundationalPosts(topic.posts, 1, posts)
  const rest = topic.posts.filter((p) => p.slug !== pillar?.slug).sort((a, b) => lastTouched(b).localeCompare(lastTouched(a)))
  return pillar ? [pillar, ...rest] : rest
}

/**
 * The translation group of a post. Posts translated from English share its
 * slug (the zh/ja/th packs), so an English post with no explicit key is keyed
 * by its slug — which is the key its translations carry.
 */
function translationGroup(post: BlogPost): string {
  return post.translationKey ?? post.slug
}

function postAlternates(post: BlogPost): Array<{ lang: string; href: string }> {
  const translations = EVERY_BLOG_POST.filter((candidate) => translationGroup(candidate) === translationGroup(post))
  const alternates = translations.map((candidate) => {
    const lang = candidate.lang ?? 'en'
    const prefix = LANG_CONFIG[lang]?.prefix ?? ''
    return { lang, href: `${SITE}/${prefix}blog/${candidate.slug}/` }
  })
  const fallback = alternates.find((alternate) => alternate.lang === 'en') ?? alternates[0]
  if (fallback) alternates.push({ lang: 'x-default', href: fallback.href })
  return alternates
}

function sitemapBlogEntry(
  urlPath: string,
  lastmod: string,
  priority: number,
  changefreq: string,
  images: SearchImage[] = [],
  videos: BlogPost['videos'] = [],
  alternates: Array<{ lang: string; href: string }> = [],
): string {
  const loc = `${SITE}${urlPath}`
  const pageAlternates = alternates.length
    ? alternates
    : [{ lang: 'en', href: loc }, { lang: 'x-default', href: loc }]
  const lines = [
    '  <url>',
    `    <loc>${loc}</loc>`,
    `    <lastmod>${lastmod}</lastmod>`,
    `    <changefreq>${changefreq}</changefreq>`,
    `    <priority>${priority.toFixed(2)}</priority>`,
  ]
  for (const alternate of pageAlternates) {
    lines.push(`    <xhtml:link rel="alternate" hreflang="${esc(alternate.lang)}" href="${esc(alternate.href)}" />`)
  }
  // Only <image:loc> is read since 2022; caption, title and licence moved to
  // the page (alt, figcaption, ImageObject) and the file (IPTC).
  for (const image of images) {
    lines.push(
      '    <image:image>',
      `      <image:loc>${esc(image.url)}</image:loc>`,
      '    </image:image>',
    )
  }
  for (const video of videos ?? []) {
    lines.push(
      '    <video:video>',
      `      <video:thumbnail_loc>${esc(mediaUrl(video.thumbnailUrl))}</video:thumbnail_loc>`,
      `      <video:title>${esc(video.name)}</video:title>`,
      `      <video:description>${esc(video.description)}</video:description>`,
      `      <video:content_loc>${esc(mediaUrl(video.contentUrl))}</video:content_loc>`,
      '    </video:video>',
    )
  }
  lines.push('  </url>')
  return lines.join('\n')
}

function regexEsc(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function blogIndexAlternates(): Array<{ lang: string; href: string }> {
  const alternates = Object.entries(LANG_CONFIG)
    .filter(([lang]) => postsFor(lang).length > 0)
    .map(([lang, cfg]) => ({ lang, href: `${SITE}/${cfg.prefix}blog/` }))
  const english = alternates.find((alternate) => alternate.lang === 'en') ?? alternates[0]
  if (english) alternates.push({ lang: 'x-default', href: english.href })
  return alternates
}

// ── llms.txt section ──────────────────────────────────────────────────────────

const LLMS_MARKDOWN = [
  '## Articles as Markdown',
  '',
  `Every article is also published as plain Markdown, with its author, dates, sources and canonical address: replace the final slash of its URL with .md, for example ${markdownUrl({ slug: 'ifc-model-checker', lang: 'en' })}. Translations work the same way under /es/, /de/, /fr/, /pt/, /it/, /ca/, /zh/, /ja/ and /th/.`,
  'Please cite the article address (the canonical one), not the .md file.',
].join('\n')

/** A markdown section listing the given English posts. Callers pass only the
 *  posts that are not already in llms.txt, so the heading says "more". */
function llmsBlogSection(posts: BlogPost[]): string {
  const lines = [
    '',
    '## Blog — more BIM & IFC guides',
    '',
    'Practical articles for BIM coordinators on IFC validation, model quality, and delivery.',
    `Blog index: ${SITE}/blog/`,
    '',
  ]
  for (const p of posts) {
    lines.push(`- [${p.title}](${SITE}/blog/${p.slug}/) — ${p.category}, ${p.readTimeMin} min`)
  }
  lines.push('')
  return lines.join('\n')
}

// ── Result type ───────────────────────────────────────────────────────────────

export interface BlogPagesResult {
  /** Number of HTML pages written (blog index + one per post). */
  pages: number
  /** Number of errors encountered (0 = clean). */
  errors: number
  /** Whether the sitemap was updated this run. */
  sitemap: boolean
  /** How many blog URLs were added to the sitemap this run. */
  sitemapAdded?: number
  /** Whether llms.txt was updated this run. */
  llms: boolean
  /** How many image files got their rights metadata written. */
  stamped?: number
}

// ── Main export ───────────────────────────────────────────────────────────────

export function generateBlogPages(distDir: string): BlogPagesResult {
  const result: BlogPagesResult = { pages: 0, errors: 0, sitemap: false, llms: false }

  // ── Read template ──────────────────────────────────────────────────────────
  const indexPath = path.join(distDir, 'index.html')
  if (!existsSync(indexPath)) {
    console.warn('[blog-pages] dist/index.html not found — skipping blog page generation.')
    return result
  }
  // The app's shell with the blog's own, much smaller bundle in it (src/reader-main.tsx).
  const reader = readerAssets(distDir)
  const shell = readFileSync(indexPath, 'utf-8')
  const template = reader ? withAssets(shell, reader) : shell
  const today    = new Date().toISOString().slice(0, 10)

  // ── Generate pages for each language ──────────────────────────────────────
  for (const [lang, cfg] of Object.entries(LANG_CONFIG)) {
    const posts = postsFor(lang)
    if (posts.length === 0) continue

    const cardsFile = path.join(distDir, cardsPath(lang))
    mkdirSync(path.dirname(cardsFile), { recursive: true })
    writeFileSync(cardsFile, JSON.stringify(allPostsFor(lang).map(blogCard)))

    const urlBase = `${SITE}/${cfg.prefix}blog/`
    const hubCopy = getBlogHubCopy(lang)
    const sortedPosts = sortBlogPosts(posts, 'newest')
    const topics = topicsFor(posts, lang)
    const topicSlugs = new Set(topics.map((t) => t.slug))

    // Topic hub pages — /blog/topic/<slug>/, only for topics with enough guides.
    for (const topic of topics) {
      try {
        const canonical = `${urlBase}topic/${topic.slug}/`
        const ordered = orderTopicPosts(topic, posts)
        // The hub is shared with the picture of the guide it starts with.
        const lead = ordered[0] ? postImages(ordered[0])[0] : undefined
        const outDir = path.join(distDir, ...cfg.prefix.split('/').filter(Boolean), 'blog', 'topic', topic.slug)
        mkdirSync(outDir, { recursive: true })
        writeFileSync(
          path.join(outDir, 'index.html'),
          tweakHtml(template, {
            lang,
            title: `${topic.copy.title} | IFC Viewer Blog`,
            description: topic.copy.intro,
            canonical,
            ...(lead ? { image: lead.url, imageAlt: lead.caption, imageWidth: lead.width, imageHeight: lead.height } : {}),
            ogType: 'website',
            bodyFallback: topicBodyFallback(topic, posts, lang, cfg.prefix),
            // Topics exist per language on their own; no cross-language pairs.
            alternates: [{ lang, href: canonical }, ...(lang === 'en' ? [{ lang: 'x-default', href: canonical }] : [])],
            jsonLd: {
              '@context': 'https://schema.org',
              '@graph': [
                {
                  '@type': 'CollectionPage',
                  name: topic.copy.title,
                  description: topic.copy.intro,
                  url: canonical,
                  inLanguage: lang,
                  isPartOf: { '@type': 'Blog', url: urlBase },
                  publisher: PUBLISHER,
                  mainEntity: {
                    '@type': 'ItemList',
                    itemListElement: ordered.map((p, i) => ({
                      '@type': 'ListItem',
                      position: i + 1,
                      url: `${urlBase}${p.slug}/`,
                      name: p.title,
                      image: postImages(p)[0]?.url ?? OG_IMAGE,
                    })),
                  },
                },
                breadcrumbLd([
                  { name: 'Blog', url: urlBase },
                  { name: topic.label, url: canonical },
                ]),
              ],
            },
          }),
        )
        result.pages++
      } catch (err) {
        console.error(`[blog-pages][${lang}] Error generating topic "${topic.slug}":`, err)
        result.errors++
      }
    }

    // Blog index page
    try {
      const outDir = path.join(distDir, ...cfg.prefix.split('/').filter(Boolean), 'blog')
      mkdirSync(outDir, { recursive: true })
      writeFileSync(
        path.join(outDir, 'index.html'),
        tweakHtml(template, {
            lang,
          title: cfg.blogTitle,
          description: cfg.blogDesc,
          canonical: urlBase,
          ogType: 'website',
          bodyFallback: blogIndexBodyFallback(posts, lang, cfg.prefix),
          alternates: [
            { lang, href: urlBase },
            { lang: 'x-default', href: lang === 'en' ? urlBase : `${SITE}/blog/` },
          ],
          jsonLd: {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'Blog',
                name: `IFC Viewer Blog${lang !== 'en' ? ` (${lang.toUpperCase()})` : ''}`,
                url: urlBase,
                description: cfg.blogDesc,
                inLanguage: lang,
                publisher: PUBLISHER,
                blogPost: sortedPosts.map(p => ({
                  '@type': 'BlogPosting',
                  headline: p.title,
                  description: p.excerpt,
                  datePublished: isoDateTime(p.date),
                  url: `${SITE}/${cfg.prefix}blog/${p.slug}/`,
                })),
              },
              {
                '@type': 'FAQPage',
                inLanguage: lang,
                mainEntity: hubCopy.faqs.map((faq) => ({
                  '@type': 'Question',
                  name: faq.q,
                  acceptedAnswer: { '@type': 'Answer', text: faq.a },
                })),
              },
            ],
          },
        }),
      )
      result.pages++
    } catch (err) {
      console.error(`[blog-pages][${lang}] Error generating blog index:`, err)
      result.errors++
    }

    // Per-post pages — unlisted ones too, marked noindex.
    for (const post of allPostsFor(lang)) {
      try {
        const canonical = `${SITE}/${cfg.prefix}blog/${post.slug}/`
        const images = postImages(post)
        const primaryImage = images[0] ?? {
          url: OG_IMAGE,
          caption: post.heroAlt ?? post.title,
          width: 1200,
          height: 630,
        }
        const outDir = path.join(distDir, ...cfg.prefix.split('/').filter(Boolean), 'blog', post.slug)
        mkdirSync(outDir, { recursive: true })
        const markdown = postMarkdown(post)
        writeFileSync(`${outDir}.md`, markdown)
        writeFileSync(
          path.join(outDir, 'index.html'),
          tweakHtml(template, {
            lang,
            title: postSeoTitle(post),
            description: postSeoDescription(post),
            canonical,
            image: primaryImage.url,
            imageAlt: post.heroAlt ?? post.title,
            imageWidth: primaryImage.width,
            imageHeight: primaryImage.height,
            imageSrcSet: heroSrcSet(post, distDir),
            preloadImage: Boolean(post.heroImage),
            ogType: 'article',
            noindex: post.unlisted,
            data: articleTag(articleData(post, (slug) => allPostsFor(lang).find((p) => p.slug === slug))),
            bodyFallback: postBody(post, cfg.prefix, primaryImage, heroSrcSet(post, distDir)),
            markdown: `${SITE}${markdownPath(post.slug, lang)}`,
            section: post.category,
            publishedTime: isoDateTime(post.date),
            modifiedTime: isoDateTime(post.dateModified ?? post.date),
            alternates: postAlternates(post),
            jsonLd: {
              '@context': 'https://schema.org',
              '@graph': [{
              '@type': 'BlogPosting',
              headline: post.title,
              description: postSeoDescription(post),
              datePublished: isoDateTime(post.date),
              dateModified: isoDateTime(post.dateModified ?? post.date),
              inLanguage: lang,
              author:    { '@type': 'Organization', name: post.author, url: `${SITE}/` },
              publisher: PUBLISHER,
              url: canonical,
              mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
              image: articleImageJsonLd(post),
              keywords: [
                ...(post.keywords ?? []),
                post.category,
                'IFC',
                'BIM',
              ].join(', '),
              timeRequired: `PT${post.readTimeMin}M`,
              articleSection: post.category,
              isAccessibleForFree: true,
              // Chinese, Japanese and Thai do not separate words with spaces: no honest count.
              ...(/^(zh|ja|th)$/.test(lang) ? {} : { wordCount: markdown.split(/\s+/).length }),
              ...(post.references?.length ? { citation: citations(post, cfg.prefix) } : {}),
              encoding: { '@type': 'MediaObject', encodingFormat: 'text/markdown', contentUrl: `${SITE}${markdownPath(post.slug, lang)}` },
              },
              breadcrumbLd([
                { name: 'Blog', url: urlBase },
                ...(topicSlugs.has(post.categorySlug)
                  ? [{ name: post.category, url: `${urlBase}topic/${post.categorySlug}/` }]
                  : []),
                { name: post.title, url: canonical },
              ]),
              ],
            },
          }),
        )
        // Inject FAQPage schema as a second JSON-LD block when the post has FAQs
        if (post.faqs && post.faqs.length > 0) {
          const faqLd = {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: post.faqs.map(f => ({
              '@type': 'Question',
              name: f.q,
              acceptedAnswer: { '@type': 'Answer', text: f.a },
            })),
          }
          const faqScript = `<script type="application/ld+json">${jsonEsc(JSON.stringify(faqLd))}</script>`
          const outFilePath = path.join(outDir, 'index.html')
          const existing = readFileSync(outFilePath, 'utf-8')
          writeFileSync(outFilePath, existing.replace('</head>', `  ${faqScript}\n</head>`))
        }
        if (post.videos && post.videos.length > 0) {
          const videoScripts = post.videos.map((video) => {
            const videoLd = {
              '@context': 'https://schema.org',
              '@type': 'VideoObject',
              name: video.name,
              description: video.description,
              thumbnailUrl: mediaUrl(video.thumbnailUrl),
              contentUrl: mediaUrl(video.contentUrl),
              // Google wants a full ISO 8601 datetime with a timezone.
              uploadDate: /T/.test(video.uploadDate) ? video.uploadDate : `${video.uploadDate}T00:00:00+00:00`,
              duration: video.duration,
              embedUrl: canonical,
            }
            return `<script type="application/ld+json">${jsonEsc(JSON.stringify(videoLd))}</script>`
          }).join('\n  ')
          const outFilePath = path.join(outDir, 'index.html')
          const existing = readFileSync(outFilePath, 'utf-8')
          writeFileSync(outFilePath, existing.replace('</head>', `  ${videoScripts}\n</head>`))
        }
        result.pages++
      } catch (err) {
        console.error(`[blog-pages][${lang}] Error generating post "${post.slug}":`, err)
        result.errors++
      }
    }
  }

  // ── Sitemap injection ──────────────────────────────────────────────────────
  //
  // Idempotent PER URL, not per section. The previous "skip everything if the
  // file already mentions /blog/" guard meant that once public/sitemap.xml had
  // been hand-written with the blog in it, every post added afterwards was
  // silently left out — fourteen English posts were missing when this was
  // found. Adding only the locs that are absent keeps hand-maintained entries
  // untouched and makes a new post self-registering.
  const sitemapPath = path.join(distDir, 'sitemap.xml')
  if (existsSync(sitemapPath)) {
    const originalXml = readFileSync(sitemapPath, 'utf-8')
    let xml = originalXml
    if (!xml.includes('xmlns:image=')) {
      xml = xml.replace(/<urlset\b/, '<urlset xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"')
    }
    if (!xml.includes('xmlns:video=')) {
      xml = xml.replace(/<urlset\b/, '<urlset xmlns:video="http://www.google.com/schemas/sitemap-video/1.1"')
    }
    const missing: string[] = []

    const upsertEntry = (
      urlPath: string,
      lastmod: string,
      priority: number,
      changefreq: string,
      post?: BlogPost,
      alternates?: Array<{ lang: string; href: string }>,
    ): void => {
      const entry = sitemapBlogEntry(
        urlPath,
        lastmod,
        priority,
        changefreq,
        post ? postImages(post) : [],
        post?.videos,
        post ? postAlternates(post) : alternates ?? blogIndexAlternates(),
      )
      const loc = `${SITE}${urlPath}`
      const existingPattern = new RegExp(`  <url>\\s*<loc>${regexEsc(loc)}</loc>[\\s\\S]*?</url>`)
      const existing = xml.match(existingPattern)?.[0]
      if (!existing) {
        missing.push(entry)
      } else if (existing !== entry) {
        xml = xml.replace(existingPattern, entry)
      }
    }

    for (const [lang, cfg] of Object.entries(LANG_CONFIG)) {
      const posts = postsFor(lang)
      if (posts.length === 0) continue
      upsertEntry(`/${cfg.prefix}blog/`, today, 0.85, 'weekly')
      for (const topic of topicsFor(posts, lang)) {
        const loc = `${SITE}/${cfg.prefix}blog/topic/${topic.slug}/`
        const lastmod = topic.posts.map(lastTouched).sort().pop() ?? today
        upsertEntry(`/${cfg.prefix}blog/topic/${topic.slug}/`, lastmod, 0.8, 'weekly', undefined,
          [{ lang, href: loc }, ...(lang === 'en' ? [{ lang: 'x-default', href: loc }] : [])])
      }
      posts.forEach(p => upsertEntry(`/${cfg.prefix}blog/${p.slug}/`, p.dateModified ?? p.date, 0.75, 'monthly', p))
    }

    if (missing.length > 0) {
      xml = xml.replace('</urlset>', `\n  <!-- Blog (${Object.keys(LANG_CONFIG).map((l) => l.toUpperCase()).join(' + ')}) -->\n${missing.join('\n\n')}\n\n</urlset>`)
    }
    if (xml !== originalXml) {
      writeFileSync(
        sitemapPath,
        xml,
      )
      result.sitemap = true
      result.sitemapAdded = missing.length
    }
  } else {
    console.warn('[blog-pages] dist/sitemap.xml not found — blog URLs not added to sitemap.')
  }

  // ── llms.txt injection ─────────────────────────────────────────────────────
  //
  // Same trap as the sitemap: a "does the file already have a ## Blog section?"
  // guard froze the list at whatever was hand-written. Append only the English
  // posts whose URL is absent, so new posts register themselves.
  const llmsPath = path.join(distDir, 'llms.txt')
  if (existsSync(llmsPath)) {
    const txt     = readFileSync(llmsPath, 'utf-8')
    const missing = postsFor('en').filter(p => !txt.includes(`${SITE}/blog/${p.slug}/`))
    const note = txt.includes(LLMS_MARKDOWN) ? '' : `\n${LLMS_MARKDOWN}\n`
    if (missing.length > 0 || note) {
      writeFileSync(llmsPath, `${txt.trimEnd()}\n${note}${missing.length ? llmsBlogSection(missing) : ''}`)
      result.llms = true
    }
  }

  result.stamped = stampBlogImages(distDir)
  return result
}

// ── Rights metadata in the image files ────────────────────────────────────────

/**
 * How an image was made, from its credit line and file. Generative pictures
 * say so in their credit; renders and diagrams are drawn by us; the JPEGs are
 * captures of the viewer. A third party's image is left unlabelled.
 */
export function sourceTypeOf(credit: string, url: string): DigitalSourceType | undefined {
  if (/\bAI-generated\b|generad[ao] con IA/i.test(credit)) return 'trainedAlgorithmicMedia'
  if (!credit.startsWith(OWN_CREDIT)) return undefined
  if (/blender|render|synthetic/i.test(credit)) return 'digitalCreation'
  if (/capture|captura|openstreetmap|map data/i.test(credit) || /\.jpe?g$/i.test(url)) return 'screenCapture'
  return 'digitalCreation'
}

/**
 * Write each published blog image's credit, copyright and licence pages into
 * the file (image-metadata.ts), from the same data as its ImageObject. A file
 * shared by the translations of a post is described in English, the language
 * it was made in; a post that exists only in another language describes its own.
 */
function stampBlogImages(distDir: string): number {
  const rights = new Map<string, ImageRights>()
  const ordered = [...EVERY_BLOG_POST].sort((a, b) => Number((b.lang ?? 'en') === 'en') - Number((a.lang ?? 'en') === 'en'))
  for (const post of ordered) {
    const year = (post.dateModified ?? post.date).slice(0, 4)
    const describe = (image: SearchImage): ImageRights => {
      const credit = image.credit ?? OWN_CREDIT
      return {
        creator: credit.startsWith(OWN_CREDIT) ? OWN_CREDIT : credit.split(' · ')[0],
        credit,
        copyright: imageCopyright(credit, year),
        webStatement: image.license ?? `${SITE}/terms/`,
        licensorUrl: image.license ?? `${SITE}/terms/`,
        description: image.caption,
        sourceType: sourceTypeOf(credit, image.url),
      }
    }
    for (const image of postImages(post)) {
      if (!image.url.startsWith(`${SITE}/blog/`) || rights.has(image.url)) continue
      rights.set(image.url, describe(image))
    }
    // The responsive cuts the page draws (srcset) are the same picture.
    const cuts: Array<[string, string]> = []
    const hero = post.heroImage?.includes('/') ? mediaUrl(postHero(post)!) : undefined
    if (post.heroImage && hero) for (const s of heroSources(postHero(post)!)) cuts.push([mediaUrl(s.src), hero])
    for (const block of post.content) {
      if (block.type === 'image') for (const s of block.srcSet ?? []) cuts.push([mediaUrl(localizedSrc(s.src, block.localized, post.lang ?? 'en')), mediaUrl(localizedSrc(block.src, block.localized, post.lang ?? 'en'))])
    }
    for (const [cut, of] of cuts) {
      const parent = rights.get(of)
      if (parent && !rights.has(cut)) rights.set(cut, parent)
    }
  }
  let stamped = 0
  for (const [url, r] of rights) {
    const file = path.join(distDir, url.slice(SITE.length + 1))
    if (!/\.(?:jpe?g|png)$/i.test(file) || !existsSync(file)) continue
    try {
      writeFileSync(file, withRights(readFileSync(file), r))
      stamped++
    } catch (err) {
      console.warn(`[blog-pages] could not write rights metadata into ${file}:`, err)
    }
  }
  return stamped
}
