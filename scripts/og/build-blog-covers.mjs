// Build blog post cover images (rendered at 1800×945) for IFC Viewer Online.
//
// Only the articles listed in blog-real-captures.mjs: their cover is an actual
// viewer / project capture with an honest source badge. Every other cover is the
// editorial card from build-blog-cards.mts (real IFC renders, ten languages).
// This pipeline does not use generative AI.
//
// Output: public/blog/covers/<slug>.png — the share card, with the title on it
//         public/blog/images/<slug>-1600x900.jpg and its cuts — the capture alone
//
// The article's own pictures carry no title: ten languages share each file, and
// an English title on the German page is a picture its reader cannot read. The
// page prints the title next to it.
//
// Usage:
//   node scripts/og/build-blog-covers.mjs            # all posts
//   node scripts/og/build-blog-covers.mjs <slug>...  # specific slugs
//   node scripts/og/build-blog-covers.mjs --images   # only the pictures without a title

import { chromium } from 'playwright-core'
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import { REAL_CAPTURE_BY_KEY } from './blog-real-captures.mjs'

const EXE = process.env.CHROME_EXE || (process.platform === 'win32' ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' : '/usr/bin/google-chrome')
const W = 1200, H = 630
const OUT = 'public/blog/covers'
const log = (...a) => console.log('[blog-covers]', ...a)

// ── All posts — source of truth is the same data used by the application ─────
const { ALL_BLOG_POSTS } = await import('../../src/lib/blog-posts.ts')
const { shotSrc } = await import('../../src/lib/blog-hero.ts')
const ALL_POSTS = ALL_BLOG_POSTS.map((post) => ({
  slug: post.slug,
  lang: post.lang ?? 'en',
  title: post.title,
  cat: post.categorySlug,
  translationKey: post.translationKey,
}))

/** A post's real capture, by its translation cluster or, failing that, its slug. */
const realCaptureFor = (post) => REAL_CAPTURE_BY_KEY[post.translationKey ?? post.slug]

/** The site's editorial type (T-405 direction A), self-hosted: never a CDN font in a build. */
const fontFace = (family, file, weight) => `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(`public/fonts/cp/${file}.woff2`).toString('base64')})}`
const EDITORIAL_FONTS = [
  fontFace('Schibsted Grotesk', 'schibsted-n400-700-latin', '400 700'),
  fontFace('Schibsted Grotesk', 'schibsted-n400-700-latin-ext', '400 700'),
  fontFace('IBM Plex Mono', 'plex-mono-n400-latin', 400),
].join('')

function imageDataUrl(file) {
  const mime = file.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg'
  return `data:${mime};base64,${readFileSync(file).toString('base64')}`
}

function realCoverHtml(post, width, height, overrideTitle) {
  const capture = realCaptureFor(post)
  if (!capture) throw new Error(`no real capture for ${post.slug}`)

  const title = overrideTitle ?? post.title
  const badge = capture.badge[post.lang] ?? capture.badge.en
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const horizontal = width / height > 1.25
  const titleSize = Math.round(horizontal
    ? Math.max(38, Math.min(72, width * 0.048))
    : Math.max(42, Math.min(68, width * 0.055)))
  const pad = Math.round(Math.max(34, width * 0.055))
  const brandSize = Math.round(Math.max(15, width * 0.016))
  const badgeSize = Math.round(Math.max(11, width * 0.011))

  return `<!doctype html><html><head><meta charset="utf-8"><style>${EDITORIAL_FONTS}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${width}px;height:${height}px;overflow:hidden}
body{font-family:'Schibsted Grotesk','Helvetica Neue',Arial,sans-serif;background:#08090c;color:white;position:relative}
.photo{position:absolute;inset:0;background-image:url('${imageDataUrl(ownSource(post))}');background-size:cover;background-position:center}
.scrim{position:absolute;inset:0;background:
  linear-gradient(180deg,${/* text on a light page needs a darker ground */ capture.light
    ? 'rgba(5,7,12,.5) 0%,rgba(5,7,12,.06) 26%,rgba(5,7,12,.14) 38%,rgba(5,7,12,.86) 56%,rgba(5,7,12,.97) 100%'
    : 'rgba(5,7,12,.38) 0%,rgba(5,7,12,.02) 34%,rgba(5,7,12,.2) 52%,rgba(5,7,12,.94) 100%'}),
  linear-gradient(90deg,rgba(5,7,12,.46) 0%,transparent 58%)}
.top{position:absolute;left:${pad}px;right:${pad}px;top:${Math.round(pad*.72)}px;display:flex;align-items:center;justify-content:space-between;gap:24px}
.brand{display:flex;align-items:center;gap:12px;padding:10px 15px;border-radius:13px;background:rgba(8,9,14,.76);border:1px solid rgba(255,255,255,.16);backdrop-filter:blur(10px);font-size:${brandSize}px;font-weight:800}
.logo{width:${Math.round(brandSize*1.9)}px;height:${Math.round(brandSize*1.9)}px;border-radius:9px;background:#0a8481;display:grid;place-items:center;font-size:${brandSize}px}
.badge{padding:9px 14px;border-radius:999px;background:rgba(8,9,14,.82);border:1px solid rgba(34,211,238,.48);color:#67e8f9;font:400 ${badgeSize}px/1.1 'IBM Plex Mono',Consolas,monospace;letter-spacing:.08em;text-align:center}
.content{position:absolute;left:${pad}px;right:${pad}px;bottom:${Math.round(pad*.78)}px}
h1{max-width:${horizontal ? '94%' : '100%'};font-size:${titleSize}px;line-height:1.04;letter-spacing:-.035em;font-weight:700;text-wrap:balance;text-shadow:0 3px 25px rgba(0,0,0,.9)}
.rule{width:${Math.round(Math.max(80,width*.09))}px;height:5px;border-radius:5px;background:#22d3ee;margin:0 0 ${Math.round(titleSize*.32)}px;box-shadow:0 0 24px rgba(34,211,238,.75)}
.url{margin-top:${Math.round(titleSize*.34)}px;font-size:${Math.round(Math.max(13,titleSize*.27))}px;font-weight:700;color:#d4d7e2;letter-spacing:.02em}
</style></head><body>
<div class="photo"></div><div class="scrim"></div>
<div class="top"><div class="brand"><span class="logo">△</span><span>IFC Viewer Online</span></div><div class="badge">${esc(badge)}</div></div>
<div class="content"><div class="rule"></div><h1>${esc(title)}</h1><div class="url">www.ifcvieweronline.eu · IFC · BIM · WebGL</div></div>
</body></html>`
}

/** The capture on its own, cropped to the size. A language's own capture wins when there is one. */
function plainHtml(post, width, height) {
  const crop = width / height > 1.5 ? CROP[realCaptureFor(post).source] : undefined
  const size = crop && width / crop[2]
  return `<!doctype html><html><head><meta charset="utf-8"><style>
*{margin:0;padding:0}html,body{width:${width}px;height:${height}px;overflow:hidden;background:#08090c}
.photo{position:absolute;inset:0;background:url('${imageDataUrl(ownSource(post))}') ${crop ? `${-crop[0] * size}px ${-crop[1] * size * 0.5625}px/${size}px auto` : 'center 20%/cover'} no-repeat}
</style></head><body><div class="photo"></div></body></html>`
}

/** The capture in the language of the post, when it was taken once per language. */
function ownSource(post) {
  const { source } = realCaptureFor(post)
  return shotSrc(source, post.lang)
}

/** The store listing pictures carry a line of English copy: keep the product only (left, top, width; 0–1). */
const CROP = {
  'integrations/shopify/listing/screenshot-1-product-page.png': [0.32, 0.1, 0.68],
  'integrations/shopify/listing/screenshot-2-inspect.png': [0.11, 0.16, 0.84],
  'integrations/shopify/listing/screenshot-5-variants.png': [0.32, 0.1, 0.66],
}

async function renderImage(browser, html, out, width, height, scale = 1) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale })
  const page = await ctx.newPage()
  await page.setContent(html, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready).catch(() => {})
  await page.waitForTimeout(80)
  const jpeg = /\.jpe?g$/i.test(out)
  await page.screenshot({
    path: out,
    type: jpeg ? 'jpeg' : 'png',
    quality: jpeg ? 88 : undefined,
    clip: { x: 0, y: 0, width, height },
  })
  await ctx.close()
}

// ── Main ───────────────────────────────────────────────────────────────────────
const imagesOnly = process.argv.includes('--images')
const wanted = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const posts  = wanted.length
  ? ALL_POSTS.filter(p => wanted.includes(p.slug))
  : ALL_POSTS

mkdirSync(OUT, { recursive: true })
mkdirSync('public/blog/images', { recursive: true })

for (const capture of Object.values(REAL_CAPTURE_BY_KEY)) {
  if (capture.publicCopy) copyFileSync(capture.source, `public/blog/images/${capture.publicCopy}`)
}

const browser = await chromium.launch({
  executablePath: EXE,
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--force-color-profile=srgb'],
})

for (const post of posts) {
  const out = `${OUT}/${post.slug}.png`
  try {
    const real = realCaptureFor(post)
    // Every other cover is the editorial card: scripts/og/build-blog-cards.mts.
    if (!real) continue
    if (!imagesOnly) await renderImage(browser, realCoverHtml(post, W, H), out, W, H, 1.5)
    if (real) {
      for (const [width, height] of [[1600, 900], [1200, 900], [1200, 1200], [800, 450]]) {
        const variant = `public/blog/images/${post.slug}-${width}x${height}.jpg`
        await renderImage(browser, plainHtml(post, width, height), variant, width, height)
      }
    }
    log(`✓  ${post.slug}`)
  } catch (e) {
    log(`✗  ${post.slug}:`, e.message.slice(0, 100))
  }
}

// Keep the previously published shared URLs alive, but replace their former
// conceptual artwork with covers made from the actual captures above.
const LEGACY_BASE_BY_KEY = {
  'ifc-point-cloud-scan-to-bim': 'ifc-point-cloud-scan-to-bim',
  'real-time-lidar-web-mcap': 'real-time-lidar-digital-twin',
  'ifc-video-3d-terrain': 'ifc-video-3d-terrain',
}
for (const [translationKey, legacyBase] of wanted.length || imagesOnly ? [] : Object.entries(LEGACY_BASE_BY_KEY)) {
  const capture = REAL_CAPTURE_BY_KEY[translationKey]
  const post = ALL_POSTS.find((candidate) => candidate.translationKey === translationKey)
  if (!post || !capture) continue
  for (const [width, height] of [[1600, 900], [1200, 900], [1200, 1200], [800, 450]]) {
    await renderImage(
      browser,
      realCoverHtml(post, width, height, capture.shortTitle),
      `public/blog/images/${legacyBase}-${width}x${height}.jpg`,
      width,
      height,
    )
  }
}

await browser.close()
log(`done (${posts.length} covers → ${OUT}/)`)
