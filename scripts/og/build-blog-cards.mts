// The share card of every article, once per language: an editorial cover — the
// title in the reader's language, set in the site's type (Schibsted Grotesk,
// T-405 direction A) on a paper from the T-405 palettes, next to a large real
// IFC render (scripts/blog/capture-ifc-renders.mjs) or the article's own capture.
//
// Output: public/blog/covers/<slug>.png (English, 1800×945) and
//         public/blog/covers/<lang>/<slug>.jpg (the rest, 1200×630).
// English posts listed in blog-real-captures.mjs keep their capture cover
// (build-blog-covers.mjs); other languages with a hero picture use the hero.
// Who uses them: postCard() in src/lib/blog-hero.ts.
//
// Usage: npx tsx scripts/og/build-blog-cards.mts [slug|lang]...
import { chromium } from 'playwright-core'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { EVERY_BLOG_POST } from '../../src/lib/blog-i18n'
import { hasHeroPicture, postCard, shotSrc } from '../../src/lib/blog-hero'
import { localizedMediaSrc, localizedSrc } from '../../src/lib/blog-image-lang'
import type { BlogPost } from '../../src/lib/blog-posts'
import { REAL_CAPTURE_BY_KEY } from './blog-real-captures.mjs'
import { CREDIT, NO_BUILDING, RENDER, RENDER_BY_CATEGORY, RENDER_FOR } from './blog-card-renders'

const W = 1200, H = 630
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const data = (f: string, mime: string) => `data:${mime};base64,${readFileSync(f).toString('base64')}`
const face = (family: string, file: string, weight: string) => `@font-face{font-family:'${family}';font-weight:${weight};src:url(${data(`public/fonts/cp/${file}.woff2`, 'font/woff2')})}`
const FONTS = [
  face('Schibsted Grotesk', 'schibsted-n400-700-latin', '400 700'),
  face('Schibsted Grotesk', 'schibsted-n400-700-latin-ext', '400 700'),
  face('IBM Plex Mono', 'plex-mono-n400-latin', '400'),
].join('')

/** T-405 palettes (paper, ink, muted, accent) by category. */
const PALETTE: Record<string, [string, string, string, string]> = {
  validation: ['#F7F0EA', '#241A15', '#62534B', '#A3462B'], // terracotta
  delivery: ['#F2F4F5', '#16191C', '#4E565E', '#1F4E79'], // steel
  'digital-twins': ['#F1F3EF', '#18201B', '#4F5A52', '#2F5D45'], // forest
  'export-fixes': ['#F6F1E8', '#231D16', '#5E5244', '#7A4A22'], // timber
  privacy: ['#14171A', '#ECEAE6', '#A7A39C', '#D9A55B'], // night
}
const CONCRETE: [string, string, string, string] = ['#F4F2EE', '#1F1E1C', '#5C5852', '#3D5A6C']

/** Ads whose poster is a greyed-out moment: show a capture of the same screen instead. */
const CLEARER: Record<string, string> = {
  'ad-health': 'blog/images/ifc-model-checker-health-score-issue-in-3d.jpg',
  'ad-ids': 'blog/images/ifc-ids-check-walls-fire-rating-result.jpg',
}

/** The article's first photograph-like figure (diagrams and SVGs do not make a cover). */
function ownPicture(post: BlogPost): string | undefined {
  const lang = post.lang ?? 'en'
  if (lang === 'en' && hasHeroPicture(post)) {
    const hero = `public/${shotSrc(post.heroImage!, lang).replace(/^\//, '')}`
    if (/\.(jpe?g|webp)$/i.test(hero) && existsSync(hero)) return hero
  }
  for (const b of post.content) {
    const src = b.type === 'image' ? localizedSrc(b.src, b.localized, lang)
      : b.type === 'video' && CLEARER[b.poster.match(/(ad-\w+)/)?.[1] ?? ''] ? shotSrc(CLEARER[b.poster.match(/(ad-\w+)/)![1]], lang)
      : b.type === 'video' ? localizedMediaSrc(b.poster, b.localized, lang)
      : 'poster' in b && typeof b.poster === 'string' ? shotSrc(b.poster, lang) : undefined
    const file = src && `public/${src.replace(/^\//, '')}`
    if (file && /\.(jpe?g|webp)$/i.test(file) && existsSync(file)) return file
  }
}

/** The picture on the card: the topic's render, else the article's capture, else the category's render. */
function cardPicture(post: BlogPost): { file: string; render?: string } | undefined {
  const key = post.translationKey ?? post.slug
  const topical = RENDER_FOR[key] ?? RENDER_FOR[post.slug]
  if (topical && existsSync(RENDER(topical))) return { file: RENDER(topical), render: topical }
  const own = ownPicture(post)
  if (own) return { file: own }
  const fallback = RENDER_BY_CATEGORY[post.categorySlug]
  if (fallback && !NO_BUILDING.test(key) && existsSync(RENDER(fallback))) return { file: RENDER(fallback), render: fallback }
}

function html(post: BlogPost): string {
  const lang = post.lang ?? 'en', pic = cardPicture(post)
  const [paper, ink, muted, accent] = PALETTE[post.categorySlug] ?? CONCRETE
  const cjk = /zh|ja/.test(lang)
  const len = [...post.title].length * (cjk ? 1.9 : 1)
  const size = (len < 45 ? 60 : len < 65 ? 52 : len < 85 ? 45 : 39) + (pic ? 0 : 18)
  const mime = pic && (pic.file.endsWith('png') ? 'image/png' : pic.file.endsWith('webp') ? 'image/webp' : 'image/jpeg')
  const credit = pic?.render && CREDIT[pic.render.split('-')[0]]
  const noto = lang === 'th' ? 'Noto Sans Thai' : lang === 'zh' ? 'Noto Sans SC' : 'Noto Sans JP'
  // Film frames: leave out the subtitle along the bottom. Renders: keep the building centred.
  const position = pic?.render ? 'center/cover' : /media\/launch|images\/ifc-.*\.jpg/.test(pic?.file ?? '') && !/-result/.test(pic!.file) ? '22% 0/auto 128%' : 'left center/cover'
  return `<!doctype html><html lang="${lang}"><meta charset="utf-8"><style>${FONTS}
*{margin:0;box-sizing:border-box}
body{width:${W}px;height:${H}px;overflow:hidden;background:${paper};color:${ink};font-family:'Schibsted Grotesk','Helvetica Neue',Arial,'${noto}','Hiragino Sans','Microsoft YaHei',sans-serif;display:flex}
.t{width:${pic ? 540 : W}px;padding:54px ${pic ? 40 : 140}px 50px 60px;display:flex;flex-direction:column;justify-content:space-between;position:relative}
.b{display:flex;align-items:center;gap:12px;font:400 15px/1 'IBM Plex Mono',Consolas,monospace;letter-spacing:.14em;text-transform:uppercase;color:${muted}}
.b svg{width:34px;height:34px;border-radius:8px;background:${accent}}
.rule{width:64px;height:5px;background:${accent};margin-bottom:22px}
h1{font-size:${size}px;line-height:${lang === 'th' ? 1.32 : cjk ? 1.24 : 1.06};font-weight:700;letter-spacing:${cjk || lang === 'th' ? 0 : '-.028em'};text-wrap:balance;${cjk ? 'word-break:auto-phrase;' : ''}}
.u{font:400 16px/1 'IBM Plex Mono',Consolas,monospace;color:${muted};letter-spacing:.04em}
.p{flex:1;position:relative;background:#fff url(${pic ? data(pic.file, mime!) : ''}) ${position}}
.p::before{content:'';position:absolute;left:0;top:0;bottom:0;width:6px;background:${accent}}
.c{position:absolute;right:14px;bottom:12px;font:400 12px/1 'IBM Plex Mono',Consolas,monospace;color:#3a3833;background:rgba(244,242,238,.85);padding:5px 8px;border-radius:3px}
</style><body><div class="t"><div class="b"><svg viewBox="0 0 32 32"><path d="M8 22 16 8l8 14ZM12 22l4-7 4 7" stroke="#fff" stroke-width="1.9" fill="none"/></svg>IFC Viewer Online</div><div class="m"><div class="rule"></div><h1>${esc(post.title)}</h1></div><div class="u">ifcvieweronline.eu</div></div>${pic ? `<div class="p">${credit ? `<span class="c">${esc(credit)}</span>` : ''}</div>` : ''}</body></html>`
}

const hasRealCover = (p: BlogPost) => !!(REAL_CAPTURE_BY_KEY as Record<string, unknown>)[p.translationKey ?? p.slug]
/** English: every post without a real-capture cover. Other languages: posts without a hero picture. */
const needsCard = (p: BlogPost) => ((p.lang ?? 'en') === 'en' ? !hasRealCover(p) : !hasHeroPicture(p))

const only = process.argv.slice(2)
const posts = EVERY_BLOG_POST.filter((p) => needsCard(p) && (!only.length || only.includes(p.slug) || only.includes(p.lang ?? 'en')))
const browser = await chromium.launch({ executablePath: process.env.CHROME_EXE ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome') })
for (const scale of [1.5, 1]) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: scale })
  for (const post of posts) {
    const out = `public/${postCard(post)}`, png = out.endsWith('.png')
    if (png !== (scale === 1.5)) continue
    mkdirSync(dirname(out), { recursive: true })
    await page.setContent(html(post), { waitUntil: 'load' })
    await page.evaluate(() => document.fonts.ready)
    // Shrink the title until no word is cut and everything fits.
    // A string, because tsx adds helpers to functions that the page does not have.
    const over = await page.evaluate(`(() => {
      const t = document.querySelector('.t'), h = document.querySelector('h1')
      for (let px = parseFloat(getComputedStyle(h).fontSize); ; px -= 2) {
        h.style.fontSize = px + 'px'
        if (t.scrollHeight <= t.clientHeight && h.scrollWidth <= h.clientWidth) return false
        if (px < 26) return true
      }
    })()`)
    if (over) console.warn(`title does not fit: ${out}`)
    await page.screenshot(png ? { path: out } : { path: out, type: 'jpeg', quality: 82 })
  }
}
await browser.close()
console.log(`${posts.length} cards`)
