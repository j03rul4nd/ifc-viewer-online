// ── Static shell for /delivery/ ─────────────────────────────────────────────────
//
// A SPA route gets the root shell: the viewer's title and a canonical pointing at
// "/", so the studio could not be indexed. This writes dist/delivery/index.html with
// its own head and a plain-HTML summary inside #root that React replaces on mount.
// Same mechanism as generate-twin-builder-page.ts. English only, like the shell.

import path from 'path'
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'fs'

const SITE = (process.env.VITE_SITE_URL || 'https://www.ifcvieweronline.eu').replace(/\/$/, '')
const ROUTE = '/delivery/'

export const DELIVERY_SEO = {
  title: 'IFC Delivery Control: Check Subcontractor Models Before They Arrive',
  description: 'Set IFC delivery requirements once (IDS, minimum Health Score, ISO 19650 file name), send subcontractors a link, get models checked in their browser. Free.',
  keywords: 'IFC delivery control, IFC submission check, IDS check subcontractor, ISO 19650 file naming check, BIM model acceptance, IFC requirements package',
  image: '/blog/images/3d-sketch-twisted-tower-browser-1600x900.jpg',
  imageAlt: 'IFC delivery control: requirements, submissions and verdicts',
}

/** One-line outcome under the h1 of the static shell. */
export const DELIVERY_OUTCOME = 'Know which subcontractor models meet your requirements before they reach your coordination model.'

export const DELIVERY_FAQ: { q: string; a: string }[] = [
  { q: 'Do subcontractors need an account?', a: 'No. They open the link, drop their IFC and see pass or fail per requirement in their browser. The file is not uploaded.' },
  { q: 'What can the requirements include?', a: 'An IDS file, a minimum Health Score with a rule profile, and an ISO 19650 file name convention. Any combination.' },
  { q: 'How do I know a report was not edited?', a: 'Each report carries a fingerprint and the SHA-256 of the IFC. Drop the report (and the IFC) in /delivery/ with the same requirements and it shows whether anything changed.' },
]
const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const jsonEsc = (s: string): string => s.replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')

function body(): string {
  return [
    '<main>',
    '<h1>IFC delivery control</h1>',
    `<p>${esc(DELIVERY_OUTCOME)}</p>`,
    '<p><a href="/ifc-delivery-control/">Hosted delivery control for teams: early access</a></p>',
    `<p>${esc(DELIVERY_SEO.description)}</p>`,
    ``,
    '<h2>Questions</h2>',
    DELIVERY_FAQ.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join(''),
    '<p><a href="/delivery/?demo=1">Open the demo</a> · <a href="/">IFC viewer and validator</a></p>',
    '</main>',
  ].join('')
}

export function renderDeliveryShell(template: string): string {
  const canonical = `${SITE}${ROUTE}`
  const image = `${SITE}${DELIVERY_SEO.image}`
  const { title, description, keywords, imageAlt } = DELIVERY_SEO
  let html = template
  const set = (re: RegExp, v: string) => { html = html.replace(re, `$1${v}$2`) }
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
  set(/(<meta\s+name="description"\s+content=")[^"]*(")/, esc(description))
  set(/(<meta\s+name="keywords"\s+content=")[^"]*(")/, esc(keywords))
  set(/(<link\s+rel="canonical"\s+href=")[^"]*(")/, esc(canonical))
  set(/(<meta\s+property="og:title"\s+content=")[^"]*(")/, esc(title))
  set(/(<meta\s+property="og:description"\s+content=")[^"]*(")/, esc(description))
  set(/(<meta\s+property="og:url"\s+content=")[^"]*(")/, esc(canonical))
  set(/(<meta\s+property="og:image"\s+content=")[^"]*(")/, esc(image))
  set(/(<meta\s+property="og:image:alt"\s+content=")[^"]*(")/, esc(imageAlt))
  set(/(<meta\s+property="og:image:width"\s+content=")[^"]*(")/, '1600')
  set(/(<meta\s+property="og:image:height"\s+content=")[^"]*(")/, '900')
  set(/(<meta\s+name="twitter:title"\s+content=")[^"]*(")/, esc(title))
  set(/(<meta\s+name="twitter:description"\s+content=")[^"]*(")/, esc(description))
  set(/(<meta\s+name="twitter:image"\s+content=")[^"]*(")/, esc(image))
  set(/(<meta\s+name="twitter:image:alt"\s+content=")[^"]*(")/, esc(imageAlt))
  // The home page's language set and structured data describe the home page.
  html = html.replace(/<link\s+rel="alternate"\s+hreflang="[^"]*"\s+href="[^"]*"\s*\/>\s*/g, '')
  // English only: name itself for en and as x-default so the language set is complete.
  html = html.replace(/(<link\s+rel="canonical"[^>]*>)/, `$1
  <link rel="alternate" hreflang="en" href="${esc(canonical)}" />
  <link rel="alternate" hreflang="x-default" href="${esc(canonical)}" />`)
  html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/g, '')
  const appLd = {
    '@context': 'https://schema.org', '@type': 'WebApplication', name: 'IFC Delivery Control', url: canonical, description, image,
    applicationCategory: 'BusinessApplication', operatingSystem: 'Any (web browser)', browserRequirements: 'Requires a modern browser with WebGL',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }, publisher: { '@type': 'Organization', name: 'IFC Viewer Online', url: SITE }, inLanguage: 'en',
  }
  const faqLd = {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: DELIVERY_FAQ.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  }
  html = html.replace('</head>', `  ${[appLd, faqLd].map((o) => `<script type="application/ld+json">${jsonEsc(JSON.stringify(o))}</script>`).join('\n  ')}\n</head>`)
  html = html.replace(/<noscript>[\s\S]*?<\/noscript>\s*/, '')
  html = html.replace('<div id="root"></div>', `<div id="root">${body()}</div>`)
  return html
}

export function generateDeliveryPage(distDir: string): { pages: number; errors: number } {
  const indexPath = path.join(distDir, 'index.html')
  if (!existsSync(indexPath)) return { pages: 0, errors: 0 }
  const html = renderDeliveryShell(readFileSync(indexPath, 'utf-8'))
  if (!html.includes('<div id="root"><main>')) {
    console.error('[delivery-page] could not find <div id="root"></div> in dist/index.html.')
    return { pages: 0, errors: 1 }
  }
  const out = path.join(distDir, 'delivery')
  mkdirSync(out, { recursive: true })
  writeFileSync(path.join(out, 'index.html'), html)
  return { pages: 1, errors: 0 }
}
