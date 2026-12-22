// Generates the localized "Embed builder" pages into public/embed/.
//   en → public/embed/index.html ; xx → public/embed/<xx>/index.html
// Paste a link, see the model as visitors will, copy the code for the platform.
//
//   copy.mjs              the words, ten languages
//   client/embed-core.js  what a link is, the viewer URL, the code (tested)
//   client/builder.js     the page
//
//   node scripts/embed/build-embed-pages.mjs  (runs as part of `npm run build:embed`)

import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { COPY } from './copy.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = resolve(ROOT, 'public/embed')
const LANGS = ['en', 'es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th']
const LANG_LABEL = { en: 'English', es: 'Español', de: 'Deutsch', fr: 'Français', pt: 'Português', it: 'Italiano', ca: 'Català', zh: '中文', ja: '日本語', th: 'ไทย' }

// Accent colour, language, automatic.
const LABEL = {
  en: ['Accent colour', 'Viewer language', 'Auto'],
  es: ['Color de acento', 'Idioma del visor', 'Auto'],
  de: ['Akzentfarbe', 'Viewer-Sprache', 'Auto'],
  fr: ['Couleur d’accent', 'Langue du visualiseur', 'Auto'],
  pt: ['Cor de destaque', 'Idioma do visualizador', 'Auto'],
  it: ['Colore d’accento', 'Lingua del viewer', 'Auto'],
  ca: ['Color d’accent', 'Idioma del visor', 'Automàtic'],
  zh: ['强调色', '查看器语言', '自动'],
  ja: ['アクセントカラー', 'ビューアの言語', '自動'],
  th: ['สีเน้น', 'ภาษาของตัวแสดงผล', 'อัตโนมัติ'],
}

// What the embed opens with (one deep link, see docs/EMBED_URL_PARAMS.md).
// Label + option names per language; START_VALUES are the query it adds.
const START_VALUES = ['', 'drawings=plan', 'map=1', 'map=xray', 'analysis=year:passive', 'flood=storm']
const START = {
  en: ['Open with', 'Nothing extra', 'Floor-plan drawing beside the model', 'On the map', 'Underground view (x-ray)', 'Solar analysis (year)', 'Rain-flood (storm)'],
  es: ['Abrir con', 'Nada más', 'Plano de planta junto al modelo', 'En el mapa', 'Vista subterránea (rayos X)', 'Análisis solar (año)', 'Inundación por lluvia (tormenta)'],
  de: ['Öffnen mit', 'Nichts weiter', 'Grundriss neben dem Modell', 'Auf der Karte', 'Untergrundansicht (Röntgen)', 'Solaranalyse (Jahr)', 'Starkregenflut (Gewitter)'],
  fr: ['Ouvrir avec', 'Rien de plus', 'Plan d’étage à côté du modèle', 'Sur la carte', 'Vue souterraine (rayons X)', 'Analyse solaire (année)', 'Inondation pluviale (orage)'],
  pt: ['Abrir com', 'Nada mais', 'Planta ao lado do modelo', 'No mapa', 'Vista subterrânea (raio X)', 'Análise solar (ano)', 'Inundação por chuva (tempestade)'],
  it: ['Apri con', 'Nient’altro', 'Pianta accanto al modello', 'Sulla mappa', 'Vista sotterranea (raggi X)', 'Analisi solare (anno)', 'Allagamento da pioggia (temporale)'],
  ca: ['Obre amb', 'Res més', 'Planta al costat del model', 'Al mapa', 'Vista subterrània (raigs X)', 'Anàlisi solar (any)', 'Inundació per pluja (tempesta)'],
  zh: ['打开时', '无附加', '模型旁的平面图', '在地图上', '地下视图（透视）', '日照分析（全年）', '降雨内涝（暴雨）'],
  ja: ['開くときに', '追加なし', 'モデル横に平面図', '地図上に', '地下ビュー（透視）', '日射解析（年間）', '豪雨浸水（嵐）'],
  th: ['เปิดพร้อม', 'ไม่มีเพิ่มเติม', 'แปลนพื้นข้างโมเดล', 'บนแผนที่', 'มุมมองใต้ดิน (เอ็กซ์เรย์)', 'วิเคราะห์แสงอาทิตย์ (ทั้งปี)', 'น้ำท่วมจากฝน (พายุ)'],
}

// Scene background (`?bg=`, see docs/EMBED_URL_PARAMS.md). Label + preset
// names per language; the value is the same preset id the app parses.
const BG = {
  en: ['Background', 'Default (dark)', 'White', 'Paper', 'Blueprint', 'Sky'],
  es: ['Fondo', 'Por defecto (oscuro)', 'Blanco', 'Papel', 'Plano', 'Cielo'],
  de: ['Hintergrund', 'Standard (dunkel)', 'Weiß', 'Papier', 'Blaupause', 'Himmel'],
  fr: ['Arrière-plan', 'Par défaut (sombre)', 'Blanc', 'Papier', 'Plan bleu', 'Ciel'],
  pt: ['Fundo', 'Predefinido (escuro)', 'Branco', 'Papel', 'Planta', 'Céu'],
  it: ['Sfondo', 'Predefinito (scuro)', 'Bianco', 'Carta', 'Cianografia', 'Cielo'],
  ca: ['Fons', 'Per defecte (fosc)', 'Blanc', 'Paper', 'Plànol', 'Cel'],
  zh: ['背景', '默认（深色）', '白色', '纸张', '蓝图', '天空'],
  ja: ['背景', '既定（ダーク）', '白', '紙', '青図', '空'],
  th: ['พื้นหลัง', 'ค่าเริ่มต้น (มืด)', 'ขาว', 'กระดาษ', 'พิมพ์เขียว', 'ท้องฟ้า'],
}
const BG_VALUES = ['', 'white', 'paper', 'blueprint', 'sky']

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c')

// ── Addresses ────────────────────────────────────────────────────────────────
const SITE_URL = 'https://www.ifcvieweronline.eu'
const pre = (l) => (l === 'en' ? '' : `/${l}`)
const pagePath = (l) => `/embed/${l === 'en' ? '' : `${l}/`}`
const EXAMPLES = { en: 'ifc-viewer-examples', es: 'ejemplos-visor-ifc', de: 'ifc-viewer-beispiele', fr: 'exemples-visionneuse-ifc', pt: 'exemplos-visualizador-ifc', it: 'esempi-visualizzatore-ifc', ca: 'exemples-visor-ifc', zh: 'ifc-viewer-examples', ja: 'ifc-viewer-examples', th: 'ifc-viewer-examples' }
const INTEGRATIONS = { es: 'integraciones', de: 'integrationen', pt: 'integracoes', it: 'integrazioni', ca: 'integracions' }
const examplesPath = (l) => `${pre(l)}/${EXAMPLES[l]}/`
const WP_PLUGIN = 'https://wordpress.org/plugins/bimo-ifc-viewer/'

// ── The site's shared header, next step and colours ──────────────────────────
// landing-chrome.ts owns them, but this script runs under plain Node (the
// Docker build is Node 20, no TypeScript): take them from a landing it has
// already processed. embed-pages.test.ts checks that both still agree.
function chrome(lang) {
  const html = readFileSync(resolve(ROOT, 'public', examplesPath(lang).slice(1), 'index.html'), 'utf8').replace(/\r\n/g, '\n')
  const take = (re, what) => {
    const m = re.exec(html)
    if (!m) throw new Error(`embed pages: no ${what} in ${examplesPath(lang)}`)
    return m[0]
  }
  return {
    themeHead: take(/<script data-landing-chrome>try[\s\S]*?<\/script>/, 'theme script'),
    css: take(/<style data-landing-chrome>[\s\S]*?<\/style>/, 'chrome CSS'),
    header: take(/<header class="lc-top[\s\S]*?<\/header>/, 'header')
      .replace(/ aria-current="page"/g, '').replace(/ sn-here/g, ''), // the marks belong to the page it comes from
    next: take(/<section class="lc-next"[\s\S]*?<\/section>/, 'next step'),
    themeSwitch: take(/<script data-landing-chrome>\(function[\s\S]*?<\/script>/, 'header script'),
  }
}

const HERO = { file: 'images/landings/ifc-viewer-hotel-model', w: 1600, h: 900 }
const SAMPLES = [
  { key: 's2', thumb: 'hotel-vela', src: 'models/hotel-vela/BCN-IVO-ZZ-XX-M3-A-0002.ifc' },
  { key: 's1', thumb: 'sample-house', src: 'https://raw.githubusercontent.com/youshengCode/IfcSampleFiles/main/Ifc4_SampleHouse.ifc' },
  { key: 's3', thumb: 'torre-poblenou', src: 'models/torre-poblenou/BCN-IVO-ZZ-XX-M3-Z-0002.ifc' },
  // The Barcelona demo scene (docs/DEMOS.md). A twin is shown to clients.
  { key: 's4', thumb: 'scene-barcelona-placa-catalunya', src: 'scenes/barcelona-placa-catalunya.scene.json', ui: 'client' },
]
const LAYOUTS = ['article', 'minimal', 'client', 'kiosk', 'full']
const PLATFORMS = ['html', 'wordpress', 'react', 'component', 'notion', 'sharepoint', 'powerbi', 'link']
const PLATFORM_NAME = { html: 'HTML', wordpress: 'WordPress', react: 'React', component: 'Web component', notion: 'Notion', sharepoint: 'SharePoint', powerbi: 'Power BI' }
const VIEWS = ['', 'iso', 'top', 'front', 'back', 'left', 'right']
const STATUS = ['hint', 'checking', 'ok', 'okScene', 'okTour', 'fixed', 'invalid', 'blocked', 'cors', 'http', 'page', 'mixed', 'needUrl', 'openModel', 'copy', 'copied']

const NGINX = `location ~* \\.(ifc|ifczip|json)$ {
  add_header Access-Control-Allow-Origin "*";
}`
const APACHE = `<FilesMatch "\\.(ifc|ifczip|json)$">
  Header set Access-Control-Allow-Origin "*"
</FilesMatch>`
const BUCKET = `[{ "AllowedOrigins": ["*"], "AllowedMethods": ["GET", "HEAD"], "AllowedHeaders": ["*"] }]`

// Only --lc-* colours (landing-chrome's tokens): the page follows the site's
// light and dark themes.
const CSS = `
*{box-sizing:border-box}
body{margin:0;font:16px/1.6 Geist,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:1120px;margin:0 auto;padding:36px 16px 64px}
a{color:var(--lc-accent-text)}
h1{font-size:clamp(28px,4vw,40px);line-height:1.15;letter-spacing:-.02em;margin:0 0 10px;text-wrap:balance}
h2{font-size:24px;line-height:1.25;margin:0 0 8px}
h3{font-size:16px;margin:0 0 4px}
.lede{color:var(--lc-text-2);max-width:680px;margin:0 0 28px}
.sec{margin-top:64px}
.sec>p{color:var(--lc-text-2);max-width:680px;margin:0 0 20px}
:focus-visible{outline:2px solid var(--lc-accent-text);outline-offset:2px}
[hidden]{display:none!important}
.b{display:grid;grid-template-columns:minmax(0,380px) minmax(0,1fr);gap:32px;align-items:start}
.b>*{min-width:0}
.out{position:sticky;top:76px}
fieldset{border:0;margin:24px 0 0;padding:0;min-width:0}
legend,.lab{display:block;font-size:14px;font-weight:600;padding:0;margin:0 0 6px}
input[type=text],input[type=number],select{width:100%;height:44px;padding:0 12px;border:1px solid var(--lc-line);border-radius:var(--r-ctl);background:var(--lc-panel);color:var(--lc-text);font:inherit;font-size:15px}
.small{font-size:13px;color:var(--lc-text-3);margin:6px 0 0}
#status{font-size:14px;margin:8px 0 0;min-height:22px;color:var(--lc-text-2)}
#status[data-kind=ok]{color:var(--lc-ok)}
#status[data-kind=bad]{color:var(--lc-warn)}
.samples{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.samples button{display:block;align-self:start;padding:0;border:0;background:none;color:var(--lc-text-2);font:inherit;font-size:13px;line-height:1.3;text-align:left;cursor:pointer}
.samples img{display:block;width:100%;height:auto;border-radius:var(--r-media);margin-bottom:4px;outline:2px solid transparent;outline-offset:1px}
.samples [aria-pressed=true]{color:var(--lc-text)}
.samples [aria-pressed=true] img{outline-color:var(--lc-accent-text)}
.lay{display:block;position:relative;padding:9px 12px 9px 38px;border:1px solid var(--lc-line);margin-top:-1px;cursor:pointer;font-size:15px;line-height:1.35}
.lay:first-of-type{border-radius:var(--r-media) var(--r-media) 0 0}
.lay:last-of-type{border-radius:0 0 var(--r-media) var(--r-media)}
.lay input{position:absolute;left:12px;top:12px;margin:0;width:16px;height:16px;accent-color:var(--lc-accent)}
.lay span{display:block;font-size:13px;color:var(--lc-text-3)}
.lay:has(:checked){background:var(--lc-panel);border-color:var(--lc-accent-text);z-index:1}
details{margin-top:24px;border-top:1px solid var(--lc-line);border-bottom:1px solid var(--lc-line)}
summary{padding:12px 0;font-size:15px;font-weight:600;cursor:pointer}
.chk{display:flex;gap:10px;align-items:center;min-height:40px;font-size:15px;cursor:pointer}
.chk input{width:18px;height:18px;margin:0;flex:none;accent-color:var(--lc-accent)}
.two{display:grid;grid-template-columns:1fr 1fr;gap:14px;padding:10px 0 18px}
.two .wide{grid-column:1/-1}
input[type=color]{width:100%;height:44px;padding:4px;border:1px solid var(--lc-line);border-radius:var(--r-ctl);background:var(--lc-panel)}
.bar{display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin-bottom:8px}
.bar button,.bar a{min-height:36px;padding:0 10px;border:0;border-radius:var(--r-ctl);background:none;color:var(--lc-text-2);font:inherit;font-size:14px;cursor:pointer}
.bar a{margin-left:auto;display:inline-flex;align-items:center}
.bar [aria-pressed=true]{background:var(--lc-panel);color:var(--lc-text)}
#stage{position:relative;height:min(520px,70vh);margin:0 auto;border-radius:var(--r-media);overflow:hidden;background:var(--lc-panel);transition:max-width .25s}
#stage iframe,#poster,#poster img{position:absolute;inset:0;width:100%;height:100%;border:0}
#poster img{object-fit:cover}
#play{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);min-height:48px;padding:0 22px;border:0;border-radius:var(--r-ctl);background:var(--lc-accent);color:var(--lc-on-accent);font:inherit;font-weight:600;cursor:pointer}
.tabs{display:flex;gap:4px;overflow-x:auto;margin:6px 0 10px}
.tabs button{flex:none;min-height:40px;padding:0 12px;border:0;border-bottom:2px solid transparent;background:none;color:var(--lc-text-2);font:inherit;font-size:14px;cursor:pointer}
.tabs [aria-selected=true]{color:var(--lc-text);border-color:var(--lc-accent-text);font-weight:600}
.codehead{margin:24px 0 0}
pre{margin:0;padding:14px;border:1px solid var(--lc-line);border-radius:var(--r-media);background:var(--lc-panel);color:var(--lc-text);font:13px/1.55 ui-monospace,SFMono-Regular,Menlo,monospace;white-space:pre-wrap;overflow-wrap:anywhere;overflow:auto}
#code{max-height:230px}
.act{display:flex;gap:14px;align-items:flex-start;margin-top:12px}
.act p{margin:0;font-size:14px;color:var(--lc-text-2)}
#copy{flex:none;min-width:104px;min-height:44px;padding:0 18px;border:0;border-radius:var(--r-ctl);background:var(--lc-accent);color:var(--lc-on-accent);font:inherit;font-weight:600;cursor:pointer}
#copy:disabled{opacity:.5;cursor:default}
.where{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:40px;margin:0}
.where>div{padding:16px 0;border-top:1px solid var(--lc-line)}
.where p{margin:0 0 4px;font-size:15px;color:var(--lc-text-2)}
.where a{font-size:14px}
.sec ul{margin:0 0 16px;padding-left:20px}
.snip{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.faq h3{margin-top:20px}
.faq p{margin:0;max-width:680px;color:var(--lc-text-2)}
.rel{display:flex;flex-wrap:wrap;gap:4px 28px;margin:0;padding:0!important;list-style:none}
.rel a{display:inline-flex;min-height:40px;align-items:center}
footer{border-top:1px solid var(--lc-line);padding:24px 16px 40px;font-size:14px}
footer nav{max-width:1120px;margin:0 auto;display:flex;flex-wrap:wrap;gap:4px 18px}
footer a{display:inline-flex;min-height:32px;align-items:center}
@media (max-width:900px){.b{grid-template-columns:minmax(0,1fr)}.out{position:static}.snip,.where{grid-template-columns:minmax(0,1fr)}#stage{height:380px}}
@media (max-width:640px){.bar [data-width]{display:none}}
@media (max-width:420px){.samples{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (prefers-reduced-motion:reduce){#stage{transition:none}}
`

function page(lang) {
  const c = COPY[lang], k = chrome(lang), bg = BG[lang], start = START[lang]
  const url = SITE_URL + pagePath(lang)
  const image = `${SITE_URL}/${HERO.file}.jpg`
  const name = (p) => (p === 'link' ? c.tabLink : PLATFORM_NAME[p])
  const app = lang === 'en' ? '../' : '../../'
  const asset = lang === 'en' ? './' : '../'
  const option = (v, label) => `<option value="${esc(v)}">${esc(label)}</option>`
  const check = (id, label, on) => `<label class="chk"><input type="checkbox" id="${id}"${on ? ' checked' : ''} /> ${esc(label)}</label>`
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication', '@id': `${url}#app`, name: c.h1, url, description: c.desc, image, inLanguage: lang,
        applicationCategory: 'DeveloperApplication', operatingSystem: 'Any (web browser)', isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
        publisher: { '@type': 'Organization', name: 'IFC Viewer Online', url: `${SITE_URL}/` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'IFC Viewer Online', item: `${SITE_URL}${pre(lang)}/` },
          { '@type': 'ListItem', position: 2, name: c.h1, item: url },
        ],
      },
    ],
  }
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(c.title)}</title>
  <meta name="description" content="${esc(c.desc)}" />
  <meta name="robots" content="index,follow,max-image-preview:large" />
  <link rel="canonical" href="${url}" />
  ${LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${SITE_URL}${pagePath(l)}" />`).join('\n  ')}
  <link rel="alternate" hreflang="x-default" href="${SITE_URL}/embed/" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="IFC Viewer Online" />
  <meta property="og:url" content="${url}" />
  <meta property="og:title" content="${esc(c.title)}" />
  <meta property="og:description" content="${esc(c.desc)}" />
  <meta property="og:image" content="${image}" />
  <meta property="og:image:width" content="${HERO.w}" />
  <meta property="og:image:height" content="${HERO.h}" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="modulepreload" href="${asset}embed-core.js" />
  <script type="application/ld+json">${json(ld)}</script>
  <link rel="stylesheet" href="/fonts.css" />
  <style>${CSS}</style>
  ${k.themeHead}
  ${k.css}
</head>
<body>
  ${k.header}
  <main>
    <h1>${esc(c.h1)}</h1>
    <p class="lede">${esc(c.lede)}</p>

    <div class="b" id="builder" data-app="${app}">
      <div id="options">
        <label class="lab" for="source">${esc(c.source)}</label>
        <input type="text" inputmode="url" id="source" value="${SITE_URL}/${SAMPLES[0].src}" spellcheck="false" autocomplete="off" aria-describedby="status source-hint" />
        <p id="status" role="status"></p>
        <p class="small" id="source-hint">${esc(c.sourceHint)}</p>

        <fieldset>
          <legend>${esc(c.samples)}</legend>
          <div class="samples">
            ${SAMPLES.map((s) => `<button type="button" data-sample="${esc(s.src)}"${s.ui ? ` data-ui="${s.ui}"` : ''} aria-pressed="false"><img src="/demo-thumbs/${s.thumb}.jpg" width="640" height="400" alt="" loading="lazy" />${esc(c[s.key])}</button>`).join('\n            ')}
          </div>
        </fieldset>

        <fieldset>
          <legend>${esc(c.layout)}</legend>
          ${LAYOUTS.map((l, i) => `<label class="lay"><input type="radio" name="ui" value="${l}"${i === 0 ? ' checked' : ''} />${esc(c[l])}<span>${esc(c[`${l}D`])}</span></label>`).join('\n          ')}
        </fieldset>

        <details>
          <summary>${esc(c.more)}</summary>
          ${check('click', c.click)}
          ${check('validate', c.validate, true)}
          ${check('panel', c.panel)}
          ${check('turntable', c.turntable)}
          ${check('wheel', c.wheel)}
          <div class="two">
            <div><label class="lab" for="accent">${esc(LABEL[lang][0])}</label><input type="color" id="accent" value="#0a8481" /></div>
            <div><label class="lab" for="bg">${esc(bg[0])}</label><select id="bg">${BG_VALUES.map((v, i) => option(v, bg[i + 1])).join('')}</select></div>
            <div><label class="lab" for="view">${esc(c.view)}</label><select id="view">${VIEWS.map((v) => option(v, c[v || 'v0'])).join('')}</select></div>
            <div><label class="lab" for="lang">${esc(LABEL[lang][1])}</label><select id="lang">${option('', LABEL[lang][2])}${LANGS.map((l) => option(l, LANG_LABEL[l])).join('')}</select></div>
            <div class="wide"><label class="lab" for="start">${esc(start[0])}</label><select id="start">${START_VALUES.map((v, i) => option(v, start[i + 1])).join('')}</select></div>
            <div><label class="lab" for="height">${esc(c.height)}</label><input type="number" id="height" value="520" min="240" max="2000" step="20" /></div>
            <div class="wide"><label class="lab" for="title">${esc(c.name)}</label><input type="text" id="title" maxlength="120" placeholder="IFC model viewer" /></div>
          </div>
        </details>
      </div>

      <div class="out">
        <div class="bar">
          <button type="button" data-width="none" aria-pressed="true">${esc(c.desktop)}</button>
          <button type="button" data-width="600px" aria-pressed="false">${esc(c.tablet)}</button>
          <button type="button" data-width="375px" aria-pressed="false">${esc(c.phone)}</button>
          <a id="open" href="/" target="_blank" rel="noopener" hidden>${esc(c.open)}</a>
        </div>
        <div id="stage">
          <div id="poster"><img src="/${HERO.file}-800.webp" srcset="/${HERO.file}-800.webp 800w, /${HERO.file}-1600.webp 1600w" sizes="(max-width:900px) 100vw, 700px" width="${HERO.w}" height="${HERO.h}" alt="" fetchpriority="high" /><button type="button" id="play">${esc(c.load)}</button></div>
          <iframe id="preview" title="${esc(c.openModel)}" allow="fullscreen" hidden></iframe>
        </div>

        <p class="lab codehead" id="codefor">${esc(c.codeFor)}</p>
        <div class="tabs" role="tablist" aria-labelledby="codefor">
          ${PLATFORMS.map((p, i) => `<button type="button" role="tab" id="tab-${p}" data-platform="${p}" aria-controls="codepanel" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${esc(name(p))}</button>`).join('\n          ')}
        </div>
        <div id="codepanel" role="tabpanel" aria-labelledby="tab-html">
          <pre id="code" tabindex="0"></pre>
          <div class="act">
            <button type="button" id="copy">${esc(c.copy)}</button>
            <div>${PLATFORMS.map((p, i) => `<p data-steps="${p}"${i ? ' hidden' : ''}>${esc(c[p])}</p>`).join('')}</div>
          </div>
        </div>
      </div>
    </div>

    <section class="sec">
      <h2>${esc(c.whereH)}</h2>
      <p>${esc(c.whereP)}</p>
      <div class="where">
        ${PLATFORMS.map((p) => `<div><h3>${esc(name(p))}</h3><p>${esc(c[p])}</p><a href="#builder" data-use="${p}" aria-label="${esc(`${c.use}: ${name(p)}`)}">${esc(c.use)}</a></div>`).join('\n        ')}
      </div>
    </section>

    <section class="sec" id="hosting">
      <h2>${esc(c.hostH)}</h2>
      <p>${esc(c.hostP)}</p>
      <h3>${esc(c.hostYes)}</h3>
      <ul>${['own', 'github', 'dropbox', 'bucket'].map((x) => `<li>${esc(c[x])}</li>`).join('')}</ul>
      <p>${esc(c.hostNo)}</p>
      <h3>${esc(c.corsH)}</h3>
      <p>${esc(c.corsP)}</p>
      <div class="snip">
        <div><h3>nginx</h3><pre>${esc(NGINX)}</pre></div>
        <div><h3>Apache</h3><pre>${esc(APACHE)}</pre></div>
        <div><h3>S3, R2</h3><pre>${esc(BUCKET)}</pre></div>
      </div>
    </section>

    <section class="sec faq">
      <h2>${esc(c.faqH)}</h2>
      ${[1, 2, 3, 4, 5].map((i) => `<h3>${esc(c[`q${i}`])}</h3><p>${esc(c[`a${i}`])}</p>`).join('\n      ')}
    </section>

    <section class="sec">
      <h2>${esc(c.relH)}</h2>
      <ul class="rel">
        <li><a href="${pre(lang)}/blog/embed-ifc-viewer-website/">${esc(c.relGuide)}</a></li>
        <li><a href="/sdk/${lang === 'en' ? '' : `${lang}/`}">${esc(c.relSdk)}</a></li>
        <li><a href="${pre(lang)}/${INTEGRATIONS[lang] ?? 'integrations'}/">${esc(c.relInt)}</a></li>
        <li><a href="${WP_PLUGIN}" rel="noopener">${esc(c.relWp)}</a></li>
        <li><a href="${examplesPath(lang)}">${esc(c.relEx)}</a></li>
      </ul>
    </section>
  </main>
  ${k.next}
  <footer>
    <nav>${LANGS.map((l) => `<a href="${pagePath(l)}" hreflang="${l}" lang="${l}"${l === lang ? ' aria-current="page"' : ''}>${esc(LANG_LABEL[l])}</a>`).join(' ')}</nav>
  </footer>
  <script type="application/json" id="builder-strings">${json(Object.fromEntries(STATUS.map((s) => [s, c[s]])))}</script>
  <script type="module" src="${asset}builder.js"></script>
${k.themeSwitch}
</body>
</html>
`
}

for (const lang of LANGS) {
  const dir = lang === 'en' ? OUT : resolve(OUT, lang)
  mkdirSync(dir, { recursive: true })
  writeFileSync(resolve(dir, 'index.html'), page(lang), 'utf8')
}
for (const f of ['embed-core.js', 'builder.js']) copyFileSync(resolve(ROOT, 'scripts/embed/client', f), resolve(OUT, f))
console.log(`  ✓ Embed builder: ${LANGS.length} localized pages → public/embed/{,<lang>/}index.html`)
