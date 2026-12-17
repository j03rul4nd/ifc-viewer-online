// The pictures of the three articles on project mail, once per language: the
// real templates rendered with their sample data, then laid out on a plain ground.
//   node scripts/mail/blog-pictures.mjs [--lang de,fr] [--only mail-templates-hero] [--out public/blog/images]
// Writes <name>[-<lang>].jpg, .webp and -800.webp. Needs Chrome (CHROME_PATH) and ffmpeg.
import { createServer } from 'vite'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d }
const LANGS = arg('lang', 'en,es,de,fr,pt,it,ca,zh,ja,th').split(',')
const ONLY = arg('only', '').split(',').filter(Boolean)
const OUT = resolve(arg('out', 'public/blog/images'))
const root = process.cwd()

// A piece is one e-mail: template, where it goes, the width it is drawn at and how much of it shows.
// `view` is the width it is rendered at: 640 is the letter itself on a desktop, 375 a phone.
const PAPER = '#e3e2dd', INK = '#171612'
const PICTURES = {
  'mail-templates-hero': { w: 1640, h: 924, bg: PAPER, pieces: [
    { t: 'milestone-cert', x: 56, y: 70, w: 360, h: 731, view: 640 },
    { t: 'weekly', x: 444, y: 40, w: 360, h: 731, view: 640 },
    { t: 'new-version', x: 832, y: 90, w: 360, h: 731, view: 640 },
    { t: 'monthly', x: 1220, y: 55, w: 360, h: 731, view: 640 },
  ] },
  'mail-desktop-phone-dark': { w: 1640, h: 1060, bg: PAPER, pieces: [
    { t: 'weekly', x: 60, y: 60, w: 640, h: 1000, view: 640 },
    { t: 'weekly', x: 760, y: 60, w: 330, h: 836, view: 375 },
    { t: 'weekly', x: 1140, y: 60, w: 440, h: 688, view: 640, dark: true },
  ] },
  'mail-phones-trades': { w: 1640, h: 1180, bg: INK, pieces: [
    { t: 'eir-reminder', x: 140, y: 60, w: 420, h: 1120, view: 375 },
    { t: 'clashes-bcf', x: 620, y: 60, w: 420, h: 1120, view: 375 },
    { t: 'rfi', x: 1100, y: 60, w: 420, h: 1120, view: 375 },
  ] },
  'mail-client-milestone': { w: 1280, h: 2900, bg: PAPER, pieces: [{ t: 'milestone-cert', x: 0, y: 0, w: 1280, h: 2900, view: 640 }] },
  'mail-trade-version-change': { w: 1280, h: 2700, bg: PAPER, pieces: [{ t: 'new-version', x: 0, y: 0, w: 1280, h: 2700, view: 640 }] },
  'mail-weekly-report-top': { w: 1280, h: 1900, bg: PAPER, pieces: [{ t: 'weekly', x: 0, y: 0, w: 1280, h: 1900, view: 640 }] },
}

const vite = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const { templateById, samplePublication } = await vite.ssrLoadModule('/src/components/workspace/sections/mail/editorial/templates.ts')
const { renderIssue } = await vite.ssrLoadModule('/src/components/workspace/sections/mail/editorial/render.ts')
await vite.close()

const tmp = mkdtempSync(join(tmpdir(), 'mail-'))
const base = pathToFileURL(join(root, 'public')).href
const ff = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a])
mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: true })

/** One e-mail as a picture of the letter itself, without the ground around it. */
async function letter(p, lang) {
  const pub = samplePublication(lang)
  const file = join(tmp, `${p.t}-${lang}.html`)
  writeFileSync(file, renderIssue(templateById(p.t).build({ lang, pub, base }), pub, { lang, unsubscribeUrl: 'https://www.ifcvieweronline.eu/u/preview' }).html)
  const view = p.view === 640 ? 720 : p.view
  const ctx = await browser.newContext({ viewport: { width: view, height: 900 }, colorScheme: p.dark ? 'dark' : 'light', deviceScaleFactor: 2, locale: lang })
  const page = await ctx.newPage()
  await page.goto(pathToFileURL(file).href, { waitUntil: 'load' })
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  if (over > 0) console.warn(`  ! ${p.t} ${lang} ${p.view}: ${over}px wider than the screen`)
  const full = await page.evaluate(() => document.documentElement.scrollHeight)
  const top = p.view === 640 ? await page.evaluate(() => Math.min(...[...document.querySelectorAll('table')].filter((t) => Math.round(t.getBoundingClientRect().width) === 640).map((t) => t.getBoundingClientRect().top))) : 0
  const height = Math.min(full - top, Math.ceil((p.h * p.view) / p.w))
  const png = await page.screenshot({ fullPage: true, clip: { x: (view - p.view) / 2, y: top, width: p.view, height } })
  await ctx.close()
  return { png, h: Math.round((height * p.w) / p.view) }
}

for (const lang of LANGS) for (const [name, pic] of Object.entries(PICTURES)) {
  if (ONLY.length && !ONLY.includes(name)) continue
  const cards = []
  for (const p of pic.pieces) {
    const { png, h } = await letter(p, lang)
    cards.push(`<img style="left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${h}px" src="data:image/png;base64,${png.toString('base64')}">`)
  }
  const ctx = await browser.newContext({ viewport: { width: pic.w, height: pic.h }, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  await page.setContent(`<style>body{margin:0;background:${pic.bg};overflow:hidden}img{position:absolute;box-shadow:0 12px 36px rgba(0,0,0,.18)}</style>${cards.join('')}`, { waitUntil: 'load' })
  const src = join(tmp, 'shot.png')
  writeFileSync(src, await page.screenshot())
  await ctx.close()
  const to = join(OUT, name + (lang === 'en' ? '' : `-${lang}`))
  ff('-i', src, '-q:v', '3', `${to}.jpg`)
  ff('-i', src, '-c:v', 'libwebp', '-quality', '82', `${to}.webp`)
  ff('-i', src, '-vf', 'scale=800:-2:flags=lanczos', '-c:v', 'libwebp', '-quality', '82', `${to}-800.webp`)
  console.log('ok  ', name, lang)
}
await browser.close()
rmSync(tmp, { recursive: true, force: true })
