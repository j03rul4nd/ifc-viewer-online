// ── Static shells for legal pages ─────────────────────────────────────────────
//
// Generates dist/privacy/index.html and dist/terms/index.html as copies of
// dist/index.html with <head> fully patched for SEO, OG, and JSON-LD.
//
// Privacy page uses FAQPage JSON-LD with B2B procurement Q&A — answers the
// real questions buyers ask before approving a BIM tool for enterprise use.
//
// Invoked from vite.config.ts (closeBundle) after generateBlogPageShells().

import path from 'path'
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'fs'

const SITE    = (process.env.VITE_SITE_URL || 'https://www.ifcvieweronline.eu').replace(/\/$/, '')
const OG_IMG  = `${SITE}/og-image.png`
const CONTACT = 'joelbenitezdonari@gmail.com'

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function jsonEsc(s: string): string {
  return s.replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
}

interface PageMeta {
  title: string
  description: string
  keywords: string
  canonical: string
  ogImageAlt: string
  jsonLd: Record<string, unknown>
}

function tweakHtml(template: string, meta: PageMeta): string {
  let html = template

  // 1. <title>
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(meta.title)}</title>`)

  // 2. meta description
  html = html.replace(
    /(<meta\s+name="description"\s+content=")[^"]*(")/,
    `$1${esc(meta.description)}$2`,
  )

  // 3. keywords
  html = html.replace(
    /(<meta\s+name="keywords"\s+content=")[^"]*(")/,
    `$1${esc(meta.keywords)}$2`,
  )

  // 4. canonical
  html = html.replace(
    /(<link\s+rel="canonical"\s+href=")[^"]*(")/,
    `$1${esc(meta.canonical)}$2`,
  )

  // 5. Open Graph
  html = html.replace(/(<meta\s+property="og:title"\s+content=")[^"]*(")/,       `$1${esc(meta.title)}$2`)
  html = html.replace(/(<meta\s+property="og:description"\s+content=")[^"]*(")/,  `$1${esc(meta.description)}$2`)
  html = html.replace(/(<meta\s+property="og:url"\s+content=")[^"]*(")/,          `$1${esc(meta.canonical)}$2`)
  html = html.replace(/(<meta\s+property="og:image"\s+content=")[^"]*(")/,        `$1${esc(OG_IMG)}$2`)

  // 6. Twitter Card
  html = html.replace(/(<meta\s+name="twitter:title"\s+content=")[^"]*(")/,       `$1${esc(meta.title)}$2`)
  html = html.replace(/(<meta\s+name="twitter:description"\s+content=")[^"]*(")/,  `$1${esc(meta.description)}$2`)
  html = html.replace(/(<meta\s+name="twitter:image"\s+content=")[^"]*(")/,        `$1${esc(OG_IMG)}$2`)

  // 7. Remove root hreflang alternates (legal pages are EN-only)
  html = html.replace(/<link\s+rel="alternate"\s+hreflang="[^"]*"\s+href="[^"]*"\s*\/>\s*/g, '')

  // 8. Inject: self-referencing hreflang + og:image:alt + twitter:image:alt + JSON-LD
  const hreflang = [
    `<link rel="alternate" hreflang="en"        href="${esc(meta.canonical)}" />`,
    `<link rel="alternate" hreflang="x-default" href="${esc(meta.canonical)}" />`,
  ].join('\n  ')

  const ogAlt     = `<meta property="og:image:alt"      content="${esc(meta.ogImageAlt)}" />`
  const twitterAlt = `<meta name="twitter:image:alt"     content="${esc(meta.ogImageAlt)}" />`
  const jsonLd    = `<script type="application/ld+json">${jsonEsc(JSON.stringify(meta.jsonLd))}</script>`

  html = html.replace('</head>', `  ${hreflang}\n  ${ogAlt}\n  ${twitterAlt}\n  ${jsonLd}\n</head>`)

  return html
}

// ── FAQ content for Privacy page ─────────────────────────────────────────────
// These are the real questions procurement teams and IT departments ask before
// approving a BIM tool. The answers mirror the actual behaviour of the product.

const PRIVACY_FAQ = [
  {
    q: 'Does IFC Viewer Online upload my IFC model files to any server?',
    a: 'No, not unless you ask it to. Opening, viewing and validating an IFC run inside your browser via WebAssembly, and the file stays on your device. Two optional features upload files, only when you are signed in and press their button: sending a deliverable to your team, and converting a large model on our server where that is offered.',
  },
  {
    q: 'Is IFC Viewer Online safe to use with confidential project data and NDA-governed models?',
    a: 'The viewer and the validator process files locally, so opening a model does not transfer it to anyone. The optional send and convert features do upload files to our server, and anyone with the resulting link can download them, so do not use them for a project whose NDA forbids it.',
  },
  {
    q: 'Is IFC Viewer Online GDPR compliant?',
    a: 'Models opened in the viewer are processed on your device and do not reach us. If you use an optional upload feature, files are stored in Western Europe, the link expires after 7 days (up to 90 days on paid plans) and the files are then deleted. Analytics use PostHog in memory-only mode (no tracking cookies). The full Privacy Policy is published at /privacy.',
  },
  {
    q: 'What data does IFC Viewer Online collect?',
    a: 'Anonymous usage events (e.g. "file opened", "validation ran") via PostHog, with no model content, filenames or property values. Email addresses if you submit them or create an account. Validation issue summaries only if you click Share Report. Files, their names and your account email only if you use the optional send or convert features.',
  },
  {
    q: 'Do I need a Data Processing Agreement (DPA) to use IFC Viewer Online?',
    a: 'Not for opening or validating models in the browser, because those files do not reach us. If your organisation wants to use the optional send or convert features with files that contain personal data, contact us first about a data processing agreement.',
  },
  {
    q: 'Where are IFC Viewer Online\'s servers located?',
    a: 'The site is served by Cloudflare. Analytics run on PostHog in the European Union. Files you choose to upload are stored with Cloudflare in Western Europe, and large models are converted on a server we run ourselves. Models you only open in the browser are not sent to any of them.',
  },
  {
    q: 'Can we use IFC Viewer Online in a public sector or defence project?',
    a: 'For standard commercial confidentiality, the viewer and validator keep the model on your device; leave the optional send and convert features unused if files must not be uploaded. For projects with classified data handling requirements, assess whether the browser environment meets your classification requirements as you would for any browser-based tool.',
  },
  {
    q: 'Is the IFC Viewer Online source code auditable?',
    a: 'Yes. The full source code is MIT-licensed and publicly available on GitHub (github.com/j03rul4nd/ifc-viewer-online). Your security team can audit the codebase and check exactly when a file is uploaded.',
  },
]

export interface LegalPagesResult {
  pages: number
  errors: number
}

export const LEGAL_PAGES: PageMeta[] = [
  {
    slug: 'privacy',
    // Nobody clicks a privacy policy from a search result, but a title Google
    // chops mid-word still looks careless on the page it does rank for. Kept to
    // the same budget as everything else. See scripts/seo/serp-budget.test.ts.
    title: 'Privacy Policy — IFC Viewer Online | Local by Default',
    description:
      'IFC Viewer Online Privacy Policy. Models open in your browser and are uploaded only if you ask to send or convert a file. No tracking cookies.',
    keywords:
      'IFC viewer privacy policy, BIM tool GDPR compliance, IFC file security, online IFC viewer NDA safe, BIM data privacy, IFC viewer no upload, GDPR BIM tool, IFC viewer data handling',
    canonical: `${SITE}/privacy/`,
    ogImageAlt:
      'IFC Viewer Online Privacy Policy — browser-native IFC processing, uploads only when you ask',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      name: 'IFC Viewer Online Privacy Policy — Frequently Asked Questions',
      description:
        'Privacy and data security FAQ for IFC Viewer Online — answering the questions IT departments and procurement teams ask before approving a BIM tool.',
      url: `${SITE}/privacy/`,
      publisher: { '@type': 'Organization', name: 'IFC Viewer Online', url: SITE },
      mainEntity: PRIVACY_FAQ.map(({ q, a }) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: a },
      })),
    },
  } as PageMeta & { slug: string },
  {
    slug: 'terms',
    title: 'Terms of Use — IFC Viewer Online | Free IFC Viewer',
    description:
      'Terms of Use for IFC Viewer Online. Free browser-based IFC viewer. Files stay on your device unless you upload them. Results are informational only.',
    keywords:
      'IFC viewer terms of use, BIM tool terms of service, online IFC viewer legal, free IFC viewer terms, IFC validator disclaimer',
    canonical: `${SITE}/terms/`,
    ogImageAlt:
      'IFC Viewer Online Terms of Use — free browser-based IFC viewer and validator',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Terms of Use — IFC Viewer Online',
      description:
        'Terms of Use for IFC Viewer Online — a free, browser-native IFC viewer and validator. Files stay on the user\'s device unless they choose to upload them. Validation results are informational only.',
      url: `${SITE}/terms/`,
      inLanguage: 'en',
      publisher: { '@type': 'Organization', name: 'IFC Viewer Online', url: SITE },
      breadcrumb: {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'IFC Viewer Online', item: SITE },
          { '@type': 'ListItem', position: 2, name: 'Terms of Use', item: `${SITE}/terms/` },
        ],
      },
    },
  } as PageMeta & { slug: string },
]

export function generateLegalPages(distDir: string): LegalPagesResult {
  const result: LegalPagesResult = { pages: 0, errors: 0 }

  const indexPath = path.join(distDir, 'index.html')
  if (!existsSync(indexPath)) {
    console.warn('[legal-pages] dist/index.html not found — skipping legal page generation.')
    return result
  }
  const template = readFileSync(indexPath, 'utf-8')

  for (const page of LEGAL_PAGES) {
    const { slug, ...meta } = page as PageMeta & { slug: string }
    try {
      const outDir = path.join(distDir, slug)
      mkdirSync(outDir, { recursive: true })
      writeFileSync(path.join(outDir, 'index.html'), tweakHtml(template, meta))
      result.pages++
    } catch (err) {
      console.error(`[legal-pages] Error generating "${slug}":`, err)
      result.errors++
    }
  }

  return result
}
