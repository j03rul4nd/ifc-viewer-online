// ─── generate-offer-landings ──────────────────────────────────────────────────
// The two paid-direction pages × ten languages (docs/business-growth/07 §2–4):
//
//   delivery  /ifc-delivery-control/   IFC delivery control, Project plan (149 €)
//   report    /ifc-compliance-report/  one-off IFC compliance report (19 €)
//
// Each page: outcome-led hero → measurable outcomes → cost of doing nothing →
// 60–90 s demo video (real screen recording, captions per language, no
// autoplay) → clickable step demo → ROI calculator (delivery) → price →
// objections → trust → early-access form (email Worker) → FAQ.
//
// Both offers are early access: billing is off, the form captures an email
// (email_captured + lead_submitted). Events go to PostHog EU the way /pricing/
// sends them: no cookies, no storage, skipped on opt-out, GPC, DNT or localhost.
//
// Copy in offer-landings/copy-<lang>.ts, facts in offer-landings/pages.ts; the
// look is the core landings' CSS and the shared chrome of landing-chrome.ts.
//
// Usage:
//   npx tsx scripts/seo/generate-offer-landings.ts

import { BOT_JS, PAGE_PROPS_JS } from './static-analytics'
import { localizedSrc } from '../../src/lib/blog-image-lang'
import { jpgSize, webpSize } from './jpg-size'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { applyChrome } from './landing-chrome'
import { withFounderHide } from './founder-offer'
import { replaceSitemapBlock } from './sitemap-block'
import { founderOfferOpen } from '../../src/lib/pricing/founder-offer'
import { founderTerms } from '../../src/lib/pricing/founder-terms'
import { explainerCss, explainerFigure } from '../iso/figure'

/** Isometric explainers (scripts/iso) shown on an offer page. */
const EXPLAINERS = (o: Offer, l: Lang): string => (o === 'delivery' ? explainerFigure('flow-gate', l) + explainerFigure('bcf-roundtrip', l) : '')
import { CSS as CORE_CSS } from './generate-core-landings'
import { pricingPath } from '../../src/lib/pricing/pricing-paths'
import { VALIDATOR_SLUG } from '../../src/lib/localized-landings'
import { SLUGS as SOLUTION_SLUGS } from './solution-landings/pages'
import { storyCss, storySection } from './clear-story'
import { callouts, demoLang, DELIVERY_LASTMOD, HERO, LANGS, LASTMOD, LIVE_DEMO, OFFERS, PRICE, ROLE, SAMPLE_MODEL, SITE, SLUGS, video, VIDEO_DIR, type Shot } from './offer-landings/pages'
import { DETAILS } from './offer-landings/details'
import type { Lang, Offer, OfferCopy } from './offer-landings/types'
import { COPY } from './offer-landings/copy'
import { deliveryDemo, DELIVERY_LINK_LABEL } from './delivery-demo'

export { COPY }

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const PUBLIC = join(ROOT, 'public')
const OG_LOCALE: Record<Lang, string> = { en: 'en_US', es: 'es_ES', de: 'de_DE', fr: 'fr_FR', pt: 'pt_PT', it: 'it_IT', ca: 'ca_ES', zh: 'zh_CN', ja: 'ja_JP', th: 'th_TH' }
const LANG_NAME: Record<Lang, string> = { en: 'English', es: 'Español', de: 'Deutsch', fr: 'Français', pt: 'Português', it: 'Italiano', ca: 'Català', zh: '中文', ja: '日本語', th: 'ไทย' }

const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const json = (v: unknown) => JSON.stringify(v, null, 2).replace(/</g, '\\u003c')
const appPath = (l: Lang) => (l === 'en' ? '/' : `/${l}/`)

export const page = (o: Offer, l: Lang): OfferCopy => COPY[l].pages[o]
export const pagePath = (o: Offer, l: Lang): string => `/${SLUGS[o][l]}/`
export const pageUrl = (o: Offer, l: Lang): string => `${SITE}${pagePath(o, l)}`
export const validatorPath = (l: Lang): string => (l === 'en' ? '/ifc-validator/' : `/${l}/${VALIDATOR_SLUG[l as keyof typeof VALIDATOR_SLUG]}/`)
/** Where "try it" goes: the hosted delivery demo once it exists, else the free validator. */
export const demoHref = (o: Offer, l: Lang): string => (o === 'delivery' && LIVE_DEMO ? deliveryDemo(l) : validatorPath(l))
export const ctaPricing = (o: Offer, l: Lang): string => `${pricingPath(l)}?role=${ROLE[o]}`
// Captures and recordings of the app are made once per language (English has no suffix).
export const videoSrc = (o: Offer, ext: 'webm' | 'mp4', l: Lang) => localizedSrc(`${VIDEO_DIR}${o}-demo.${ext}`, true, demoLang(o, l))
export const posterSrc = (o: Offer, l: Lang) => localizedSrc(`${VIDEO_DIR}${o}-poster.jpg`, true, demoLang(o, l))
export const stepSrc = (o: Offer, i: number, l: Lang, light = false) => localizedSrc(`${VIDEO_DIR}${o}-step-${i + 1}${light ? '-light' : ''}.jpg`, true, demoLang(o, l))
export function heroShot(o: Offer, l: Lang): Shot {
  const path = localizedSrc(HERO[o].path, true, l), { w, h } = jpgSize(path)
  const phone = HERO[o].phone && localizedSrc(HERO[o].phone.replace(/\.webp$/, '.jpg'), true, l).replace(/\.jpg$/, '.webp')
  return { path, width: w, height: h, webp: [[w, path.replace(/\.jpg$/, '.webp')]], ...(phone ? { phone } : {}) }
}
export const captionsSrc = (o: Offer, l: Lang) => `${VIDEO_DIR}captions/${o}.${l}.vtt`

/** Where a [text](key) link goes, in the page's language. */
export function linkTarget(key: string, l: Lang, o: Offer): string | null {
  switch (key) {
    case 'viewer': return appPath(l)
    case 'validator': return validatorPath(l)
    case 'pricing': return ctaPricing(o, l)
    case 'delivery': case 'report': return pagePath(key, l)
    case 'contractors': case 'engineering': return `/${SOLUTION_SLUGS[key][l]}/`
    case 'privacy': return '/privacy/'
    default: return null
  }
}

const LINK = /\[([^\]]+)\]\(([a-zA-Z]+)\)/g
function rich(t: string, l: Lang, o: Offer): string {
  return esc(t).replace(LINK, (_m, text: string, key: string) => {
    const href = linkTarget(key, l, o)
    if (!href) throw new Error(`unknown link key "${key}" in ${l}: ${t.slice(0, 60)}`)
    return `<a href="${href}">${text}</a>`
  })
}
export const plain = (t: string) => t.replace(LINK, '$1')

function picture(s: Shot, alt: string, cap: string): string {
  const set = s.webp.map(([w, p]) => `${p} ${w}w`).join(', '), phone = s.phone ? webpSize(s.phone) : null
  return `<figure class="shot">
          <picture>${phone ? `
            <source media="(max-width: 640px)" type="image/webp" srcset="${s.phone}" width="${phone.w}" height="${phone.h}" />` : ''}
            <source type="image/webp" srcset="${set}" sizes="(max-width: 1120px) 100vw, 1072px" />
            <img src="${s.path}" width="${s.width}" height="${s.height}" alt="${esc(alt)}" fetchpriority="high" />
          </picture>
          <figcaption>${esc(cap)}</figcaption>
        </figure>`
}

const sec = (label: string, h2: string, body: string, extra = '') => `    <section class="section"${extra}>
      <div class="container">
        ${label ? `<p class="label">${esc(label)}</p>\n        ` : ''}<h2>${esc(h2)}</h2>
        ${body}
      </div>
    </section>`

// ── WebVTT captions, one file per video and language ─────────────────────────
const ts = (s: number) => `00:${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}.000`
export function vtt(o: Offer, l: Lang): string {
  const cues = page(o, l).video.cues
  return `WEBVTT\n\n${video(o, l).cues.map(([a, b], i) => `${i + 1}\n${ts(a)} --> ${ts(b)}\n${cues[i]}`).join('\n\n')}\n`
}

// ── Sections ─────────────────────────────────────────────────────────────────
function videoSection(o: Offer, l: Lang): string {
  const p = page(o, l), ui = COPY[l].ui
  const mp4 = existsSync(join(PUBLIC, videoSrc(o, 'mp4', l))) ? `\n            <source src="${videoSrc(o, 'mp4', l)}" type="video/mp4" />` : ''
  return sec(p.video.label, p.video.h2, `<p class="sub">${esc(p.video.sub)}</p>
        <figure class="video">
          <video controls playsinline preload="none" muted poster="${posterSrc(o, l)}" width="1280" height="720" data-video="${o}" aria-label="${esc(p.video.title)}">
            <source src="${videoSrc(o, 'webm', l)}" type="video/webm" />${mp4}
            <track kind="captions" src="${captionsSrc(o, l)}" srclang="${l}" label="${LANG_NAME[l]}" default />
          </video>
        </figure>
        <details class="transcript">
          <summary>${esc(ui.transcript)}</summary>
          <ol>
${p.video.cues.map((c) => `            <li>${esc(c)}</li>`).join('\n')}
          </ol>
        </details>`)
}

function stepsSection(o: Offer, l: Lang): string {
  // Dark capture by default; a light capture (when recorded) replaces it in light mode.
  const img = (src: string, alt: string, cls: string) => `<img${cls} src="${src}" width="1280" height="720" alt="${esc(alt)}" loading="lazy" decoding="async" />`
  const p = page(o, l), ui = COPY[l].ui, d = DETAILS[l]
  const tabs = p.steps.items.map((s, i) => `<button type="button" role="tab" id="st-${i}" aria-controls="sp-${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}"><span>${esc(ui.step)} ${i + 1}</span>${esc(s.h)}</button>`).join('\n            ')
  const panels = p.steps.items.map((s, i) => {
    const labels = d.callouts[o][i], light = existsSync(join(PUBLIC, stepSrc(o, i, l, true)))
    const marks = (cls: string, lt: boolean) => callouts(o, l, lt)[i].map(([x, y], j) => `<span class="co${cls}" style="left:${x}%;top:${y}%" aria-hidden="true">${j + 1}</span>`).join('')
    return `<div role="tabpanel" id="sp-${i}" aria-labelledby="st-${i}"${i === 0 ? '' : ' hidden'}>
            <p>${esc(s.p)}</p>
            <div class="cap">${img(stepSrc(o, i, l), s.alt, '')}${light ? img(stepSrc(o, i, l, true), s.alt, ' class="lt"') : ''}${light ? marks(' dk', false) + marks(' lt', true) : marks('', false)}</div>
            <ol class="co-list">${labels.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
          </div>`
  }).join('\n          ')
  return sec(p.steps.label, p.steps.h2, `<p class="sub">${esc(p.steps.sub)}</p>
        <p class="sample">${esc(d.sample)}: <code>${SAMPLE_MODEL.file}</code> <span class="num">· ${SAMPLE_MODEL.size} · ${SAMPLE_MODEL.schema}</span></p>
        ${EXPLAINERS(o, l)}<div class="stepper" data-steps="${p.steps.items.length}">
          <div role="tablist" class="st-tabs">
            ${tabs}
          </div>
          ${panels}
          <div class="st-nav"><button type="button" class="ghost" data-step="-1">${esc(ui.prev)}</button><button type="button" class="ghost" data-step="1">${esc(ui.next)}</button></div>
        </div>`)
}

/** ROI defaults: an example, labelled as such in the copy. */
export const ROI_DEFAULTS = { models: 20, hours: 1.5, returned: 40, rate: 45 } as const

function roiSection(o: Offer, l: Lang): string {
  const r = COPY[l].roi, d = DETAILS[l]
  const pct = new Intl.NumberFormat(l, { style: 'percent' }).format(ROI_SAVED_SHARE)
  const eur = new Intl.NumberFormat(l, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(PRICE.project)
  const row = (id: keyof typeof ROI_DEFAULTS, label: string, min: number, max: number, step: number) =>
    `<tr><th scope="row"><label for="roi-${id}">${esc(label)}</label></th><td class="num"><input type="number" inputmode="decimal" id="roi-${id}" value="${ROI_DEFAULTS[id]}" min="${min}" max="${max}" step="${step}" /></td><td class="why">${esc(d.example)}</td></tr>`
  return sec(r.label, r.h2, `<p class="sub">${esc(r.sub)}</p>
        <form class="roi" id="roi" data-plan="${PRICE.project}" onsubmit="return false">
          <table class="sheet">
            <tbody>
            ${row('models', r.models, 0, 2000, 1)}
            ${row('hours', r.hours, 0, 40, 0.25)}
            ${row('returned', r.returned, 0, 100, 5)}
            ${row('rate', r.rate, 0, 500, 1)}
            <tr><th scope="row">${esc(d.saved)}</th><td class="num">${pct}</td><td class="why">${esc(d.assumption)}</td></tr>
            </tbody>
            <tbody class="out" aria-live="polite">
            <tr><th scope="row">${esc(r.outHours)}</th><td class="num" id="roi-h">–</td><td class="why"></td></tr>
            <tr><th scope="row">${esc(r.outMoney)}</th><td class="num" id="roi-m">–</td><td class="why"></td></tr>
            <tr><th scope="row">${esc(d.plan)}</th><td class="num">−${eur}</td><td class="why">${esc(r.vsPlan.replace('{plan}', String(PRICE.project)))}</td></tr>
            <tr class="total"><th scope="row">${esc(r.outNet)}</th><td class="num" id="roi-n">–</td><td class="why"></td></tr>
            </tbody>
          </table>
        </form>
        <ol class="src assume" aria-label="${esc(r.assumptionsH)}">
${r.assumptions.map((a) => `          <li>${esc(a)}</li>`).join('\n')}
        </ol>
        <p class="src">${esc(r.disclaimer)}</p>`)
}

/** What changes: the calculator defaults as one row of figures (delivery), or claim → figure (report). */
function outcomesSection(o: Offer, l: Lang): string {
  const p = page(o, l)
  if (o === 'report') {
    return sec(p.outcomes.label, p.outcomes.h2, `<dl class="claims">
${p.outcomes.items.map((x) => `          <div><dt><strong>${esc(x.h)}.</strong> ${rich(x.p, l, o)}</dt><dd class="num">${esc(x.n)}</dd></div>`).join('\n')}
        </dl>`)
  }
  const r = COPY[l].roi, d = DETAILS[l]
  const nf = new Intl.NumberFormat(l, { maximumFractionDigits: 2 })
  const pct = (x: number) => new Intl.NumberFormat(l, { style: 'percent' }).format(x)
  const hours = ROI_DEFAULTS.models * ROI_DEFAULTS.hours * (1 + ROI_DEFAULTS.returned / 100) * ROI_SAVED_SHARE
  const cells: [string, string][] = [
    [r.models, nf.format(ROI_DEFAULTS.models)],
    [r.hours, `${nf.format(ROI_DEFAULTS.hours)} h`],
    [r.returned, pct(ROI_DEFAULTS.returned / 100)],
    [d.saved, pct(ROI_SAVED_SHARE)],
  ]
  return sec(p.outcomes.label, p.outcomes.h2, `<dl class="figs">
${cells.map(([k, v]) => `          <div><dt>${esc(k)}</dt><dd class="num">${v}</dd></div>`).join('\n')}
          <div class="res"><dt>${esc(r.outHours)}</dt><dd class="num">${new Intl.NumberFormat(l, { maximumFractionDigits: 0 }).format(hours)} h</dd></div>
        </dl>
        <p class="src">${esc(r.assumptions[2])} ${esc(r.disclaimer)}</p>`)
}

/** Objections and FAQ as one list (delivery drops the FAQ entries about other pages and check counting). */
export function faqItems(o: Offer, l: Lang): [string, string][] {
  const p = page(o, l)
  const faq = o === 'delivery' ? [p.faq[0], p.faq[3]] : p.faq
  return [...p.objections.items, ...faq]
}

function faqSection(o: Offer, l: Lang): string {
  const ui = COPY[l].ui
  return sec(ui.faqLabel, ui.faqTitle, `<dl class="qa">
${faqItems(o, l).map(([q, a]) => `          <div><dt>${esc(q)}</dt><dd>${rich(a, l, o)}</dd></div>`).join('\n')}
        </dl>`)
}

const GITHUB = 'https://github.com/j03rul4nd/ifc-viewer-online'
/** Trust as a key/value spec table; the values are the copy's own trust lines. */
function trustSection(o: Offer, l: Lang): string {
  const p = page(o, l), k = DETAILS[l].trust
  const keys = o === 'delivery' ? [k.processing, k.hosting, k.dpa, k.account, k.standards] : [k.processing, k.storage, k.account, k.standards]
  const rows: [string, string][] = p.trust.items.map((v, i) => [keys[i] ?? '', rich(v, l, o)])
  rows.push([k.licence, `MIT · <a href="${GITHUB}" rel="noopener noreferrer">github.com/j03rul4nd/ifc-viewer-online</a>`])
  return sec('', p.trust.label, `<table class="spec">
          <tbody>
${rows.map(([a, b]) => `            <tr><th scope="row">${esc(a)}</th><td>${b}</td></tr>`).join('\n')}
          </tbody>
        </table>`)
}

const demoLabel = (o: Offer, l: Lang) => (o === 'delivery' && LIVE_DEMO ? DELIVERY_LINK_LABEL[l] : page(o, l).cta2)

function captureSection(o: Offer, l: Lang): string {
  const p = page(o, l), ui = COPY[l].ui
  return `    <section class="section capture" id="early-access">
      <div class="container">
        <p class="label">${esc(ui.earlyAccess)}</p>
        <h2>${esc(p.capture.h2)}</h2>
        <p class="sub">${esc(p.capture.p)}</p>
        <form class="form lead" data-offer="${o}" novalidate>
          <div class="form-row">
            <label>${esc(ui.email)}<input type="email" name="email" required autocomplete="email" placeholder="${esc(ui.emailPlaceholder)}" /></label>
            <label>${esc(ui.company)}<input type="text" name="company" autocomplete="organization" /></label>
          </div>
          <button type="submit" class="btn" data-cta="${o}_form">${esc(ui.send)}</button>
          <p class="msg" role="status"></p>
          <p class="form-note">${rich(ui.privacy, l, o)}</p>
        </form>
        <p class="free"><a href="${esc(demoHref(o, l))}" data-cta="${o}_bottom">${esc(demoLabel(o, l))} →</a></p>
      </div>
    </section>`
}

// ── Page ─────────────────────────────────────────────────────────────────────
// One radius for controls, one for media; hairlines instead of boxed cards.
// Colours come only from the --lc-* theme tokens (light and dark).
const CSS = `${CORE_CSS}
    :root { --hair: 1px solid var(--lc-line); }
    .num { font-variant-numeric: tabular-nums; }
    .eyebrow { font-size: 15px; font-variant-caps: all-small-caps; letter-spacing: 0.04em; color: var(--lc-text-3); margin-bottom: 14px; }
    .btn, .ghost, .form input, .roi input, .st-tabs button, main a:focus-visible, .btn:focus-visible { border-radius: var(--r-ctl); }
    .shot img, .stepper img, .video video { border-radius: var(--r-media); }
    .table-wrap { border: 0; border-top: var(--hair); border-bottom: var(--hair); border-radius: 0; background: transparent; }
    table.facts tbody th, table.facts td { padding-left: 0; }
    table.facts td strong { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .proof .shot { margin-top: 40px; }
    .price-line { display: flex; flex-wrap: wrap; gap: 8px 32px; margin-top: 14px; padding-top: 12px; border-top: var(--hair); }
    .price-line div { display: flex; gap: 10px; align-items: baseline; }
    .price-line dt { font-size: 14px; color: var(--lc-text-3); }
    .price-line dd { font-size: 17px; font-weight: 650; color: var(--lc-text); }
    .figs { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); margin-top: 28px; border-top: var(--hair); border-bottom: var(--hair); }
    .figs div { padding: 16px 16px 18px 0; display: flex; flex-direction: column-reverse; justify-content: flex-end; gap: 6px; }
    .figs div + div { padding-left: 16px; border-left: var(--hair); }
    .figs dt { font-size: 14px; color: var(--lc-text-2); line-height: 1.35; }
    .figs dd { font-size: 26px; font-weight: 650; letter-spacing: -0.01em; color: var(--lc-text); }
    .figs .res dd { color: var(--lc-accent-text); }
    .claims { margin-top: 28px; border-top: var(--hair); max-width: 860px; }
    .claims div { display: grid; grid-template-columns: minmax(0, 1fr) 9rem; gap: 24px; padding: 16px 0; border-bottom: var(--hair); align-items: baseline; }
    .claims dt { font-size: 15px; color: var(--lc-text-2); }
    .claims dt strong { color: var(--lc-text); font-weight: 650; }
    .claims dd { font-size: 22px; font-weight: 650; text-align: right; color: var(--lc-text); }
    .video { margin: 0; }
    .video video { display: block; width: 100%; height: auto; aspect-ratio: 16 / 9; border: var(--hair); background: var(--lc-panel); }
    .transcript { margin-top: 14px; font-size: 15px; color: var(--lc-text-2); max-width: 760px; }
    .transcript summary { cursor: pointer; color: var(--lc-text); }
    .transcript ol { margin: 10px 0 0 20px; display: grid; gap: 6px; }
    .sample { font-size: 14px; color: var(--lc-text-3); margin: -16px 0 20px; }
    .sample code { font-family: 'Geist Mono', ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px; color: var(--lc-text-2); }
    .st-tabs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin-bottom: 16px; border-bottom: var(--hair); }
    .st-tabs button { font: inherit; font-size: 14px; font-weight: 600; text-align: left; color: var(--lc-text-2); background: transparent; border: 0; border-bottom: 2px solid transparent; border-radius: 0; padding: 10px 12px 10px 0; margin-bottom: -1px; cursor: pointer; min-height: 44px; }
    .st-tabs button span { display: block; font-size: 13px; font-weight: 600; color: var(--lc-text-3); font-variant-numeric: tabular-nums; }
    .st-tabs button[aria-selected="true"] { color: var(--lc-text); border-bottom-color: var(--lc-accent-text); }
    .stepper [role="tabpanel"] p { font-size: 16px; color: var(--lc-text-2); margin-bottom: 12px; max-width: 720px; }
    .cap { position: relative; }
    .cap img.lt { display: none; }
    @media (prefers-color-scheme: light) { :root:not([data-theme="dark"]) .cap:has(img.lt) img:not(.lt) { display: none; } :root:not([data-theme="dark"]) .cap img.lt { display: block; } }
    :root[data-theme="light"] .cap:has(img.lt) img:not(.lt) { display: none; } :root[data-theme="light"] .cap img.lt { display: block; }
    .stepper img { display: block; width: 100%; height: auto; border: var(--hair); background: var(--lc-panel); }
    .co { position: absolute; transform: translate(-50%, -50%); min-width: 22px; height: 22px; padding: 0 4px; display: grid; place-items: center; font-size: 12px; font-weight: 700; font-variant-numeric: tabular-nums; color: var(--lc-on-accent); background: var(--lc-accent,var(--accent)); border-radius: var(--r-ctl); box-shadow: 0 0 0 2px var(--lc-canvas); pointer-events: none; }
    .cap .co.lt { display: none; }
    @media (prefers-color-scheme: light) { :root:not([data-theme="dark"]) .cap .co.dk { display: none; } :root:not([data-theme="dark"]) .cap .co.lt { display: grid; } }
    :root[data-theme="light"] .cap .co.dk { display: none; } :root[data-theme="light"] .cap .co.lt { display: grid; }
    .co-list { list-style: none; counter-reset: co; display: flex; flex-wrap: wrap; gap: 6px 28px; margin-top: 12px; font-size: 14px; color: var(--lc-text-2); }
    .co-list li { counter-increment: co; display: flex; gap: 8px; align-items: baseline; }
    .co-list li::before { content: counter(co); font-size: 12px; font-weight: 700; font-variant-numeric: tabular-nums; color: var(--lc-accent-text); }
    .st-nav { display: flex; gap: 10px; margin-top: 16px; }
    .ghost { font: inherit; font-size: 15px; color: var(--lc-text); background: transparent; border: var(--hair); padding: 0 16px; min-height: 44px; cursor: pointer; }
    .sheet { max-width: 900px; border-top: var(--hair); border-bottom: var(--hair); }
    .sheet th, .sheet td { padding: 10px 12px 10px 0; vertical-align: middle; border-top: var(--hair); }
    .sheet tbody:first-child tr:first-child th, .sheet tbody:first-child tr:first-child td { border-top: 0; }
    .sheet th { font-weight: 500; color: var(--lc-text-2); width: auto; min-width: 0; }
    .sheet td.num { width: 10rem; text-align: right; color: var(--lc-text); font-family: 'Geist Mono', ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 15px; white-space: nowrap; }
    .sheet td.why { width: 32%; font-size: 13px; color: var(--lc-text-3); padding-left: 16px; }
    .sheet .out tr:first-child th, .sheet .out tr:first-child td { border-top: 1px solid var(--lc-text-3); }
    .sheet .total th { color: var(--lc-text); font-weight: 650; }
    .sheet .total td.num { font-weight: 700; color: var(--lc-accent-text); }
    .roi input { font: inherit; font-family: inherit; font-size: 15px; text-align: right; font-variant-numeric: tabular-nums; color: var(--lc-text); background: var(--lc-canvas); border: var(--hair); padding: 8px 10px; min-height: 40px; width: 100%; max-width: 8rem; }
    .assume { margin: 18px 0 0 18px; display: grid; gap: 6px; }
    .qa { margin-top: 28px; border-top: var(--hair); max-width: 860px; }
    .qa div { padding: 16px 0; border-bottom: var(--hair); }
    .qa dt { font-size: 16px; font-weight: 650; margin-bottom: 4px; }
    .qa dd { font-size: 15px; color: var(--lc-text-2); max-width: 760px; }
    .spec { max-width: 860px; margin-top: 20px; border-top: var(--hair); border-bottom: var(--hair); }
    .spec th { width: 11rem; min-width: 0; padding-left: 0; font-weight: 500; color: var(--lc-text-3); }
    .spec td { padding-left: 0; }
    .capture .sub { margin-bottom: 20px; }
    .free { margin-top: 28px; font-size: 15px; }
    .msg { font-size: 15px; min-height: 1.4em; color: var(--lc-text-2); }
    .msg.ok { color: var(--lc-accent-text); }
    .lead.done .form-row, .lead.done .btn { display: none; }
    .ghost:focus-visible, .st-tabs button:focus-visible, .roi input:focus-visible { outline: 2px solid var(--lc-accent-text); outline-offset: 2px; }
    @media (max-width: 860px) {
      .figs { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .figs div, .figs div + div { padding: 14px 12px 14px 0; border-left: 0; border-top: var(--hair); }
      .figs div:nth-child(-n+2) { border-top: 0; }
      .figs .res { grid-column: 1 / -1; }
    }
    @media (max-width: 700px) { .st-tabs { grid-template-columns: repeat(2, minmax(0, 1fr)); } .figs dd { font-size: 22px; } }
    @media (max-width: 560px) {
      .sheet, .sheet tbody, .sheet tr { display: block; }
      .sheet tr { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 12px; padding: 10px 0; border-top: var(--hair); align-items: center; }
      .sheet tbody:first-child tr:first-child { border-top: 0; }
      .sheet .out tr:first-child { border-top: 1px solid var(--lc-text-3); }
      .sheet th, .sheet td, .sheet .out tr:first-child th, .sheet .out tr:first-child td { border-top: 0; padding: 0; width: auto; }
      .sheet td.why { grid-column: 1 / -1; padding: 0; }
      .sheet td.why:empty { display: none; }
      .co { min-width: 18px; height: 18px; font-size: 11px; }
      .claims div { grid-template-columns: minmax(0, 1fr) auto; gap: 12px; }
      .claims dd { font-size: 18px; }
      .spec th { width: 7.5rem; }
    }
    @media (max-width: 480px) {
      table.facts, table.facts tbody, table.facts tr, table.facts tbody th, table.facts tbody td { display: block; width: auto; min-width: 0; max-width: 100%; }
      table.facts tbody th, table.facts tbody td { overflow-wrap: break-word; white-space: normal; border: 0; }
      table.facts td strong { white-space: normal; }
      .price-line div { flex-wrap: wrap; }
      table.facts tbody th { padding-bottom: 2px; }
      table.facts tbody td { padding-top: 2px; padding-bottom: 6px; }
      table.facts tbody tr { padding: 8px 0; }
      table.facts tbody tr + tr { border-top: 1px solid var(--lc-line); }
      .spec, .spec tbody, .spec tr, .spec th, .spec td { display: block; width: auto; }
      .spec th { padding: 10px 0 2px; }
      .spec td { padding: 0 0 10px; border-top: 0; }
      .spec tr + tr th { border-top: var(--hair); }
    }
`

// Funnel events and the early-access form. Plain ES5, no dependencies.
const SCRIPT = `(function(){
var D=JSON.parse(document.getElementById('offer-data').textContent);
var PH_KEY='phc_mAs9WpD6z8RTQbqR8ZVvqbxhF8QUz59Yz4ZmDRjByXwr',PH_HOST='https://eu.i.posthog.com';
function uuid7(){var h=Date.now().toString(16);while(h.length<12)h='0'+h;var r='';for(var i=0;i<20;i++)r+=Math.floor(Math.random()*16).toString(16);
  return h.slice(0,8)+'-'+h.slice(8,12)+'-7'+r.slice(0,3)+'-'+'89ab'[Math.floor(Math.random()*4)]+r.slice(3,6)+'-'+r.slice(6,18)}
var visit=uuid7();
var LOCAL=/^(localhost|127\\.0\\.0\\.1|\\[::1\\]|0\\.0\\.0\\.0|.*\\.localhost|.*\\.local)$/i;
function optedOut(){try{var s=localStorage.getItem('ifc-analytics-optout:v1');if(s==='1')return true;if(s==='0')return false}catch(e){}
  if(navigator.globalPrivacyControl===true)return true;var d=navigator.doNotTrack||window.doNotTrack;return d==='1'||d==='yes'}
function local(){if(LOCAL.test(location.hostname))return true;try{return!!document.referrer&&LOCAL.test(new URL(document.referrer).hostname)}catch(e){return false}}
${BOT_JS}
function ref(){try{return document.referrer?new URL(document.referrer).origin:'$direct'}catch(e){return'$direct'}}
var sent=window.__offerEvents=[];
function track(n,p){var q={${PAGE_PROPS_JS},$referrer:ref(),$process_person_profile:false,$session_id:visit,visit_id:visit,surface:'offer_page',page:D.page,icp:D.icp,lang:D.lang};
  for(var k in p||{})q[k]=p[k];sent.push({event:n,properties:q});if(optedOut()||local()||bot())return;
  try{fetch(PH_HOST+'/i/v0/e/',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({api_key:PH_KEY,event:n,distinct_id:visit,properties:q})}).catch(function(){})}catch(e){}}
track('$pageview');track('landing_viewed',{});

document.querySelectorAll('[data-cta]').forEach(function(a){a.addEventListener('click',function(){track('cta_clicked',{cta:a.dataset.cta})})});

// Demo video: play once per page view, then 25/50/90 % marks.
document.querySelectorAll('video[data-video]').forEach(function(v){var id=v.dataset.video,played=false,marks={};
  v.addEventListener('play',function(){if(played)return;played=true;track('demo_video_played',{video_id:id})});
  v.addEventListener('timeupdate',function(){if(!v.duration)return;var p=v.currentTime/v.duration*100;[25,50,90].forEach(function(m){if(p>=m&&!marks[m]){marks[m]=1;track('demo_video_progress',{video_id:id,pct:m})}})})});

// Step demo: tabs with arrow keys, previous / next.
document.querySelectorAll('.stepper').forEach(function(s){var tabs=[].slice.call(s.querySelectorAll('[role=tab]')),cur=0;
  function go(i,user){i=(i+tabs.length)%tabs.length;tabs.forEach(function(t,j){var on=j===i;t.setAttribute('aria-selected',on);t.tabIndex=on?0:-1;document.getElementById(t.getAttribute('aria-controls')).hidden=!on});cur=i;if(user)track('interactive_demo_step',{step:i+1})}
  tabs.forEach(function(t,i){t.addEventListener('click',function(){go(i,true)});t.addEventListener('keydown',function(e){if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();go(cur+(e.key==='ArrowRight'?1:-1),true);tabs[cur].focus()}})});
  s.querySelectorAll('[data-step]').forEach(function(b){b.addEventListener('click',function(){go(cur+Number(b.dataset.step),true)})})});

// ROI: hours = models × hours × (1 + returned) × share saved; money = hours × rate.
var roi=document.getElementById('roi');
if(roi){var nf=new Intl.NumberFormat(D.lang,{maximumFractionDigits:0}),cf=new Intl.NumberFormat(D.lang,{style:'currency',currency:'EUR',maximumFractionDigits:0});
  var plan=Number(roi.dataset.plan),last='',timer=0;
  function val(id){var x=parseFloat(document.getElementById('roi-'+id).value);return isFinite(x)&&x>0?x:0}
  function bucket(x,b){for(var i=0;i<b.length;i++)if(x<=b[i])return'<='+b[i];return'>'+b[b.length-1]}
  function calc(user){var m=val('models'),h=val('hours'),r=Math.min(val('returned'),100)/100,c=val('rate');
    var hours=m*h*(1+r)*D.saved,money=hours*c;
    document.getElementById('roi-h').textContent=nf.format(hours)+' h';
    document.getElementById('roi-m').textContent=cf.format(money);
    document.getElementById('roi-n').textContent=cf.format(money-plan);
    if(!user)return;var key=[m,h,r,c].join('|');if(key===last)return;clearTimeout(timer);
    timer=setTimeout(function(){last=key;track('roi_calculated',{models_bucket:bucket(m,[5,10,20,50,100]),hours_bucket:bucket(h,[0.5,1,2,4]),rate_bucket:bucket(c,[30,45,60,90]),returned_pct:Math.round(r*100),hours_saved:Math.round(hours),net_eur:Math.round(money-plan)})},800)}
  roi.querySelectorAll('input').forEach(function(i){i.addEventListener('input',function(){calc(true)})});calc(false)}

// Early access: the email Worker the app's forms use.
var ENDPOINT='https://ifc-viewer-email-capture.joelbenitezdonari.workers.dev/subscribe';
document.querySelectorAll('form.lead').forEach(function(form){
  var input=form.querySelector('input[type=email]'),co=form.querySelector('input[name=company]'),submit=form.querySelector('button'),msg=form.querySelector('.msg'),focused=false;
  input.addEventListener('focus',function(){if(focused)return;focused=true;track('lead_form_focus',{})});
  form.addEventListener('submit',function(e){e.preventDefault();var email=input.value.trim();
    if(!email||(input.checkValidity&&!input.checkValidity())){msg.className='msg';msg.textContent=D.t.err;input.focus();return}
    var source='offer:'+D.page+':early_access';
    submit.disabled=true;msg.className='msg';msg.textContent=D.t.saving;
    fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:email,source:source,locale:D.lang,company:co&&co.value.trim()||undefined})})
     .then(function(r){return r.json().then(function(d){return{ok:r.ok||d.ok,d:d}})})
     .then(function(res){if(res.ok||res.d.already){form.classList.add('done');msg.className='msg ok';msg.textContent=D.t.ok;
       track('email_captured',{source:source,already_subscribed:!!res.d.already});track('lead_submitted',{source:source,has_company:!!(co&&co.value.trim())})}else{throw new Error()}})
     .catch(function(){msg.className='msg';msg.textContent=D.t.err;submit.disabled=false;track('lead_form_error',{})})})});
})();`

/** Share of checking time the delivery check removes (labelled assumption in the copy). */
export const ROI_SAVED_SHARE = 0.75

/** The price rows; `'founder'` is the founder offer in its place, with the shared words, and nothing once it has closed. */
function rowsOf(p: OfferCopy, l: Lang): [string, string, string, boolean?][] {
  return p.price.rows.flatMap((r): [string, string, string, boolean?][] => {
    if (r !== 'founder') return [r]
    if (!founderOfferOpen()) return []
    const f = founderTerms(l)
    return [[f.label, f.what, f.limit, true]]
  })
}

const changed = (o: Offer): string => (o === 'delivery' ? DELIVERY_LASTMOD : LASTMOD)

export function renderRaw(o: Offer, l: Lang): string {
  const p = page(o, l), ui = COPY[l].ui
  const canonical = pageUrl(o, l)
  const hero = heroShot(o, l)
  const app = appPath(l)
  const other = OFFERS.find((x) => x !== o)!
  const icp = o === 'delivery' ? 'contractor' : 'engineering'
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', '@id': canonical, url: canonical, name: p.title, description: p.desc, inLanguage: l, isPartOf: { '@id': `${SITE}/` }, dateModified: changed(o) },
      { '@type': 'VideoObject', name: p.video.title, description: plain(p.video.cues.join(' ')), thumbnailUrl: `${SITE}${posterSrc(o, l)}`, contentUrl: `${SITE}${videoSrc(o, 'webm', l)}`,
        uploadDate: LASTMOD, duration: `PT${video(o, l).duration}S`, inLanguage: l },
      { '@type': 'FAQPage', mainEntity: faqItems(o, l).map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: plain(a) } })) },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: ui.home, item: `${SITE}${app}` },
        { '@type': 'ListItem', position: 2, name: p.nav, item: canonical },
      ] },
    ],
  }
  const data = { page: o, icp, lang: l, saved: ROI_SAVED_SHARE, t: { ok: ui.ok, err: ui.err, saving: ui.saving } }
  const heroSet = hero.webp.map(([w, x]) => `${x} ${w}w`).join(', ')

  return `<!doctype html>
<html lang="${l}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(p.title)}</title>
  <meta name="description" content="${esc(p.desc)}" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <link rel="canonical" href="${canonical}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${canonical}" />
  <meta property="og:title" content="${esc(p.title)}" />
  <meta property="og:description" content="${esc(p.desc)}" />
  <meta property="og:site_name" content="IFC Viewer Online" />
  <meta property="og:locale" content="${OG_LOCALE[l]}" />
  <meta property="og:image" content="${SITE}${hero.path}" />
  <meta property="og:image:alt" content="${esc(p.hero.alt)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(p.title)}" />
  <meta name="twitter:description" content="${esc(p.desc)}" />
  <meta name="twitter:image" content="${SITE}${hero.path}" />
${[...LANGS.map((x) => `  <link rel="alternate" hreflang="${x}" href="${pageUrl(o, x)}" />`), `  <link rel="alternate" hreflang="x-default" href="${pageUrl(o, 'en')}" />`].join('\n')}
  <link rel="preload" as="image" type="image/webp" imagesrcset="${heroSet}" imagesizes="(max-width: 1120px) 100vw, 1072px"${hero.phone ? ' media="(min-width: 641px)"' : ''} fetchpriority="high" />${hero.phone ? `\n  <link rel="preload" as="image" type="image/webp" href="${hero.phone}" media="(max-width: 640px)" fetchpriority="high" />` : ''}
  <link rel="icon" href="/favicon.ico" sizes="48x48" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
  <link rel="stylesheet" href="/fonts.css" />
  <script type="application/ld+json">
${json(ld)}
  </script>
  <style>${CSS}${o === 'delivery' ? storyCss('--lc-line', '--lc-text-2') : ''}${EXPLAINERS(o, l) ? explainerCss() : ''}  </style>
</head>
<body>
  <header>
    <div class="container"><a href="${app}" class="nav-cta">IFC Viewer Online</a></div>
  </header>
  <main>
    <section class="hero">
      <div class="container">
        <p class="eyebrow">${esc(p.kicker)}</p>
        <h1>${esc(p.h1[0])} <span>${esc(p.h1[1])}</span></h1>
        <p class="lead">${rich(p.lead, l, o)}</p>
        <div class="go">
          <a href="#early-access" class="btn" data-cta="${o}_hero">${esc(p.cta)}</a>
          <a href="${esc(demoHref(o, l))}" class="alt" data-cta="${o}_demo">${esc(demoLabel(o, l))}</a>
        </div>
        <p class="note">${esc(p.note)}</p>
        ${o === 'report' ? `<div class="proof">
        ${picture(hero, p.hero.alt, p.hero.cap)}
        <dl class="price-line">
${rowsOf(p, l).slice(0, 2).map((r) => `          <div><dt>${esc(r[0])}</dt><dd class="num">${esc(r[1])}</dd></div>`).join('\n')}
        </dl>
        </div>` : picture(hero, p.hero.alt, p.hero.cap)}
      </div>
    </section>

${o === 'delivery' ? `    <div class="container">${storySection(l, ['reply', 'answer'])}</div>\n\n` : ''}${outcomesSection(o, l)}

${sec(p.cost.label, p.cost.h2, p.cost.ps.map((x) => `<p class="prose">${rich(x, l, o)}</p>`).join('\n        '))}

${videoSection(o, l)}

${stepsSection(o, l)}
${o === 'delivery' ? `\n${roiSection(o, l)}\n` : ''}
${sec(p.price.label, p.price.h2, `<div class="table-wrap"><table class="facts">
          <tbody>
${rowsOf(p, l).map((r) => `            <tr${r[3] ? ' data-founder' : ''}><th scope="row">${esc(r[0])}</th><td><strong>${esc(r[1])}</strong></td><td>${rich(r[2], l, o)}</td></tr>`).join('\n')}
          </tbody>
        </table></div>
        <p class="after">${rich(p.price.after, l, o)}</p>`)}

${faqSection(o, l)}

${trustSection(o, l)}

${captureSection(o, l)}

    <section class="section">
      <div class="container">
        <p class="label">${esc(ui.related)}</p>
        <ul class="related">
          <li><a href="${pagePath(other, l)}">${esc(page(other, l).nav)}</a></li>
          <li><a href="/${SOLUTION_SLUGS.contractors[l]}/">${esc(linkLabel('contractors', l))}</a></li>
          <li><a href="/${SOLUTION_SLUGS.engineering[l]}/">${esc(linkLabel('engineering', l))}</a></li>
          <li><a href="${validatorPath(l)}">${esc(linkLabel('validator', l))}</a></li>
          <li><a href="${ctaPricing(o, l)}" data-cta="${o}_pricing">${esc(ui.pricing)}</a></li>
        </ul>
      </div>
    </section>
  </main>
  <footer>
    <div class="container">
      <div class="links">
        <a href="${app}">${esc(ui.home)}</a>
${OFFERS.map((x) => `        <a href="${pagePath(x, l)}">${esc(page(x, l).nav)}</a>`).join('\n')}
        <a href="${pricingPath(l)}">${esc(ui.pricing)}</a>
      </div>
      <p class="copy">IFC Viewer Online © 2026 · MIT</p>
    </div>
  </footer>
  <script type="application/json" id="offer-data">${json(data)}</script>
  <script>${SCRIPT}</script>
</body>
</html>
`
}

/** Link texts for the related list: the first [text](key) of that key in the copy, else the nav names. */
function linkLabel(key: 'contractors' | 'engineering' | 'validator', l: Lang): string {
  const all = JSON.stringify(COPY[l])
  const m = new RegExp(`\\[([^\\]\\["]+)\\]\\(${key}\\)`).exec(all)
  return m ? m[1].charAt(0).toUpperCase() + m[1].slice(1) : key
}

export function render(o: Offer, l: Lang): string {
  return applyChrome(withFounderHide(renderRaw(o, l)))
}

// ── sitemap.xml / llms.txt ────────────────────────────────────────────────────
export const SITEMAP_START = '  <!-- offer-landings:start (scripts/seo/generate-offer-landings.ts) -->'
export const SITEMAP_END = '  <!-- offer-landings:end -->'

export function sitemapBlock(): string {
  return OFFERS.flatMap((o) => LANGS.map((l) => `  <url>
    <loc>${pageUrl(o, l)}</loc>
    <lastmod>${changed(o)}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>${l === 'en' ? '0.9' : '0.8'}</priority>
${LANGS.map((x) => `    <xhtml:link rel="alternate" hreflang="${x}" href="${pageUrl(o, x)}" />`).join('\n')}
    <xhtml:link rel="alternate" hreflang="x-default" href="${pageUrl(o, 'en')}" />
    <image:image><image:loc>${SITE}${heroShot(o, l).path}</image:loc></image:image>
  </url>`)).join('\n')
}

export function updateSitemap(xml: string): string {
  return replaceSitemapBlock(xml.replace(/\r\n/g, '\n'), 'offer-landings', `${SITEMAP_START}\n${sitemapBlock()}\n${SITEMAP_END}\n`, { after: 'organic-pages' })
}

const LLMS_START = '<!-- offer-landings:start -->', LLMS_END = '<!-- offer-landings:end -->'
export function updateLlms(text: string): string {
  const lines = OFFERS.map((o) => `- ${page(o, 'en').nav} (EN, + 9 languages; early access): ${pageUrl(o, 'en')}`).join('\n')
  const block = `${LLMS_START}\n${lines}\n${LLMS_END}`
  const a = text.indexOf(LLMS_START), b = text.indexOf(LLMS_END)
  if (a >= 0 && b > a) return text.slice(0, a) + block + text.slice(b + LLMS_END.length)
  return text.replace(/## Related pages\r?\n/, (m) => `${m}\n${block}\n`)
}

function main(): void {
  let pages = 0
  mkdirSync(join(PUBLIC, VIDEO_DIR, 'captions'), { recursive: true })
  for (const o of OFFERS) for (const l of LANGS) {
    const out = join(PUBLIC, SLUGS[o][l], 'index.html')
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, render(o, l))
    writeFileSync(join(PUBLIC, captionsSrc(o, l)), vtt(o, l))
    pages++
  }
  const sm = join(PUBLIC, 'sitemap.xml')
  writeFileSync(sm, updateSitemap(readFileSync(sm, 'utf8')))
  const ll = join(PUBLIC, 'llms.txt')
  writeFileSync(ll, updateLlms(readFileSync(ll, 'utf8')))
  console.log(`offer-landings: ${pages} pages, ${pages} caption files`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
