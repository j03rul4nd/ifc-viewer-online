// Build localized Open Graph / social-share images (1200×630) for IFC Viewer Online.
//
// One card per language: a headline, one short line, the address and a real
// capture of the viewer in that language, cropped to the model, with its Health
// Score set large enough to read when the card is shown 400 px wide.
//
// The captures are the ones of the plans page (public/screens/plans/
// wukang-health-<code>.jpg, made by scripts/seo/plan-captures/capture.cjs), so
// this script needs no running app. After recapturing them, check SCORE and CROP.
// Look, fonts and logo: brand.mjs.
//
// Output: public/og-image-<code>.png, and public/og-image.png (= English, the
// default referenced by the root index.html).
//
// Usage:
//   node scripts/og/build-og.mjs            # all locales
//   node scripts/og/build-og.mjs zh ja th   # only the given locales
// Env:
//   CHROME_EXE  path to chrome.exe   (default: standard Windows install)

import { chromium } from 'playwright-core'
import { copyFileSync, readFileSync } from 'node:fs'
import { CHROME, SITE_LABEL, dataUri, esc, logo, pageHtml, renderCard, words } from './brand.mjs'

const PUB = 'public'
const capture = (code) => `${PUB}/screens/plans/wukang-health${code === 'en' ? '' : `-${code}`}.jpg`
/** The Health Score the capture shows for this model, in every language. */
const SCORE = 83
/** The app's own word for that score, as the capture shows it. */
const grade = (code) => JSON.parse(readFileSync(`src/locales/${code}/validation.json`, 'utf8')).summary.grade.good
/** The model in the 2880×1800 capture, shown at half size (one capture pixel per image pixel). */
const CROP = { x: 625, y: 96, w: 1250, h: 908 }

// ── Per-locale copy ─────────────────────────────────────────────────────
// title : headline        accent : its last words, in teal        sub : one short line
const LOCALES = {
  en: {
    title: 'View & validate IFC models', accent: 'in your browser',
    sub: 'Free BIM viewer, validator & editor.',
  },
  es: {
    title: 'Visualiza y valida modelos IFC', accent: 'en tu navegador',
    sub: 'Visor, validador y editor BIM gratis.',
  },
  fr: {
    title: 'Visualisez et validez vos modèles IFC', accent: 'dans votre navigateur',
    sub: 'Visionneuse, validateur et éditeur BIM gratuits.',
  },
  de: {
    title: 'IFC-Modelle ansehen und prüfen', accent: 'im Browser',
    sub: 'Kostenloser BIM-Viewer, Validator & Editor.',
  },
  pt: {
    title: 'Visualize e valide modelos IFC', accent: 'no seu navegador',
    sub: 'Visualizador, validador e editor BIM grátis.',
  },
  it: {
    title: 'Visualizza e valida modelli IFC', accent: 'nel tuo browser',
    sub: 'Visualizzatore, validatore ed editor BIM gratuiti.',
  },
  ca: {
    title: 'Visualitza i valida models IFC', accent: 'al teu navegador',
    sub: 'Visor, validador i editor BIM gratuït.',
  },
  zh: {
    title: '查看并校验 IFC 模型', accent: '就在浏览器中',
    sub: '免费的 BIM 查看器、校验器和编辑器。',
  },
  ja: {
    title: 'IFCモデルを表示・検証', accent: 'ブラウザだけで',
    sub: '無料のBIMビューア・検証・編集ツール。',
  },
  th: {
    title: 'ดูและตรวจสอบโมเดล IFC', accent: 'ในเบราว์เซอร์ของคุณ',
    sub: 'โปรแกรมดู ตรวจสอบ และแก้ไข BIM ฟรี',
  },
}

const wanted = process.argv.slice(2).filter((a) => LOCALES[a])
const codes = wanted.length ? wanted : Object.keys(LOCALES)
const log = (...a) => console.log('[og]', ...a)

const CSS = `
.left{position:absolute;left:64px;top:56px;bottom:56px;width:470px;display:flex;flex-direction:column}
h1{font-size:64px;line-height:1.04;letter-spacing:-.045em;margin:auto 0 24px}
h1 .accent{display:inline-block;color:var(--teal)}
:is(:lang(zh),:lang(ja)) h1{letter-spacing:0;line-height:1.2}
:lang(th) h1{font-size:58px;letter-spacing:0;line-height:1.3}
.sub{font-size:27px;line-height:1.35;color:var(--dim);margin-bottom:auto;text-wrap:pretty}
.shot{position:absolute;right:0;top:0;width:625px;height:630px;background:var(--surface);border-left:1px solid var(--border);overflow:hidden}
.view{position:absolute;left:0;top:0;width:625px;height:454px;background-size:1440px 900px;background-position:${-CROP.x / 2}px ${-CROP.y / 2}px}
.score{position:absolute;left:0;right:0;bottom:0;height:176px;padding:0 36px;background:var(--surface);border-top:1px solid var(--border);display:flex;align-items:center;gap:22px}
.score b{font-size:112px;font-weight:600;letter-spacing:-.05em;line-height:1;color:#206B38}
.score span{font-size:44px;font-weight:600;line-height:1.2;color:#206B38}
.score i{font-style:normal;color:var(--dim);font-size:30px;font-weight:400}`

const cardHtml = (code) => {
  const L = LOCALES[code]
  return pageHtml(code, CSS, `
  <div class="left">
    <div class="brand">${logo(66)}IFC Viewer Online</div>
    <h1 data-fit data-lines="4">${words(L.title)} <span class="accent">${words(L.accent)}</span></h1>
    <div class="sub" data-fit>${words(L.sub)}</div>
    <div class="url">${SITE_LABEL}</div>
  </div>
  <div class="shot">
    <div class="view" style="background-image:url(${dataUri(capture(code))})"></div>
    <div class="score"><b>${SCORE}</b><span>${esc(grade(code))}<br><i>Health Score 0–100</i></span></div>
  </div>`)
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--force-color-profile=srgb'] })
try {
  for (const code of codes) {
    const out = `${PUB}/og-image-${code}.png`
    try {
      await renderCard(browser, { lang: code, html: cardHtml(code), out, scale: 2, colours: 200 })
      log(code, '→', out)
      if (code === 'en') copyFileSync(out, `${PUB}/og-image.png`)
    } catch (e) {
      log(code, 'FAILED:', e.message.slice(0, 200))
      process.exitCode = 1
    }
  }
} finally {
  await browser.close()
}
