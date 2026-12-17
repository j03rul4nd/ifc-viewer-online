// The share card of every article without a hero picture, once per language: the
// title in the reader's language next to the article's own first figure.
//
// Output: public/blog/covers/<slug>.png (English, 1800×945) and
//         public/blog/covers/<lang>/<slug>.jpg (the rest, 1200×630).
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

const W = 1200, H = 630
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const data = (f: string, mime: string) => `data:${mime};base64,${readFileSync(f).toString('base64')}`
const font = (w: number) => `@font-face{font-family:Geist;font-weight:${w};src:url(${data(`public/fonts/geist-${w}.woff2`, 'font/woff2')})}`
const FONTS = [400, 600].map(font).join('')

/** Ads whose poster is a greyed-out moment: show a capture of the same screen instead. */
const CLEARER: Record<string, string> = {
  'ad-health': 'blog/images/ifc-model-checker-health-score-issue-in-3d.jpg',
  'ad-ids': 'blog/images/ifc-ids-check-walls-fire-rating-result.jpg',
}

function picture(post: BlogPost): string | undefined {
  const lang = post.lang ?? 'en'
  for (const b of post.content) {
    const src = b.type === 'image' ? localizedSrc(b.src, b.localized, lang)
      : b.type === 'video' && CLEARER[b.poster.match(/(ad-\w+)/)?.[1] ?? ''] ? shotSrc(CLEARER[b.poster.match(/(ad-\w+)/)![1]], lang)
      : b.type === 'video' ? localizedMediaSrc(b.poster, b.localized, lang)
      : 'poster' in b && typeof b.poster === 'string' ? shotSrc(b.poster, lang) : undefined
    const file = src && `public/${src.replace(/^\//, '')}`
    if (file && !file.endsWith('.svg') && existsSync(file)) return file
  }
}

function html(post: BlogPost): string {
  const lang = post.lang ?? 'en', pic = picture(post)
  const cjk = /zh|ja/.test(lang)
  const len = [...post.title].length * (cjk ? 1.9 : 1)
  const size = (len < 45 ? 58 : len < 65 ? 50 : len < 85 ? 43 : 37) + (pic ? 0 : 14)
  const mime = pic && (pic.endsWith('png') ? 'image/png' : pic.endsWith('webp') ? 'image/webp' : 'image/jpeg')
  return `<!doctype html><html lang="${lang}"><meta charset="utf-8"><style>${FONTS}
*{margin:0;box-sizing:border-box}
body{width:${W}px;height:${H}px;overflow:hidden;background:#f4f3f0;color:#1c1b16;font-family:Geist,'Noto Sans ${lang === 'th' ? 'Thai' : lang === 'zh' ? 'CJK SC' : 'CJK JP'}',sans-serif;display:flex}
.t{width:${pic ? 590 : W}px;padding:56px ${pic ? 44 : 120}px 56px 64px;display:flex;flex-direction:column;justify-content:space-between}
.b{display:flex;align-items:center;gap:12px;font-size:22px;font-weight:600;color:#00696a}
.b svg{width:38px;height:38px;border-radius:9px;background:#0a8481}
h1{font-size:${size}px;line-height:${lang === 'th' ? 1.32 : cjk ? 1.24 : 1.1};font-weight:600;letter-spacing:${cjk || lang === 'th' ? 0 : '-.025em'};text-wrap:balance;${cjk ? 'word-break:auto-phrase;' : ''}}
.u{font-size:20px;color:#65635e}
.p{flex:1;margin:56px 0 56px 0;border:1px solid #d5d4d0;border-right:0;border-radius:14px 0 0 14px;background:#fff url(${pic ? data(pic, mime!) : ''}) ${/* film frames: leave out the subtitle along the bottom */ /media\/launch|images\/ifc-.*\.jpg/.test(pic ?? '') && !/-result/.test(pic!) ? '22% 0/auto 128%' : 'left center/cover'}}
</style><body><div class="t"><div class="b"><svg viewBox="0 0 32 32"><path d="M8 22 16 8l8 14ZM12 22l4-7 4 7" stroke="#fff" stroke-width="1.9" fill="none"/></svg>IFC Viewer Online</div><h1>${esc(post.title)}</h1><div class="u">www.ifcvieweronline.eu</div></div>${pic ? '<div class="p"></div>' : ''}</body></html>`
}

const only = process.argv.slice(2)
const posts = EVERY_BLOG_POST.filter((p) => !hasHeroPicture(p) && (!only.length || only.includes(p.slug) || only.includes(p.lang ?? 'en')))
const browser = await chromium.launch({ executablePath: process.env.CHROME_EXE ?? '/usr/bin/google-chrome' })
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
