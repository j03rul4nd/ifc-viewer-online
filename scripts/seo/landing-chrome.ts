// ─── landing-chrome ───────────────────────────────────────────────────────────
// One header, one closing "next step" block and one set of design rules for
// every static acquisition landing in public/ (validator, Solibri alternative,
// editor, health check, examples, twins… ×10 languages).
//
// The landings come from three places (generate-tool-landings.mjs,
// build-demo-landings.ts and hand-written HTML), so instead of teaching each
// one the same markup this module post-processes the finished HTML:
//
//   1. <header>…</header> → shared header with the site menu, the account and
//      the "open the viewer" button (src/lib/site-nav, docs/SITE_NAVIGATION.md).
//   2. Before <footer>: the funnel's next step — try the demo → keep your
//      checks with a free account → see the plans.
//   3. <footer>…</footer> → shared footer (src/lib/site-nav/site-footer.ts,
//      docs/SITE_FOOTER.md); the page's own links stay in it as "Related pages".
//   4. CSS: every font-size under 13 px in the page's own <style> is raised to
//      13 px, and gradient-filled text becomes a flat token colour.
//
// It is idempotent: running it on its own output changes nothing, which is
// what the test uses to prove public/ is in sync.
//
// Usage (after any landing generator):
//   npx tsx scripts/seo/landing-chrome.ts

import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join, relative, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pricingPath } from '../../src/lib/pricing/pricing-paths'
import { THEMES, SITE_HEADER_CSS, siteHeaderHtml, siteHeaderScript, siteNav, homePath } from '../../src/lib/site-nav/site-nav'
import { SITE_FOOTER_CSS, footerColumns, siteFooterHtml, type FooterLink } from '../../src/lib/site-nav/site-footer'

export { THEMES }
export const LANGS = ['en', 'es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th'] as const
export type Lang = (typeof LANGS)[number]
export const MIN_FONT_PX = 13

/**
 * Colour tokens of docs/COLOR_SYSTEM.md, dark and light, the same values and the
 * same switch as /pricing/ (prefers-color-scheme, overridden by localStorage
 * 'lp-theme' → <html data-theme>). Colours live only here: every literal colour
 * in a landing's own CSS is rewritten to one of these variables.
 */
export type Token = keyof typeof THEMES.dark
const v = (t: Token) => `var(--lc-${t})`
/** Kept for callers that want the dark value of a role. */
export const TOKENS = {
  canvas: v('canvas'), panel: v('panel'), line: v('line'), text: v('text'), text2: v('text-2'), text3: v('text-3'),
  accent: v('accent'), onAccent: v('on-accent'), accentText: v('accent-text'),
} as const

const block = (t: Record<string, string>) => Object.entries(t).map(([k, x]) => `--lc-${k}:${x}`).join(';')
export const TOKEN_CSS = `:root{${block(THEMES.dark)};color-scheme:dark}
@media (prefers-color-scheme: light){:root:not([data-theme="dark"]){${block(THEMES.light)};color-scheme:light}}
:root[data-theme="light"]{${block(THEMES.light)};color-scheme:light}
html,body{background:${v('canvas')}!important;color:${v('text')}}
select option,select optgroup{background-color:${v('panel')};color:${v('text')}}`

/** Literal colours found in the landings → the role they play. */
const HEX: Record<string, Token> = {
  '100f0c': 'canvas', '111216': 'canvas', '0f0f13': 'canvas', '111': 'canvas', '181714': 'panel', '34332e': 'line',
  ecebe7: 'text', b2b1ab: 'text-2', '94928d': 'text-3', '0a8481': 'accent', '55cac3': 'accent-text',
  a5aef0: 'accent-text', '9aa4ee': 'accent-text', '8b96e9': 'accent-text', '4f5abf': 'accent', e8e8f0: 'text', '7ed3a0': 'ok', f5c16b: 'warn', ff8082: 'danger', '6f7be0': 'accent-text', '52c41a': 'ok', '4caf82': 'ok', e9a23b: 'warn', dc3545: 'danger',
}
const RGB: Record<string, Token> = {
  '255,255,255': 'ink', '10,132,129': 'accent', '85,202,195': 'accent-text', '82,196,26': 'ok', '233,162,59': 'warn', '220,53,69': 'danger', '0,0,0': 'shadow', '245,166,35': 'warn', '255,77,79': 'danger',
}
const pct = (a: number) => `${Math.round(a * 1000) / 10}%`

/** Rewrite the colours of one declaration list (a rule body or a style="" value). */
export function tokenizeDecls(body: string): string {
  const onAccent = /background(?:-color)?:\s*(?:#0a8481|var\(--lc-accent\))/i.test(body)
  return body.replace(/([a-z-]+)(\s*:\s*)([^;]*)/gi, (m, prop: string, sep: string, val: string) => {
    const isText = prop.toLowerCase() === 'color' || prop.toLowerCase() === 'fill'
    const out = val
      .replace(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi, (h, x: string) => {
        const k = x.toLowerCase()
        if (k === 'fff' || k === 'ffffff') return onAccent && isText ? v('on-accent') : isText ? v('text') : v('on-accent')
        const t = HEX[k]
        return t ? v(isText && t === 'accent' ? 'accent-text' : t) : h
      })
      .replace(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)/g, (r, a: string, b: string, c: string, al?: string) => {
        const t = RGB[`${a},${b},${c}`]
        if (!t) return r
        const alpha = al === undefined ? 1 : +al
        if (t === 'ink' && isText) return onAccent ? v('on-accent') : v(alpha >= 0.7 ? 'text' : alpha >= 0.5 ? 'text-2' : 'text-3')
        if (isText) return v(t === 'accent' ? 'accent-text' : t)
        if (alpha >= 1) return v(t)
        // Tints of a hue are lighter in the light theme (--lc-tint), so text on them keeps AA.
        return t === 'ink' || t === 'shadow' ? `color-mix(in srgb,${v(t)} ${pct(alpha)},transparent)` : `color-mix(in srgb,${v(t)} calc(${pct(alpha)} * var(--lc-tint)),transparent)`
      })
    return out === val ? m : `${prop}${sep}${out}`
  })
}

/** Rewrite every literal colour in a stylesheet, rule by rule. */
export function tokenizeCss(css: string): string {
  return css.replace(/\{([^{}]*)\}/g, (_m, body: string) => `{${tokenizeDecls(body)}}`)
}

/** Literal colours left in CSS, style="" or SVG paint attributes (the test wants none). */
export function literalColours(html: string): string[] {
  const css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1].replace(/--lc-[a-z0-9-]+:[^;}]*/g, ''))
  const attrs = [...html.matchAll(/\sstyle="([^"]*)"/g)].map((m) => m[1])
  const paint = [...html.matchAll(/\s(?:fill|stroke|stop-color)="([^"]*)"/g)].map((m) => m[1])
  return [...css, ...attrs, ...paint].flatMap((t) => t.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi) ?? [])
}

interface Copy {
  nextTitle: string; steps: [string, string][]; nextLead: string
}

export const COPY: Record<Lang, Copy> = {
  en: { nextTitle: 'Your next step', nextLead: 'Free, in your browser. Your files are not uploaded unless you choose to.',
    steps: [['Open a sample model', 'See the Health Score and the failing rules on a real IFC in under a minute.'], ['Create a free account', 'Keep your checks and share the report with your team or client.'], ['Compare the plans', 'Pro, Team and model reception for whoever receives the deliveries.']] },
  es: { nextTitle: 'Siguiente paso', nextLead: 'Gratis, en tu navegador. Tus archivos no se suben salvo que tú lo elijas.',
    steps: [['Abre un modelo de ejemplo', 'Mira el Health Score y las reglas que fallan en un IFC real en menos de un minuto.'], ['Crea una cuenta gratuita', 'Guarda tus comprobaciones y comparte el informe con tu equipo o tu cliente.'], ['Compara los planes', 'Pro, Team y recepción de modelos para quien recibe las entregas.']] },
  de: { nextTitle: 'Nächster Schritt', nextLead: 'Kostenlos, im Browser. Ihre Dateien werden nur hochgeladen, wenn Sie es wollen.',
    steps: [['Beispielmodell öffnen', 'Health Score und fehlgeschlagene Regeln an einem echten IFC – in unter einer Minute.'], ['Kostenloses Konto anlegen', 'Prüfungen speichern und den Bericht mit Team oder Auftraggeber teilen.'], ['Pläne vergleichen', 'Pro, Team und Modellannahme für alle, die Lieferungen prüfen.']] },
  fr: { nextTitle: 'Étape suivante', nextLead: 'Gratuit, dans votre navigateur. Vos fichiers ne sont pas envoyés, sauf si vous le choisissez.',
    steps: [['Ouvrir un modèle d’exemple', 'Voyez le Health Score et les règles en échec sur un vrai IFC en moins d’une minute.'], ['Créer un compte gratuit', 'Conservez vos contrôles et partagez le rapport avec l’équipe ou le maître d’ouvrage.'], ['Comparer les offres', 'Pro, Team et réception des maquettes pour ceux qui reçoivent les livrables.']] },
  pt: { nextTitle: 'Próximo passo', nextLead: 'Grátis, no seu navegador. Os seus ficheiros não são enviados, a menos que o escolha.',
    steps: [['Abrir um modelo de exemplo', 'Veja o Health Score e as regras que falham num IFC real em menos de um minuto.'], ['Criar uma conta gratuita', 'Guarde as verificações e partilhe o relatório com a equipa ou o cliente.'], ['Comparar os planos', 'Pro, Team e receção de modelos para quem recebe as entregas.']] },
  it: { nextTitle: 'Prossimo passo', nextLead: 'Gratis, nel browser. I tuoi file non vengono caricati, a meno che non lo scelga tu.',
    steps: [['Apri un modello di esempio', 'Guarda l’Health Score e le regole non superate su un IFC reale in meno di un minuto.'], ['Crea un account gratuito', 'Conserva i controlli e condividi il report con il team o il committente.'], ['Confronta i piani', 'Pro, Team e ricezione dei modelli per chi riceve le consegne.']] },
  ca: { nextTitle: 'Següent pas', nextLead: 'Gratuït, al navegador. Els teus fitxers no es pugen si tu no ho decideixes.',
    steps: [['Obre un model d’exemple', 'Mira el Health Score i les regles que fallen en un IFC real en menys d’un minut.'], ['Crea un compte gratuït', 'Desa les comprovacions i comparteix l’informe amb l’equip o el client.'], ['Compara els plans', 'Pro, Team i recepció de models per a qui rep els lliuraments.']] },
  zh: { nextTitle: '下一步', nextLead: '免费，在浏览器中运行。除非您选择上传，否则文件不会上传。',
    steps: [['打开示例模型', '一分钟内在真实 IFC 上查看健康评分和未通过的规则。'], ['创建免费账户', '保存检查结果，并与团队或业主共享报告。'], ['比较方案', 'Pro、Team，以及面向接收交付方的模型验收。']] },
  ja: { nextTitle: '次のステップ', nextLead: '無料・ブラウザ内で動作。ご自身で選ばない限り、ファイルはアップロードされません。',
    steps: [['サンプルモデルを開く', '実際の IFC で Health Score と不合格ルールを 1 分以内に確認できます。'], ['無料アカウントを作成', 'チェック結果を保存し、チームや発注者とレポートを共有できます。'], ['プランを比較', 'Pro、Team、そして納品を受け取る側のためのモデル受入れ。']] },
  th: { nextTitle: 'ขั้นตอนถัดไป', nextLead: 'ฟรี ทำงานในเบราว์เซอร์ ไฟล์ของคุณจะไม่ถูกอัปโหลด เว้นแต่คุณจะเลือกเอง',
    steps: [['เปิดโมเดลตัวอย่าง', 'ดู Health Score และกฎที่ไม่ผ่านบน IFC จริงได้ภายในหนึ่งนาที'], ['สร้างบัญชีฟรี', 'เก็บผลการตรวจและแชร์รายงานกับทีมหรือเจ้าของโครงการ'], ['เปรียบเทียบแพ็กเกจ', 'Pro, Team และการรับมอบโมเดลสำหรับฝ่ายที่รับงานส่งมอบ']] },
}

/** Same sample the tool landings embed (generate-tool-landings.mjs). */
export const SAMPLE_MODEL = 'https://raw.githubusercontent.com/youshengCode/IfcSampleFiles/main/Ifc4_SampleHouse.ifc'

/** Every link the chrome writes, in reading order. */
export function chromeLinks(l: Lang) {
  const nav = siteNav(l), home = homePath(l)
  return {
    nav: [...nav.groups.flatMap((g) => g.links), nav.pricing],
    open: home,
    steps: [`${home}?model=${encodeURIComponent(SAMPLE_MODEL)}`, '/sign-up/', pricingPath(l)],
  }
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export const CHROME_CSS = `<style data-landing-chrome>
${TOKEN_CSS}
:root{--r-ctl:8px;--r-media:10px}
${SITE_HEADER_CSS}
.lc-btn{display:inline-flex;align-items:center;min-height:40px;padding:0 16px;border-radius:var(--r-ctl);background:${TOKENS.accent};color:${TOKENS.onAccent};font-size:14px;font-weight:600;text-decoration:none;white-space:nowrap}
.lc-btn:hover{filter:brightness(1.1)}
.lc-next a:focus-visible{outline:2px solid ${TOKENS.accentText};outline-offset:2px;border-radius:var(--r-ctl)}
.lc-next{border-top:1px solid ${TOKENS.line};background:${TOKENS.canvas};padding:56px 16px}
.lc-next .lc-in{max-width:1120px;margin:0 auto}
.lc-next h2{color:${TOKENS.text};font-size:24px;line-height:1.25;margin:0 0 6px}
.lc-next .lc-lead{color:${TOKENS.text2};font-size:15px;line-height:1.5;margin:0 0 20px;max-width:640px}
.lc-next .lc-acts{display:flex;flex-wrap:wrap;align-items:center;gap:12px 24px}
.lc-next .lc-acts .lc-btn{min-height:44px}
.lc-next .lc-link{color:${TOKENS.text};font-size:15px;text-decoration:underline;text-underline-offset:3px;text-decoration-color:${TOKENS.line};min-height:44px;display:inline-flex;align-items:center}
.lc-next .lc-link:hover{text-decoration-color:currentColor}
@media (max-width:560px){.lc-next .lc-acts{flex-direction:column;align-items:flex-start;gap:4px}}
/* First screen: a page, not a template. Left-aligned like /pricing/, no glow or dot field,
   and the pill above the h1 becomes a plain line of facts. */
section.hero{text-align:left!important;background:none!important}
section.hero::before,section.hero .hero-bg{display:none!important}
section.hero .container>*{margin-left:0!important;margin-right:auto!important}
section.hero p:not(.badge),section.hero .hero-desc{max-width:640px}
section.hero [class*="cta"],section.hero [class*="actions"],section.hero [class*="buttons"]{justify-content:flex-start!important;align-items:flex-start!important}
section.hero .badge,section.hero .hero-badge,section.hero .notice-badge{display:block!important;background:none!important;border:0!important;border-radius:0!important;padding:0!important;color:${TOKENS.text2}!important;font-size:14px!important;font-weight:500!important}
section.hero .badge svg,section.hero .hero-badge svg,section.hero .notice-badge svg{display:none}
/* Japanese breaks between phrases, not inside a word. */
h1:lang(ja), h2:lang(ja) { word-break: auto-phrase; }
.hero .btn { padding-block: 12px; text-wrap: balance; }
/* First screen: the claim on the left, the product on the right at a size that can be read,
   running off the edge of the window. The whole picture is one click away. */
@media (min-width: 1000px) {
  section.hero { overflow: clip; }
  section.hero .container:has(> .split) { max-width: 1120px; }
  .split { display: grid; grid-template-columns: minmax(0, 480px) minmax(0, 1fr); gap: 56px; align-items: center; }
  section.hero .split h1 { font-size: clamp(36px, 3.4vw, 46px); line-height: 1.08; text-wrap: balance; }
  section.hero .split h1 span { font-size: .58em; line-height: 1.25; margin-top: .5em; }
  section.hero .split .lead { font-size: 18px; }
  section.hero .split .shot { margin: 0; width: calc(50vw + 24px); }
  section.hero .split .shot img { width: 100%; height: min(560px, 66vh); object-fit: cover; object-position: var(--shot-x, 0) 0; border-radius: var(--r-media) 0 0 var(--r-media); border: 1px solid ${TOKENS.line}; border-right: 0; box-shadow: 0 24px 60px -24px color-mix(in srgb, ${v('shadow')} 35%, transparent); }
  section.hero .split figcaption { max-width: min(520px, calc(50vw - 56px)); }
  section.hero .split + * { margin-top: 32px; }
}
${SITE_FOOTER_CSS}</style>`

/** Before first paint: the remembered theme, so a light visitor never sees a dark flash. */
export const THEME_HEAD = `<script data-landing-chrome>try{var t=localStorage.getItem('lp-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}</script>`
/** Menus, theme and languages of the header (src/lib/site-nav/behaviour.js, inlined). */
export const HEADER_SCRIPT = `<script data-landing-chrome>${siteHeaderScript(readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../../src/lib/site-nav/behaviour.js'), 'utf8').replace(/\r\n/g, '\n'))}</script>`

/** `path` marks the page in the menu; `theme: false` for pages that only follow the system. */
export const renderHeader = (l: Lang, path = '', theme = true): string => siteHeaderHtml(l, { path, theme })

/** The page's own path, from its canonical link. */
const pathOf = (html: string): string => {
  const c = /<link rel="canonical" href="https?:\/\/[^/"]+([^"]*)"/.exec(html)
  return c ? c[1] : ''
}

const unesc = (s: string) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')

/**
 * The page's footer → the site's. The links only this page had (its neighbours in
 * the subject) are kept as "Related pages": they are how those pages get found.
 */
export function withSiteFooter(html: string): string {
  const old = /<footer\b[^>]*>[\s\S]*?<\/footer>/.exec(html)?.[0]
  if (!old) return html
  const l = langOf(html), self = pathOf(html), base = `https://x${self || '/'}`
  const done = old.includes('data-site-footer')
  const own = done ? /<nav class="sf-row sf-rel"[\s\S]*?<\/nav>/.exec(old)?.[0] ?? '' : old
  const known = new Set([self, homePath(l), '/', ...footerColumns(l).flatMap((g) => g.links.map((x) => x.href.replace(/([^/])$/, '$1/')))])
  const related: FooterLink[] = []
  for (const [, attrs, text] of own.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)) {
    const href = /href="([^"]*)"/.exec(attrs)?.[1] ?? ''
    if (/hreflang=/.test(attrs) || /^(https?:|mailto:|#)/.test(href)) continue
    const u = new URL(unesc(href), base), at = u.pathname + u.search, label = unesc(text.replace(/<[^>]+>/g, '')).trim()
    if (!label || known.has(at) || known.has(`${at}/`)) continue
    known.add(at)
    related.push({ href: at, label })
  }
  const langs = [...html.slice(0, html.indexOf('</head>')).matchAll(/<link rel="alternate" hreflang="([a-z]{2})"\s+href="https?:\/\/[^/"]+([^"]*)"/g)]
    .map((m) => ({ code: m[1], href: m[2] || '/' }))
  return html.replace(old, () => siteFooterHtml(l, { langs, related }))
}

/** For generated pages with their own design (pricing, integrations, fix guides): swap in the shared header and footer only. */
export function withSiteHeader(html: string, opts: { theme?: boolean } = {}): string {
  return withSiteFooter(html)
    .replace(/<header\b[^>]*>[\s\S]*?<\/header>/, () => renderHeader(langOf(html), pathOf(html), opts.theme))
    .replace('</head>', () => `<style data-landing-chrome>${SITE_HEADER_CSS}${SITE_FOOTER_CSS}</style>\n</head>`)
    .replace(/<\/body>(?![\s\S]*<\/body>)/, () => `${HEADER_SCRIPT}\n</body>`)
}

export function renderNextStep(l: Lang): string {
  const c = COPY[l], k = chromeLinks(l)
  return `<section class="lc-next" data-landing-chrome aria-labelledby="lc-next-h">
    <div class="lc-in">
      <h2 id="lc-next-h">${esc(c.nextTitle)}</h2>
      <p class="lc-lead">${esc(c.steps[0][1])} ${esc(c.nextLead)}</p>
      <div class="lc-acts">
        <a class="lc-btn" href="${k.steps[0]}">${esc(c.steps[0][0])}</a>
        ${c.steps.slice(1).map(([t, d], i) => `<a class="lc-link" href="${k.steps[i + 1]}" title="${esc(d)}">${esc(t)} →</a>`).join('\n        ')}
      </div>
    </div>
  </section>`
}

/** Raise every font-size below the minimum inside the page's own <style> blocks. */
export function raiseSmallFonts(css: string): string {
  return css.replace(/font-size:\s*([\d.]+)(px|rem|em)\b/g, (m, n: string, u: string) => {
    if (u === 'em') return m
    const px = u === 'rem' ? +n * 16 : +n
    return px < MIN_FONT_PX ? `font-size: ${MIN_FONT_PX}px` : m
  }).replace(/(font:\s*(?:\d{3}\s+)?)([\d.]+)px/g, (m, a: string, n: string) => (+n < MIN_FONT_PX ? `${a}${MIN_FONT_PX}px` : m))
}

/** Selectors whose text is painted with a gradient (background-clip: text). */
export function gradientTextSelectors(css: string): string[] {
  const out: string[] = []
  for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    if (/background-clip:\s*text/.test(m[2])) out.push(m[1].trim())
  }
  return out
}

export function langOf(html: string): Lang {
  const l = /<html[^>]*\blang="([a-z]{2})/i.exec(html)?.[1]?.toLowerCase()
  return (LANGS as readonly string[]).includes(l ?? '') ? (l as Lang) : 'en'
}

const MOJIBAKE: [string, string][] = [['â†’', '→'], ['â€”', '—'], ['â€“', '–'], ['â€™', '’'], ['â€œ', '“'], ['â€\u009d', '”'], ['âœ“', '✓'], ['Â·', '·'], ['â€¦', '…']]

export function applyChrome(input: string): string {
  // Work in LF and hand back the input's line endings: the chrome blocks are
  // LF strings, so on a CRLF checkout (core.autocrlf) a processed page would
  // otherwise come back mixed and never be a fixed point.
  const crlf = input.includes('\r\n')
  const out = applyChromeLf(input.replace(/\r\n/g, '\n'))
  return crlf ? out.replace(/\n/g, '\r\n') : out
}

/** First screen in two columns: everything before the hero picture is the claim, the picture sits beside it. */
export function splitHero(html: string): string {
  return html.replace(/(<section class="hero"[^>]*>\s*<div class="container">)([\s\S]*?)<\/section>/, (m, open: string, body: string) => {
    const at = body.indexOf('<figure class="shot">')
    if (at < 0 || body.includes('class="split"')) return m
    const copy = body.slice(0, at), end = body.indexOf('</figure>', at) + '</figure>'.length
    // A picture inside its own box cannot be moved without breaking that box.
    if ((copy.match(/<div\b/g) ?? []).length !== (copy.match(/<\/div>/g) ?? []).length) return m
    return `${open}<div class="split"><div class="split-copy">${copy.trimEnd()}\n        </div>\n        ${body.slice(at, end)}</div>${body.slice(end)}</section>`
  })
}

function applyChromeLf(input: string): string {
  let html = input
  for (const [bad, good] of MOJIBAKE) html = html.split(bad).join(good)
  const l = langOf(html)
  // 1. header
  html = html.replace(/<header\b[^>]*>[\s\S]*?<\/header>/, () => renderHeader(l, pathOf(html)))
  // 2. next step (replace an earlier copy, then insert before the footer)
  html = html.replace(/\s*<section class="lc-next"[\s\S]*?<\/section>/, '')
  html = html.replace(/(\s*)<footer\b/, `\n  ${renderNextStep(l)}$1<footer`)
  html = splitHero(html)
  html = withSiteFooter(html)
  // 3. page CSS: minimum size + no gradient text
  html = html.replace(/<style(?![^>]*data-landing-chrome)([^>]*)>([\s\S]*?)<\/style>/g, (_m, attrs: string, css: string) => `<style${attrs}>${tokenizeCss(raiseSmallFonts(css))}</style>`)
  // 4. colours outside <style>: style="" and SVG paint attributes → tokens
  html = html.replace(/(\sstyle=")([^"]*)"/g, (_m, a: string, d: string) => `${a}${tokenizeDecls(d)}"`)
  html = html.replace(/<(circle|path|rect|text|line|polyline|polygon|ellipse|stop)\b([^>]*)>/g, (m, tag: string, attrs: string) => {
    const paint: string[] = []
    const rest = attrs.replace(/\s(fill|stroke|stop-color)="((?:#|rgba?\()[^"]*)"/g, (_a, prop: string, val: string) => { paint.push(`${prop}:${val}`); return '' })
    if (!paint.length || /\sstyle="/.test(rest)) return m
    const end = rest.endsWith('/') ? '/' : ''
    return `<${tag}${end ? rest.slice(0, -1) : rest} style="${tokenizeDecls(paint.join(';'))}"${end}>`
  })
  const grad = [...html.matchAll(/<style(?![^>]*data-landing-chrome)[^>]*>([\s\S]*?)<\/style>/g)].flatMap((m) => gradientTextSelectors(m[1]))
  const flat = grad.length ? `\n${grad.join(',')}{background:none!important;-webkit-text-fill-color:currentColor!important;color:${TOKENS.accentText}!important}` : ''
  const css = CHROME_CSS.replace('</style>', `${flat}\n</style>`)
  html = html.replace(/\s*<style data-landing-chrome>[\s\S]*?<\/style>/, '')
  html = html.replace(/\s*<script data-landing-chrome>[\s\S]*?<\/script>/g, '')
  html = html.replace(/\s*<\/head>/, `\n  ${THEME_HEAD}\n  ${css}\n</head>`)
  html = html.replace(/(\s*)<\/body>/, (_m, sp: string) => `\n${HEADER_SCRIPT}${sp}</body>`)
  return html
}

// ── which files are landings ───────────────────────────────────────────────
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const PUBLIC = join(ROOT, 'public')
const SKIP_TOP = new Set(['blog', 'fix', 'sdk', 'pricing', 'embed', 'models', 'models-frag', 'demos', 'samples', 'seo', 'img', 'fonts', 'brand', 'mascot', 'geo', 'scenes', 'schemas', 'demo-thumbs', 't', 'track', 'ebook', 'msp-global', 'tracking-globe', 'twin-builder', 'sketch'])

/** Static acquisition landings: public/<slug>/index.html and public/<lang>/<slug>/index.html with the landing header. */
export function landingFiles(): string[] {
  const out: string[] = []
  const visit = (dir: string, depth: number) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name)
      if (!statSync(p).isDirectory()) continue
      const rel = relative(PUBLIC, p).split('\\').join('/')
      const top = rel.split('/')[0]
      if (depth === 0 && SKIP_TOP.has(top)) continue
      // /twin-builder/ is the app; its translations are landings like any other.
      if (depth === 1 && name !== 'twin-builder' && SKIP_TOP.has(name)) continue
      const f = join(p, 'index.html')
      if (existsSync(f) && (depth === 1 || !(LANGS as readonly string[]).includes(name))) {
        const h = readFileSync(f, 'utf8')
        if (/class="(nav-cta|lc-btn)"/.test(h) && /<footer\b/.test(h)) out.push(f)
      }
      if (depth === 0 && (LANGS as readonly string[]).includes(name)) visit(p, 1)
    }
  }
  visit(PUBLIC, 0)
  return out.sort()
}

/** public/seo/dot-grid.js injects extra CSS on every landing: same rules, inside injectStyles(). */
export const DOT_GRID = join(PUBLIC, 'seo', 'dot-grid.js')
export function applyDotGrid(js: string): string {
  const a = js.indexOf('function injectStyles()'), b = js.indexOf("document.createElement('style')", a)
  if (a < 0 || b < 0) throw new Error('dot-grid.js: injectStyles() not found')
  return js.slice(0, a) + tokenizeCss(raiseSmallFonts(js.slice(a, b))) + js.slice(b)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dg = readFileSync(DOT_GRID, 'utf8'), dgOut = applyDotGrid(dg)
  if (dgOut !== dg) writeFileSync(DOT_GRID, dgOut)
  let n = 0
  for (const f of landingFiles()) {
    const before = readFileSync(f, 'utf8')
    const after = applyChrome(before)
    if (after !== before) { writeFileSync(f, after); n++ }
  }
  console.log(`landing-chrome: ${n} of ${landingFiles().length} landings updated`)
}
