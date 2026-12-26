// Diagrams of the export-problem posts: HTML on the warm paper of the close-ups
// (closeups/card.mjs), one picture per language.
//
//   node scripts/blog/diagram-figures.mjs                       # all, ten languages
//   node scripts/blog/diagram-figures.mjs steel-weight-file-vs-calculated --langs=en,de
//
// The words live in diagrams/texts.mjs, the drawings in diagrams/figures.mjs.
// A text that does not fit is made smaller; below 13 px at the article's 720 px
// the picture is rejected instead.
//
//   public/blog/images/<slug>[-lang].jpg|.webp   1600x900
//   public/blog/images/<slug>[-lang]-800.webp     800x450
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { FIGURES } from './diagrams/figures.mjs'
import { TEXT } from './diagrams/texts.mjs'
import { encode } from './closeups/card.mjs'

const { chromium } = createRequire(join(process.cwd(), 'package.json'))('playwright-core')
const CHROME = process.env.CHROME_EXE ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome')
const OUT = resolve('public/blog/images')
const args = process.argv.slice(2)
const langs = (args.find((a) => a.startsWith('--langs='))?.slice(8) ?? 'en,es,de,fr,pt,it,ca,zh,ja,th').split(',')
const only = args.filter((a) => !a.startsWith('--'))
const slugs = Object.keys(FIGURES).filter((s) => !only.length || only.includes(s))
if (!slugs.length) throw new Error(`no such figure: ${only}`)

const face = (w) => `@font-face{font-family:Geist;font-weight:${w};unicode-range:U+0-24F,U+2000-206F,U+20AC,U+2190-22FF;src:url(data:font/woff2;base64,${readFileSync(`public/fonts/geist-${w}.woff2`).toString('base64')})}`
const FONTS = [400, 500, 600].map(face).join('')
const html = (slug, lang) => {
  const t = TEXT[slug][lang]
  if (!t) throw new Error(`${slug}: no text for "${lang}"`)
  const { css, body } = FIGURES[slug](t, lang)
  const cjk = lang === 'zh' ? "'Microsoft YaHei UI','Yu Gothic UI'" : "'Yu Gothic UI','Microsoft YaHei UI'"
  return `<!doctype html><html lang="${lang}"><meta charset="utf-8"><style>${FONTS}
*{margin:0;box-sizing:border-box}
body{width:1600px;height:900px;overflow:hidden;position:relative;font-family:Geist,'Segoe UI',${cjk},'Leelawadee UI',sans-serif;color:#1F1E1B;background:#F5EBDD}
h1{position:absolute;left:64px;top:36px;width:1472px;height:84px;display:flex;align-items:center;font-weight:600;font-size:60px;line-height:1.15;letter-spacing:-.025em;white-space:nowrap}
h1 b{font-weight:600;color:#D92B2B;white-space:pre}
.card{position:absolute;background:#fff;border-radius:18px;box-shadow:0 10px 28px rgba(70,50,25,.13),0 2px 5px rgba(70,50,25,.08)}
.mark{position:absolute;right:31px;bottom:16px;font-size:19px;color:#8B8478}
svg{position:absolute;inset:0}
${css}</style><h1 data-fit><span>${t.claim.replace(/\*(.+?)\*/g, '<b>$1</b>')}</span></h1>${body}<div class="mark">ifcvieweronline.eu</div></html>`
}
/** Shrinks each [data-fit] text into its box and says what still does not fit. */
const fit = () => {
  const bad = []
  for (const e of document.querySelectorAll('[data-fit]')) {
    let px = parseFloat(getComputedStyle(e).fontSize)
    const over = () => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1
    while (over() && px > 20) { px -= 1; e.style.fontSize = `${px}px` }
    if (px < 28.8 || over()) bad.push(`"${e.textContent.trim()}" needs ${px}px`)
  }
  return bad
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--force-color-profile=srgb'] })
try {
  for (const slug of slugs) for (const lang of langs) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 })
    await page.setContent(html(slug, lang))
    await page.evaluate(() => document.fonts.ready)
    const bad = await page.evaluate(fit)
    const files = await encode(browser, await page.screenshot({ type: 'png' }))
    await page.close()
    const name = `${slug}${lang === 'en' ? '' : `-${lang}`}`
    for (const [ext, buf] of Object.entries(files)) writeFileSync(join(OUT, name + ext), buf)
    if (bad.length) process.exitCode = 1
    console.log(`${bad.length ? 'REJECT' : 'ok'} ${name}${bad.map((b) => `\n    ${b}`).join('')}`)
  }
} finally { await browser.close() }
