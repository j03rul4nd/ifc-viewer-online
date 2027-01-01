// ── Public pricing page ×10 ──────────────────────────────────────────────────
//
//   npx tsx scripts/seo/generate-pricing-pages.ts
//
// Writes public/pricing/index.html and public/<lang>/<slug>/index.html (slugs in
// src/lib/pricing/pricing-paths.ts) and the pages' block in public/sitemap.xml.
// Plain HTML and one small script: the page reads, compares and keeps an email
// with JavaScript off, and stays a few kilobytes.
//
// What it does for the reader (T-387):
// - The home's header (logo, landing nav, sun/moon switch, "open the viewer").
// - One card per plan (Free, one-off report, Pro, Project): one large price, a
//   monthly/yearly switch (pure CSS), one outcome line, 3–5 inclusions and one
//   real product capture. Phones get a price strip first.
// - "Available now (free)" is kept apart from "early access / roadmap": every
//   paid plan says it is not on sale yet (billing is off, D-370).
// - ONE email form for every paid plan; a card's link only preselects the plan.
// - Light and dark from docs/COLOR_SYSTEM.md tokens; follows the system, and
//   the landing's own switch (localStorage 'lp-theme') when it was used.

import { trackerJs } from './static-analytics'
import { BUY_ONLINE, SALE_STAMP, buyTerms, outDir, sharedCopy, withdrawalLink } from './buy-online'
import { WORKSPACE_READY, WORKSPACE_STAMP, isComing } from './workspace-ready'
import { JANUARY_FAQ, ON_SALE_COPY, PAY_TODAY_FAQ, before } from './pricing/on-sale-copy'
import { proGoUrl } from '../../src/lib/billing/billing-paths'
import { billingBuyUrl, parseBuyParams } from '../../src/lib/billing/buy'
import { localizedSrc } from '../../src/lib/blog-image-lang'
import { jpgSize } from './jpg-size'
import { CLEAR_STORY } from './clear-story'
import path from 'path'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { CALL_PATH, PRICING_LANGS, pricingPath, type PricingLang } from '../../src/lib/pricing/pricing-paths'
import { PRICES } from './pricing/pricing-data'
import { founderOfferOpen } from '../../src/lib/pricing/founder-offer'
import { offerText, withFounderHide, withoutOffer } from './founder-offer'
import { FOUNDER_BUY, FOUNDER_COPY, founderPath } from '../../src/lib/founder/founder-list'
import { COPY, IDS_FAQ } from './pricing/pricing-i18n'
import { PAGE_COPY, SHORT_TITLE, type CardPlan } from './pricing/pricing-page-copy'
import { DETAIL_COPY } from './pricing/plan-detail-copy'
import { formatEur } from '../../src/lib/pricing/plans'
import { RULE_COUNT } from '../../src/types'
import { STORY } from './pricing/pricing-story-copy'
import { FUNNEL_COPY } from './pricing/funnel-copy'
import { DOOR_SCRIPT, doorFigure, FILM_CSS, FILM_H, FILM_SCRIPT, filmFigure, type FilmPlan } from './pricing/plan-films'
import { FEATURE_ORDER, FEATURE_PLAN, WORKSPACE_COPY } from './pricing/workspace-features-copy'
import { withSiteHeader } from './landing-chrome'
import { SLUGS as SOLUTION_SLUGS } from './solution-landings/pages'
import { COPY as SOLUTION_COPY } from './solution-landings/copy'
import { founderClosingDay } from '../../src/lib/pricing/founder-terms'
import { replaceSitemapBlock } from './sitemap-block'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', '..')
const SITE = 'https://www.ifcvieweronline.eu'
/** Day the content last changed, for the sitemap: change it with the content. A fixed day, so writing the same pages again changes nothing. */
const LASTMOD = '2026-12-29'

// The validator landing in each language (its own hreflang set, public/<lang>/…).
const VALIDATOR: Record<PricingLang, string> = {
  en: '/ifc-validator/', es: '/es/ifc-validador/', de: '/de/ifc-validator-online/', fr: '/fr/validateur-ifc-en-ligne/',
  pt: '/pt/validador-ifc-online/', it: '/it/validatore-ifc-online/', ca: '/ca/validador-ifc-en-linia/',
  zh: '/zh/ifc-validator-online/', ja: '/ja/ifc-validator-online/', th: '/th/ifc-validator-online/',
}
const LANG_NAME: Record<PricingLang, string> = {
  en: 'English', es: 'Español', de: 'Deutsch', fr: 'Français', pt: 'Português', it: 'Italiano', ca: 'Català', zh: '中文', ja: '日本語', th: 'ไทย',
}

export const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const jsonEsc = (s: string): string => s.replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
const fill = (s: string, v: Record<string, string | number>): string => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? `{${k}}`))

/** Euros formatted the way the language writes them ("€19", "19 €", "19 €"). */
export function eur(lang: PricingLang, n: number): string {
  return formatEur(Math.round(n), lang).replace(/[ \u00a0]/g, '\u202f')
}

// ── Pieces ────────────────────────────────────────────────────────────────────

/** Euros with cents, for per-check prices ("€0.05"). */
export function eurCents(lang: PricingLang, n: number): string {
  return new Intl.NumberFormat(lang, { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n).replace(/ /g, ' ')
}

const CARD_PLANS: readonly CardPlan[] = ['free', 'report', 'pro', 'project']
/** Plans the one email form can be about (everything that is not free). */
export const NOTIFY_PLANS = ['report', 'pro', 'project', 'organization', 'api', 'enterprise'] as const
type NotifyPlan = (typeof NOTIFY_PLANS)[number]

/** One real product capture per plan (public/screens/proof/, made by scripts/seo/proof-captures/capture.cjs). */
export const CAPTURES: Record<CardPlan, { src: string }> = {
  free: { src: '/screens/plans/wukang-3d-light.jpg' },
  report: { src: '/screens/plans/wukang-health.jpg' },
  pro: { src: '/screens/plans/wukang-clash.jpg' },
  project: { src: '/screens/clear/building.jpg' },
}

/** The same capture with the app in the page's language (English keeps the plain name). */
export function inLang(img: { src: string }, lang: PricingLang): { src: string; w: number; h: number } {
  const src = localizedSrc(img.src, true, lang)
  return { src, ...jpgSize(src) }
}

/** Alt text of a card's capture: the Wukang shots share the detail pages' wording. */
export function captureAlt(lang: PricingLang, plan: CardPlan): string {
  const d = DETAIL_COPY[lang]
  if (plan === 'free') return d.realCapture
  if (plan === 'report' || plan === 'pro') return d.plans[plan].features[0].alt
  return CLEAR_STORY[lang].steps.problems.h
}

/** A row label without its trailing "(coming)", for labels under a heading that already says it is not on sale. */
export const stripComing = (s: string): string => s.replace(/\s*[(（][^()（）]*[)）]\s*$/, '')

/** The 3–5 concrete things each plan card lists. What is not built keeps its "coming" mark. */
export function inclusions(lang: PricingLang, plan: CardPlan): string[] {
  const c = COPY[lang], p = PAGE_COPY[lang], r = c.rows
  const withValue = (id: 'storage' | 'checks', v: 'pro' | 'project') => `${stripComing(r[id].label)}: ${r[id][v]}`
  if (plan === 'free') return p.freeInc
  if (plan === 'report') return p.reportInc.map((s) => fill(s, { n: PRICES.report.keptMonths }))
  if (plan === 'pro' && p.proInc) return p.proInc
  if (plan === 'project' && p.projectInc) return [...p.projectInc, fill(c.price.seats, { n: PRICES.project.seats })]
  if (plan === 'pro') return [p.proClash, r.link.pro!, withValue('storage', 'pro'), withValue('checks', 'pro')]
  return [p.projClash, r.link.project!, r.ids.label, fill(c.price.seats, { n: PRICES.project.seats }), withValue('storage', 'project')]
}

export const CHECK = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
export const CLOCK = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="5.75" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 5v3.2l2 1.3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>'
export const LOGO = '<img src="/brand/mark-72.webp" width="22" height="22" alt="">'
export const SUN = '<svg class="ic-sun" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>'
export const MOON = '<svg class="ic-moon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>'

/** Big number + unit line; Pro and Project carry both billing periods, CSS shows one. */
function price(lang: PricingLang, plan: CardPlan): string {
  const p = PAGE_COPY[lang]
  const big = (n: number, cls = '') => `<strong class="amt${cls}">${esc(eur(lang, n))}</strong>`
  if (plan === 'free') return `<p class="price">${big(0)}<span class="unit">${esc(p.forever)}</span></p>`
  if (plan === 'report') return `<p class="price">${big(PRICES.report.single)}<span class="unit">${esc(fill(p.perModel, { q: eur(lang, PRICES.report.pack5) }))}</span></p>`
  const d = plan === 'pro' ? PRICES.pro : PRICES.project
  const unit = plan === 'pro' ? p.perMonth : p.perCompany
  return `<p class="price">${big(d.monthly, ' pm')}${big(d.perMonthYearly, ' py')}<span class="unit">${esc(unit)}</span></p>`
    + `<p class="bill-note"><span class="pm">${esc(p.billedMonthly)}</span><span class="py">${esc(fill(p.billedYearly, { t: eur(lang, d.yearly) }))}</span></p>`
}

// ── Buying online (T-492) ────────────────────────────────────────────────────
// Off by default: the pages say "tell me when it opens" (billing opens 2027-01).
// With the switch on (buy-online.ts), Pro goes straight to payment (go=1, no
// account needed) and the report to the app's /billing/buy page. Project asks
// for an email, on or off: never a call nor checkout. The API is a guided pilot,
// on or off, so it does the same.
const BUYABLE = new Set(['report', 'pro'])
export const BUY_COPY: Record<PricingLang, string> = {
  en: 'Buy {name}', es: 'Comprar {name}', de: '{name} kaufen', fr: 'Acheter {name}', pt: 'Comprar {name}',
  it: 'Acquista {name}', ca: 'Comprar {name}', zh: '购买 {name}', ja: '{name} を購入', th: 'ซื้อ {name}',
}

/** Pro buy links follow the monthly/yearly switch, except the ladder's: it always shows the monthly price (emitted only with BUY_ONLINE). */
const BUY_SCRIPT = `(function(){function iv(){var y=document.getElementById('bill-y');return y&&y.checked?'year':'month'}
function sync(){document.querySelectorAll('a[data-buy="pro"]').forEach(function(a){if(!a.closest('.ladder'))a.href=a.getAttribute('href').replace(/interval=\\w+/,'interval='+iv())})}
document.querySelectorAll('.bill input').forEach(function(i){i.addEventListener('change',sync)});sync()})();`

/** The buy page for a plan, with its choice written out: one report, or Pro with the billing period (the script follows the switch) and opens payment. */
export function buyHref(plan: string, lang: PricingLang): string {
  return esc(plan === 'pro' ? proGoUrl('month', lang) : billingBuyUrl(parseBuyParams(`plan=${plan}`), { lang }))
}

/** Writing to us about Project: our contact page, in the reader's language and with no account. */
export const writeLink = (lang: PricingLang, cls = 'btn btn-quiet'): string =>
  `<a class="${cls}" href="${CALL_PATH}?lang=${lang}" data-cta="write_project" rel="nofollow">${esc(sharedCopy(lang).talk)}</a>`

function notifyLink(lang: PricingLang, plan: NotifyPlan, label: string, cls = 'btn btn-main'): string {
  if (BUY_ONLINE && BUYABLE.has(plan)) {
    const name = (COPY[lang].names as Record<string, string>)[plan] ?? plan
    return `<a class="${cls.replace('btn-quiet', 'btn-main')}" href="${buyHref(plan, lang)}" data-buy="${plan}" data-cta="buy_${plan}" rel="nofollow">${esc(fill(BUY_COPY[lang], { name }))}</a>`
  }
  return `<a class="${cls}" href="?plan=${plan}#notify" data-notify="${plan}" hreflang="${lang}">${esc(label)}</a>`
}

function card(lang: PricingLang, plan: CardPlan): string {
  const c = COPY[lang], p = PAGE_COPY[lang], img = inLang(CAPTURES[plan], lang), free = plan === 'free'
  // Languages without their own line use the heading of the plan's page; the free card's button already says it.
  const short = SHORT_TITLE[lang]?.[plan] ?? (free ? '' : DETAIL_COPY[lang].plans[plan].h1)
  const badge = free ? `<p class="badge now">${CHECK}${esc(p.now)}</p>` : BUY_ONLINE ? '' : `<p class="badge early">${CLOCK}${esc(c.price.soon)}</p>`
  const cta = free
    ? `<a class="btn btn-main" href="${lang === 'en' ? '/' : `/${lang}/`}" data-cta="card_free" hreflang="${lang}">${esc(c.cta.free)}</a>`
    : notifyLink(lang, plan, p.notifyCta, 'btn btn-quiet')
  return `
        <article class="card c-${plan}" id="plan-${plan}" aria-labelledby="n-${plan}">
          ${badge}
          <h3 id="n-${plan}">${esc(c.names[plan])}</h3>${short ? `
          <p class="purpose">${esc(short)}</p>` : ''}
          ${price(lang, plan)}
          <p class="outcome">${esc(free ? p.freeOutcome : DETAIL_COPY[lang].plans[plan].lead)}</p>
          <ul class="inc${free || BUY_ONLINE ? '' : ' later'}">${inclusions(lang, plan).map((s) => `<li>${free || (BUY_ONLINE && !isComing(lang, s)) ? CHECK : CLOCK}<span>${esc(s)}</span></li>`).join('')}</ul>
          ${cta}${plan === 'pro' || plan === 'report' ? buyTerms(lang, plan === 'report') : ''}
          ${free ? '' : `<a class="more-link" href="${pricingPath(lang)}${plan}/" hreflang="${lang}">${esc(DETAIL_COPY[lang].seeAll.replace('{name}', c.names[plan]))} →</a>`}
          <figure class="shot"><picture><source srcset="${img.src.replace(/\.jpg$/, '.webp')}" type="image/webp" /><img src="${img.src}" width="${img.w}" height="${img.h}" alt="${esc(captureAlt(lang, plan))}" loading="lazy" decoding="async" /></picture><figcaption>${esc(captureAlt(lang, plan))}</figcaption></figure>
        </article>`
}

/** One case through the four plans, and Pro against Project. The same step opens each plan's page. */
function planExample(lang: PricingLang): string {
  const { example: { heading, scenario, steps }, comparison } = PAGE_COPY[lang]
  const { names } = COPY[lang]
  return `
    <section class="sec wrap plan-example" id="example" aria-labelledby="example-h">
      <h2 id="example-h">${esc(heading)}</h2>
      <p class="sub">${esc(scenario)}</p>
      <dl>${CARD_PLANS.map((plan) => `
        <div><dt>${esc(names[plan])}</dt><dd>${esc(steps[plan])}</dd></div>`).join('')}
      </dl>
      <details class="fold plan-diff">
        <summary><span class="fold-h">${esc(comparison.heading)}</span></summary>
        <table role="table">
          <thead role="rowgroup"><tr role="row"><td role="cell"></td><th scope="col" role="columnheader">${esc(names.pro)}</th><th scope="col" role="columnheader">${esc(names.project)}</th></tr></thead>
          <tbody role="rowgroup">${comparison.rows.map(([task, pro, project]) => `
            <tr role="row"><th scope="row" role="rowheader">${esc(task)}</th><td role="cell"><b aria-hidden="true">${esc(names.pro)}</b>${esc(pro)}</td><td role="cell"><b aria-hidden="true">${esc(names.project)}</b>${esc(project)}</td></tr>`).join('')}
          </tbody>
        </table>
      </details>
    </section>`
}

function plans(lang: PricingLang): string {
  const c = COPY[lang], p = PAGE_COPY[lang]
  const glance = CARD_PLANS.map((pl) => `<a href="#plan-${pl}"><span>${esc(c.names[pl])}</span><strong>${esc(eur(lang, pl === 'free' ? 0 : pl === 'report' ? PRICES.report.single : PRICES[pl].monthly))}</strong></a>`).join('')
  return `
    <section class="sec plans wrap" id="plans" aria-labelledby="plans-h">
      <nav class="glance" aria-label="${esc(c.plans.h2)}">${glance}</nav>
      <div class="plans-head">
        <h2 id="plans-h">${esc(c.plans.h2)}</h2>
        <fieldset class="bill"><legend>${esc(p.billing)}</legend>
          <label><input type="radio" name="bill" value="monthly" id="bill-m" checked /><span>${esc(p.monthly)}</span></label>
          <label><input type="radio" name="bill" value="yearly" id="bill-y" /><span>${esc(p.yearly)}</span></label>
        </fieldset>
      </div>
      <p class="vat-note" data-vat>${esc(p.vat)}</p>
      <div class="cards">${CARD_PLANS.map((pl) => card(lang, pl)).join('')}
      </div>
${!founderOfferOpen() ? '' : `      <p class="founder" data-founder>${esc(fill(c.price.founder, { n: PRICES.founder.discountPct, t: PRICES.founder.customers, m: PRICES.founder.months, date: founderClosingDay(lang) }))} <a href="${founderPath(lang)}" data-cta="founder_page">${esc(BUY_ONLINE ? FOUNDER_BUY[lang].label : FOUNDER_COPY[lang].more)}</a>${BUY_ONLINE ? ` · <a href="${esc(proGoUrl('year', lang))}" data-cta="founder_buy" rel="nofollow">${esc(FOUNDER_BUY[lang].cta)}</a>` : ''}</p>
`}      <p class="soft-ask">${esc(BUY_ONLINE ? ON_SALE_COPY[lang].softAsk : FUNNEL_COPY[lang].softAsk)}</p>
    </section>`
}

/**
 * Solibri Essential, a year: the first plan with model checking. Starter (€99) only
 * views models and reviews results, so the copy always names Essential with this price.
 */
export const SOLIBRI_FROM_YEARLY = 1428
/** Email-list source of the €19 certified-pack reservation (T-435); billing opens 2027-01. */
export const TRIPWIRE_SOURCE = 'tripwire_cert_pack'

/** Commitment ladder: free sample → certified pack, paid once → Pro; plus the Solibri anchor and a reserve form. */
function ladder(lang: PricingLang): string {
  const c = COPY[lang], l = PAGE_COPY[lang].ladder
  const home = lang === 'en' ? '/' : `/${lang}/`
  return `
    <section class="sec wrap" id="cert-pack" aria-labelledby="ladder-h">
      <h2 id="ladder-h">${esc(l.h2)}</h2>
      <ol class="ladder">
        <li><h3>${esc(l.freeName)}</h3><p class="step-price">${esc(eur(lang, 0))}</p><p>${esc(l.freeBody)}</p>
          <a class="link" href="${home}" data-cta="ladder_free" hreflang="${lang}">${esc(c.cta.free)}</a></li>
        <li class="pack"><h3>${esc(l.packName)}</h3><p class="step-price">${esc(eur(lang, PRICES.report.single))} <span class="unit">${esc(l.once)}</span></p><p>${esc(BUY_ONLINE ? before(l.packBody, ON_SALE_COPY[lang].packCut) : l.packBody)}</p>
          ${BUY_ONLINE ? notifyLink(lang, 'report', '', 'link') : `<form class="wl tripwire" novalidate data-source="${TRIPWIRE_SOURCE}">
            <label for="tw-email">${esc(c.dialog.email)}</label>
            <span class="wl-row"><input id="tw-email" name="email" type="email" required autocomplete="email" placeholder="${esc(c.dialog.emailPh)}" />
            <button type="submit" class="btn btn-main">${esc(l.reserveCta)}</button></span>
            <span class="note">${esc(l.noCharge)}</span>
            <span class="msg" role="status"></span>
          </form>`}</li>
        <li><h3>${esc(l.proName)}</h3><p class="step-price">${esc(eur(lang, PRICES.pro.monthly))} <span class="unit">${esc(l.perMonth)}</span></p><p>${esc(l.proBody)}</p>
          ${notifyLink(lang, 'pro', PAGE_COPY[lang].notifyCta, 'link')}</li>
      </ol>
      <p class="anchor">${esc(fill(l.anchor, { s: eur(lang, SOLIBRI_FROM_YEARLY) }))}</p>
    </section>`
}

function more(lang: PricingLang): string {
  const c = COPY[lang], m = c.more, p = PAGE_COPY[lang]
  const item = (plan: 'organization' | 'api' | 'enterprise', priceText: string, body: string, cta: string) => `
        <article class="mini" id="plan-${plan}">
          ${BUY_ONLINE ? '' : `<p class="badge early">${CLOCK}${esc(c.price.soon)}</p>`}
          <h3>${esc(c.names[plan])}</h3>
          <p class="mini-price">${esc(priceText)}</p>
          <p class="body">${body}</p>
          ${notifyLink(lang, plan, cta, 'link')}
        </article>`
  return `
    <section class="sec wrap" id="more" aria-labelledby="more-h">
      <details class="fold"><summary><span class="fold-h" id="more-h">${esc(c.reception.h2)}</span><span class="fold-sub">${esc(FUNNEL_COPY[lang].teamsMore)}</span></summary>
      <div class="minis">${item('organization', fill(c.reception.org, { p: eur(lang, PRICES.organization.fromMonthly) }), esc(c.reception.orgBody), c.cta.talk)}${item('api', fill(m.apiPrice, { p: eur(lang, PRICES.api.monthly), n: new Intl.NumberFormat(lang).format(PRICES.api.includedChecks), c: eurCents(lang, PRICES.api.perCheck) }), esc(m.api), c.cta.talk)}${item('enterprise', fill(m.entPrice, { p: eur(lang, PRICES.enterprise.fromYearly) }), `${esc(m.ent)} <a href="/on-premise-ifc-validator/">${esc(m.onPrem)}</a>`, c.cta.talk)}
      </div></details>
    </section>`
}

function split(lang: PricingLang): string {
  const c = COPY[lang], p = PAGE_COPY[lang], r = c.rows
  const later = [r.link.label, r.ids.label, r.history.label, r.storage.label, r.checks.label].map(stripComing)
  return `
    <section class="sec wrap" id="now-next" aria-labelledby="split-h">
      <h2 id="split-h">${esc(p.splitH2)}</h2>
      <div class="split">
        <div class="col now"><h3>${CHECK}${esc(p.nowH)}</h3><p>${esc(r.browser.note!)}</p>
          <a class="btn btn-main" href="${lang === 'en' ? '/' : `/${lang}/`}" data-cta="split_free" hreflang="${lang}">${esc(c.cta.free)}</a></div>
        <div class="col next"><h3>${CLOCK}${esc(BUY_ONLINE ? ON_SALE_COPY[lang].nextH : p.nextH)}</h3><ul>${later.map((s) => `<li>${esc(s)}</li>`).join('')}</ul><p class="status">${offerText(lang, BUY_ONLINE ? ON_SALE_COPY[lang].status : c.status)}</p></div>
      </div>
    </section>`
}

function notify(lang: PricingLang): string {
  const c = COPY[lang], p = PAGE_COPY[lang]
  // On sale, only what starts with a conversation still asks for an email.
  const asked = NOTIFY_PLANS.filter((pl) => !BUY_ONLINE || pl === 'project' || pl === 'organization' || pl === 'api' || pl === 'enterprise')
  const chips = asked.map((pl) => `<label><input type="radio" name="plan" value="${pl}"${pl === (BUY_ONLINE ? 'project' : 'pro') ? ' checked' : ''} /><span>${esc(c.names[pl])}</span></label>`).join('')
  return `
    <section class="sec wrap" id="notify" aria-labelledby="notify-h">
      <form class="wl notify" novalidate>
        <h2 id="notify-h">${esc(BUY_ONLINE ? ON_SALE_COPY[lang].notifyH2 : p.notifyH2)}</h2>
        ${BUY_ONLINE ? `<p class="sub">${esc(ON_SALE_COPY[lang].notifySub)}</p>` : `<p class="sub">${offerText(lang, FUNNEL_COPY[lang].closeAsk)}</p>
        <p class="sub small">${esc(c.dialog.desc)}</p>`}
        <fieldset class="chips"><legend>${esc(p.planLegend)}</legend>${chips}</fieldset>
        <label for="wl-email">${esc(c.dialog.email)}</label>
        <span class="wl-row"><input id="wl-email" name="email" type="email" required autocomplete="email" placeholder="${esc(c.dialog.emailPh)}" />
        <button type="submit" class="btn btn-main">${esc(c.dialog.join)}</button></span>
        <span class="msg" role="status"></span>
      </form>
    </section>`
}

// ── Story blocks (T-436) ─────────────────────────────────────────────────────

/** Numbers every story string may use, formatted for the language. */
/** The plan films that exist so far, side by side, under the plan cards. */
function films(lang: PricingLang): string {
  const figs = (['report', 'pro', 'project'] as FilmPlan[]).map((p) => filmFigure(ROOT, lang, p)).filter(Boolean)
  if (!figs.length) return ''
  return `
    <section class="sec wrap" id="films" aria-labelledby="films-h">
      <h2 id="films-h">${esc(FILM_H[lang])}</h2>
      <div class="pfilms n${figs.length}">${figs.join('')}</div>
    </section>`
}

function storyVars(lang: PricingLang): Record<string, string> {
  const n = new Intl.NumberFormat(lang, { useGrouping: 'always' } as Intl.NumberFormatOptions)
  return { n: n.format(RULE_COUNT), s: eur(lang, SOLIBRI_FROM_YEARLY), r: eur(lang, PRICES.report.single), p: eur(lang, PRICES.pro.monthly), d: String(PRICES.founder.discountPct), f: String(PRICES.founder.customers), date: founderClosingDay(lang) }
}

/** Real captures for the 3 scenes (public/screens/proof/, scripts/seo/proof-captures/capture.cjs). */
export const SCENE_SHOTS: (null | { src: string })[] = [
  { src: '/screens/proof/validation-crop.jpg' },
  { src: '/screens/proof/auto-fix.jpg' },
  { src: '/screens/proof/certificate-crop.jpg' },
]

function hero(lang: PricingLang): string {
  const s = STORY[lang], home = lang === 'en' ? '/' : `/${lang}/`
  return `
    <section class="hero wrap" id="story-hero" data-block="hero">
      <h1>${esc(s.h1)}</h1>
      <p class="lead">${esc(s.lead)}</p>
      <p class="hero-acts"><a class="btn btn-main" href="${home}" data-cta="hero_check" hreflang="${lang}">${esc(s.cta)}</a>
        <a class="btn btn-quiet" href="#plans" data-cta="hero_plans">${esc(s.toPlans)}</a></p>
    </section>${doorFigure(ROOT, lang)}`
}

/**
 * Text-free story clip rendered in Blender from the Hotel Vela sample model
 * (Blender, vela.py in the launch-clips workshop; render-pricing-vsl.py made the first, dark one). Captions stay in the HTML so they
 * localise. No autoplay attribute: the page script plays it when it scrolls into
 * view, picks the 4:5 cut on narrow screens and leaves the poster alone when the
 * visitor prefers reduced motion.
 */
export const STORY_CLIP = {
  wide: { mp4: '/media/pricing/pricing-story.mp4', poster: '/media/pricing/pricing-story.jpg', w: 1280, h: 720 },
  tall: { mp4: '/media/pricing/pricing-story-vertical.mp4', poster: '/media/pricing/pricing-story-vertical.jpg', w: 864, h: 1080 },
}

function storyClip(lang: PricingLang): string {
  const { wide, tall } = STORY_CLIP
  if (!existsSync(path.join(process.cwd(), 'public', wide.mp4))) return ''
  const cap = esc(FUNNEL_COPY[lang].clip)
  return `
      <figure class="shot story-clip">
        <video muted loop playsinline preload="none" width="${wide.w}" height="${wide.h}" poster="${wide.poster}" data-clip data-wide="${wide.mp4}" data-tall="${tall.mp4}" data-tall-poster="${tall.poster}" aria-label="${cap}"></video>
        <figcaption>${cap}</figcaption>
      </figure>`
}

function scenes(lang: PricingLang): string {
  const s = STORY[lang]
  const li = s.scenes.map((sc, i) => {
    const shot = SCENE_SHOTS[i], img = shot && inLang(shot, lang)
    const fig = img && sc.alt ? `<figure class="shot scene-shot"><picture><source srcset="${img.src.replace(/\.jpg$/, '.webp')}" type="image/webp" /><img src="${img.src}" width="${img.w}" height="${img.h}" alt="${esc(sc.alt)}" loading="lazy" decoding="async" /></picture></figure>` : ''
    return `<li><p class="scene-n">${esc(sc.name)}</p><h3>${esc(sc.title)}</h3><p>${esc(sc.body)}</p>${fig}</li>`
  }).join('')
  return `
    <section class="sec wrap" id="story" aria-labelledby="story-h">
      <h2 id="story-h">${esc(s.scenesH2)}</h2>
      <p class="sub validation-stat">${esc(fill(s.validationStat, storyVars(lang)))}</p>${storyClip(lang)}
      <ol class="scenes">${li}</ol>
    </section>`
}

/** What we are building in the paid workspace (a preview today), each feature tagged with the plan that opens it. */
function workspace(lang: PricingLang): string {
  const w = WORKSPACE_COPY[lang], c = COPY[lang]
  const dir = existsSync(path.join(process.cwd(), 'public', 'media', 'launch', lang, 'files.mp4')) ? lang : 'en'
  const li = FEATURE_ORDER.map((id) => {
    const [t, b] = w.items[id]
    return `<li><span class="ws-plan">${esc(c.names[FEATURE_PLAN[id]])}</span><h3>${esc(t)}</h3><p>${esc(b)}</p></li>`
  }).join('')
  return `
    <section class="sec wrap" id="workspace" aria-labelledby="ws-h">
      <h2 id="ws-h">${esc(w.h2)}</h2>
      <p class="sub">${esc(BUY_ONLINE && !WORKSPACE_READY ? ON_SALE_COPY[lang].workspaceSub : w.sub)}</p>
      <figure class="shot clip">
        <video controls muted playsinline preload="none" width="1920" height="1080" poster="/media/launch/${dir}/files.jpg" aria-label="${esc(w.clip)}">
          <source src="/media/launch/${dir}/files.mp4" type="video/mp4" />
        </video>
      </figure>
      <details class="fold"><summary><span class="fold-h">${esc(fill(FUNNEL_COPY[lang].wsMore, { n: FEATURE_ORDER.length }))}</span></summary>
      <ul class="ws-feats">${li}</ul></details>
    </section>`
}

const WS_CSS = '#workspace .clip{margin:24px 0 0}#workspace video{width:100%;height:auto;border-radius:10px;border:1px solid var(--line,rgba(127,127,127,.25))}.ws-feats{list-style:none;padding:0;margin:0;display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(min(240px,100%),1fr))}.ws-feats li{border:1px solid var(--line,rgba(127,127,127,.25));border-radius:10px;padding:14px 16px}.ws-feats h3{margin:6px 0 4px;font-size:15px}.ws-feats p{margin:0;font-size:14px;opacity:.85}.ws-plan{font-size:12px;opacity:.7;text-transform:uppercase;letter-spacing:.04em}'

function compare(lang: PricingLang): string {
  const s = STORY[lang], v = storyVars(lang)
  const rows = (['time', 'price', 'privacy'] as const).map((k) => {
    const r = s.cmpRows[k]
    return `<tr role="row"><th scope="row" role="rowheader">${esc(r.label)}</th>${r.cells.map((c, i) => `<td role="cell" data-col="${esc(s.cmpCols[i])}"${i === 2 ? ' class="us"' : ''}>${esc(fill(c, v))}</td>`).join('')}</tr>`
  }).join('')
  return `
    <section class="sec wrap" id="compare" aria-labelledby="compare-h">
      <h2 id="compare-h">${esc(s.cmpH2)}</h2>
      <div class="cmp3"><table role="table"><thead role="rowgroup"><tr role="row"><td role="cell"></td>${s.cmpCols.map((c, i) => `<th scope="col" role="columnheader"${i === 2 ? ' class="us"' : ''}>${esc(c)}</th>`).join('')}</tr></thead><tbody role="rowgroup">${rows}</tbody></table></div>
      <p class="anchor">${esc(s.cmpNote)}</p>
    </section>`
}

/** Where the story FAQ answers about the founder offer. */
export const FOUNDER_FAQ = 2
interface FaqItem { q: string; a: string; founder?: boolean }

/** Objections first (T-436), then the plan questions that were already there. */
export function faqItems(lang: PricingLang): FaqItem[] {
  const v = storyVars(lang)
  const story = STORY[lang].faq.map(({ q, a }, i): FaqItem => ({ q, a: fill(a, v), founder: i === FOUNDER_FAQ })), items: FaqItem[] = COPY[lang].faq.items
  const ids = IDS_FAQ[lang] ? [IDS_FAQ[lang]] : []
  if (!BUY_ONLINE) return [...story, ...items, ...ids]
  return [...story.filter((_, i) => i !== JANUARY_FAQ), ...items.map((x, i) => (i === PAY_TODAY_FAQ ? { q: x.q, a: ON_SALE_COPY[lang].payToday } : x)), ...ids]
}

function faq(lang: PricingLang): string {
  return `
    <section class="sec wrap" id="faq" aria-labelledby="faq-h">
      <h2 id="faq-h">${esc(STORY[lang].faqH2)}</h2>
      <div class="faq">${faqItems(lang).filter((f) => !f.founder || founderOfferOpen()).map((f) => `<details${f.founder ? ' data-founder' : ''}><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</div>
    </section>`
}

function close(lang: PricingLang): string {
  const s = STORY[lang], home = lang === 'en' ? '/' : `/${lang}/`
  return `
    <section class="sec wrap close" id="close" aria-labelledby="close-h">
      <h2 id="close-h">${esc(s.closeH2)}</h2>
      <p><a class="btn btn-main" href="${home}" data-cta="close_check" hreflang="${lang}">${esc(s.cta)}</a></p>
${founderOfferOpen() ? `      <p class="small" data-founder>${esc(fill(BUY_ONLINE ? before(s.closeNote, ' · ') : s.closeNote, storyVars(lang)))}</p>
` : ''}    </section>`
}

/** schema.org offers, the D-370 numbers; paid ones are pre-order (not on sale). */
export function offers(lang: PricingLang): Record<string, unknown>[] {
  const c = COPY[lang]
  const PRE = 'https://schema.org/PreOrder', SOLD = BUY_ONLINE ? 'https://schema.org/InStock' : PRE
  const o = (name: string, price: number, availability: string, unit?: string) => ({
    '@type': 'Offer', name, price: String(price), priceCurrency: 'EUR', availability,
    ...(unit ? { priceSpecification: { '@type': 'UnitPriceSpecification', price: String(price), priceCurrency: 'EUR', unitText: unit } } : {}),
  })
  return [
    o(c.names.free, 0, 'https://schema.org/InStock'),
    o(c.names.report, PRICES.report.single, SOLD),
    o(c.names.pro, PRICES.pro.monthly, SOLD, 'MONTH'),
    o(c.names.project, PRICES.project.monthly, PRE, 'MONTH'),
    o(c.names.organization, PRICES.organization.fromMonthly, PRE, 'MONTH'),
    o(c.names.api, PRICES.api.monthly, PRE, 'MONTH'),
    o(c.names.enterprise, PRICES.enterprise.fromYearly, PRE, 'YEAR'),
  ]
}

/** On sale there is no reservation form: its script goes too. */
const withoutReservation = (s: string): string => `${before(s, '// The €19 certified pack')}\n})();`

// ── Page ──────────────────────────────────────────────────────────────────────

export function renderPricingPage(lang: PricingLang): string {
  const c = COPY[lang]
  const description = BUY_ONLINE ? ON_SALE_COPY[lang].description : c.meta.description
  const url = SITE + pricingPath(lang)
  const alternates = [...PRICING_LANGS.map((l) => `  <link rel="alternate" hreflang="${l}" href="${SITE}${pricingPath(l)}" />`),
    `  <link rel="alternate" hreflang="x-default" href="${SITE}${pricingPath('en')}" />`].join('\n')
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', '@id': url, url, name: c.meta.title, description, isPartOf: { '@id': `${SITE}/` }, inLanguage: lang },
      { '@type': 'Product', name: 'IFC Viewer Online', url, description, image: `${SITE}/og-image${lang === 'en' ? '' : `-${lang}`}.png`, brand: { '@type': 'Brand', name: 'IFC Viewer Online' }, offers: offers(lang) },
      { '@type': 'FAQPage', mainEntity: faqItems(lang).filter((f) => !f.founder).map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: withoutOffer(lang, a) } })) },
    ],
  }
  // Strings the script needs, already in this language.
  const i18n = { saving: c.dialog.saving, ok: c.dialog.ok, err: c.dialog.err, twOk: BUY_ONLINE ? '' : PAGE_COPY[lang].ladder.reserved }
  const home = lang === 'en' ? '/' : `/${lang}/`
  return withSiteHeader(withFounderHide(`<!doctype html>
<html lang="${c.htmlLang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(c.meta.title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="robots" content="index, follow" />
  ${SALE_STAMP}
  ${WORKSPACE_STAMP}
  <meta name="color-scheme" content="dark light" />
  <link rel="canonical" href="${url}" />
${alternates}
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${url}" />
  <meta property="og:title" content="${esc(c.meta.title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:site_name" content="IFC Viewer Online" />
  <meta property="og:image" content="${SITE}/og-image${lang === 'en' ? '' : `-${lang}`}.png" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="stylesheet" href="/fonts.css" />
  <script>try{var t=localStorage.getItem('lp-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}</script>
  <script type="application/ld+json">${jsonEsc(JSON.stringify(ld))}</script>
  <style>${PAGE_CSS}${WS_CSS}${FILM_CSS}</style>
</head>
<body>
  <a class="skip" href="#plans">${esc(c.plans.h2)}</a>
  <header></header>

  <main>
${hero(lang)}
<div data-block="plans">
${plans(lang)}
${planExample(lang)}
${films(lang)}
${ladder(lang)}
</div>
<div data-block="scenes">
${scenes(lang)}
${workspace(lang)}
</div>
<div data-block="compare">
${compare(lang)}
${split(lang)}
${more(lang)}
</div>
<div data-block="faq">
${faq(lang)}
</div>
<div data-block="close" class="finale">
${close(lang)}
${notify(lang)}
</div>
  </main>
  <nav class="sticky-cta" id="sticky-cta" aria-label="${esc(c.plans.h2)}">
    <a class="btn btn-main" href="${home}" data-cta="sticky_free" hreflang="${lang}">${esc(c.cta.free)}</a>
    ${BUY_ONLINE ? notifyLink(lang, 'pro', '', 'btn btn-quiet') : `<a class="btn btn-quiet" href="#notify" data-cta="sticky_notify">${esc(FUNNEL_COPY[lang].sticky)}</a>`}
  </nav>

  <footer class="wrap foot">
    <nav aria-label="${esc(LANG_NAME[lang])}" class="langs">${PRICING_LANGS.map((l) => l === lang
      ? `<span aria-current="page">${LANG_NAME[l]}</span>`
      : `<a href="${pricingPath(l)}" hreflang="${l}" lang="${l}">${LANG_NAME[l]}</a>`).join('')}</nav>
    <p><a href="${home}">IFC Viewer Online</a><a href="${VALIDATOR[lang]}">${esc(c.nav.validator)}</a><a href="/on-premise-ifc-validator/">${esc(c.footer.onPrem)}</a><a href="/${SOLUTION_SLUGS.contractors[lang]}/">${esc(SOLUTION_COPY[lang].pages.contractors.nav)}</a><a href="/${SOLUTION_SLUGS.engineering[lang]}/">${esc(SOLUTION_COPY[lang].pages.engineering.nav)}</a><a href="/sdk/">SDK</a><a href="/privacy/">${esc(c.footer.privacy)}</a><a href="/terms/">${esc(c.footer.terms)}</a>${withdrawalLink(lang)}</p>
  </footer>

  <script type="application/json" id="pricing-i18n">${jsonEsc(JSON.stringify(i18n))}</script>
  <script>${FILM_SCRIPT}${DOOR_SCRIPT}${(BUY_ONLINE ? withoutReservation(SCRIPT) : SCRIPT).replace('__LANG__', lang)}${BUY_ONLINE ? BUY_SCRIPT : ''}</script>
</body>
</html>
`)).replace('data-sn-open', 'data-sn-open data-cta="header_open"')
}


// ── Styles ────────────────────────────────────────────────────────────────────
// Colour values live only in the two token blocks (docs/COLOR_SYSTEM.md); the
// rest of the sheet names roles. Three text sizes: 13, 16 and the plan price 18.

export const CSS = `
:root{
  --canvas:#100f0c;--panel:#181714;--raised:#21201d;--line:#34332e;
  --text-3:#94928d;--text-2:#b2b1ab;--text:#ecebe7;
  --accent:#0a8481;--on-accent:#ffffff;--accent-text:#55cac3;--warn:#f2af48;
  --pick:rgba(85,202,195,.08);--scrim:rgba(0,0,0,.6);
  --t-s:13px;--t-b:16px;--t-l:18px;
}
@media (prefers-color-scheme: light){:root:not([data-theme="dark"]){
  --canvas:#f4f3f0;--panel:#fefdfc;--raised:#e9e8e4;--line:#d5d4d0;
  --text-3:#65635e;--text-2:#4e4d48;--text:#1c1b16;
  --accent:#00696a;--on-accent:#ffffff;--accent-text:#00696a;--warn:#915c08;
  --pick:rgba(0,105,106,.07);--scrim:rgba(28,27,22,.45);
}}
:root[data-theme="light"]{
  --canvas:#f4f3f0;--panel:#fefdfc;--raised:#e9e8e4;--line:#d5d4d0;
  --text-3:#65635e;--text-2:#4e4d48;--text:#1c1b16;
  --accent:#00696a;--on-accent:#ffffff;--accent-text:#00696a;--warn:#915c08;
  --pick:rgba(0,105,106,.07);--scrim:rgba(28,27,22,.45);
}
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html{background:var(--canvas);color:var(--text);font:400 var(--t-b)/1.55 'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;-webkit-text-size-adjust:100%}
body{background:var(--canvas);min-height:100vh}
a{color:var(--accent-text)}
:focus-visible{outline:2px solid var(--accent-text);outline-offset:2px;border-radius:4px}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.skip{position:absolute;left:-9999px}.skip:focus{left:16px;top:8px;z-index:9;background:var(--panel);padding:8px 12px}
.wrap{max-width:1080px;margin:0 auto;padding:0 16px}
@media (min-width:720px){.wrap{padding:0 28px}}
h1,h2,h3{font-weight:650;letter-spacing:-.02em;line-height:1.15;text-wrap:balance}
h1{font-size:clamp(28px,4.4vw,44px);max-width:22ch}
h2{font-size:clamp(22px,2.6vw,28px)}
h3{font-size:var(--t-l)}
.meta,.sub,.note{color:var(--text-2);font-size:var(--t-s)}
.sub{font-size:var(--t-b);max-width:62ch;margin-top:6px}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:8px 16px;border-radius:8px;font:inherit;font-size:var(--t-s);font-weight:600;text-decoration:none;cursor:pointer;border:1px solid transparent;white-space:nowrap}
.btn-main{background:var(--accent);color:var(--on-accent)}
.btn-main:hover{filter:brightness(1.08)}
.btn-quiet{background:none;color:var(--text);border-color:var(--line)}
.btn-quiet:hover{border-color:var(--text-3)}

.top{border-bottom:1px solid var(--line)}
.bar{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:60px}
.logo{color:var(--text);font-weight:650;text-decoration:none;font-size:var(--t-s)}
.top nav{display:flex;align-items:center;gap:16px;font-size:var(--t-s)}
.top nav a:not(.btn){color:var(--text-2);text-decoration:none}
.top nav a:not(.btn):hover{color:var(--text)}
@media (max-width:719px){.hide-s{display:none}}

.hero{padding-top:56px;padding-bottom:8px}
.lead{color:var(--text-2);max-width:62ch;margin-top:16px}
.status{display:flex;gap:10px;align-items:baseline;margin-top:18px;font-size:var(--t-s);color:var(--text-2);max-width:62ch}
.dot{flex:none;width:8px;height:8px;border-radius:50%;background:var(--warn);transform:translateY(-1px)}

.pick{padding-top:36px}
.pick fieldset{border:0}
.pick legend{font-weight:650;font-size:var(--t-l);margin-bottom:12px}
.opts{display:flex;flex-wrap:wrap;gap:8px}
.opts label{position:relative}
.opts input,.show input{position:absolute;opacity:0;inset:0;width:100%;height:100%;margin:0;cursor:pointer}
.opts span{display:block;padding:9px 14px;border:1px solid var(--line);border-radius:999px;font-size:var(--t-s);color:var(--text-2);background:var(--panel)}
.opts input:hover+span{border-color:var(--text-3);color:var(--text)}
.opts input:checked+span{border-color:var(--accent-text);color:var(--text);box-shadow:inset 0 0 0 1px var(--accent-text)}
.opts input:focus-visible+span,.show input:focus-visible+span{outline:2px solid var(--accent-text);outline-offset:2px}
.answers{min-height:24px;margin-top:14px}
.answer{font-size:var(--t-b)}
.answer a{white-space:nowrap;font-weight:600}

.sec{padding-top:64px}
.cmp{width:100%;border-collapse:separate;border-spacing:0;margin-top:24px;table-layout:fixed}
.cmp col.c-label{width:34%}
.cmp thead th,.cmp thead td{position:sticky;top:0;z-index:2;background:var(--canvas);vertical-align:top;text-align:left;padding:16px 14px 18px;border-bottom:1px solid var(--line)}
.cmp thead th{font-weight:400}
.plan-name{display:block;font-weight:650;font-size:var(--t-l)}
.cmp .price{margin-top:4px;font-size:var(--t-b)}
.cmp .price strong{font-weight:600}
.cmp .who{margin:6px 0 14px}
.cmp tbody th,.cmp td{padding:14px;border-bottom:1px solid var(--line);vertical-align:top;text-align:left;font-size:var(--t-s)}
.cmp tbody th{font-weight:500;color:var(--text)}
.cmp td{color:var(--text)}
.note{display:block;font-weight:400;margin-top:4px;max-width:46ch}
.yes{color:var(--accent-text);font-weight:700}
.no{color:var(--text-3)}
.grp-h th{padding:28px 0 0!important;border-bottom:1px solid var(--line)!important}
.grp-h button{all:unset;cursor:pointer;display:flex;align-items:center;gap:8px;width:100%;padding:0 14px 10px;font-weight:650;font-size:var(--t-s);color:var(--text-2);letter-spacing:.04em;text-transform:uppercase;box-sizing:border-box}
.grp-h button:focus-visible{outline:2px solid var(--accent-text)}
.grp-h button::before{content:'';width:7px;height:7px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(45deg) translateY(-2px);transition:transform .15s}
.grp-h button[aria-expanded="false"]::before{transform:rotate(-45deg)}
.pick-tag{display:none;font-size:var(--t-s);font-weight:600;color:var(--accent-text);margin-bottom:4px}
.cmp[data-pick="free"] .c-free,.cmp[data-pick="pro"] .c-pro,.cmp[data-pick="project"] .c-project{background:var(--pick)}
.cmp[data-pick="free"] thead .c-free,.cmp[data-pick="pro"] thead .c-pro,.cmp[data-pick="project"] thead .c-project{box-shadow:inset 0 3px 0 var(--accent-text);background:linear-gradient(var(--pick),var(--pick)),var(--canvas)}
.cmp[data-pick="free"] thead .c-free .pick-tag,.cmp[data-pick="pro"] thead .c-pro .pick-tag,.cmp[data-pick="project"] thead .c-project .pick-tag{display:block}
.founder{margin-top:14px;font-size:var(--t-s);color:var(--text-2)}
.show{display:none;border:0}
@media (max-width:719px){
  .show{display:flex;gap:4px;margin-top:20px;padding:4px;border:1px solid var(--line);border-radius:10px;position:sticky;top:0;z-index:3;background:var(--canvas)}
  .show legend{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
  .show label{position:relative;flex:1}
  .show span{display:block;text-align:center;padding:9px 6px;border-radius:7px;font-size:var(--t-s);font-weight:600;color:var(--text-2)}
  .show input:checked+span{background:var(--raised);color:var(--text)}
  .cmp{margin-top:8px;table-layout:auto}
  .cmp col{width:auto}
  .cmp col.c-label{width:55%}
  .cmp thead,.cmp thead tr,.cmp thead th{display:block;width:100%}
  .cmp thead th,.cmp thead td{position:static;padding:16px 10px 18px}
  .cmp thead .corner{display:none}
  .cmp[data-show="free"] .c-pro,.cmp[data-show="free"] .c-project,
  .cmp[data-show="pro"] .c-free,.cmp[data-show="pro"] .c-project,
  .cmp[data-show="project"] .c-free,.cmp[data-show="project"] .c-pro{display:none}
  .grp-h th{padding-top:22px!important}
  .cmp tbody th,.cmp td{padding:12px 10px}
  .note{display:none}
}

.recv{display:grid;gap:28px;margin-top:24px;padding:24px;border:1px solid var(--line);border-radius:12px;background:var(--panel)}
@media (min-width:720px){.recv{grid-template-columns:1fr 1fr;padding:28px}}
.recv .price{margin-top:6px}
.recv .body{color:var(--text-2);margin:14px 0 18px}
.recv ol{padding-left:20px;display:grid;gap:10px;color:var(--text-2)}
.recv ol strong{color:var(--text);font-weight:600}
#reception.picked .recv{border-color:var(--accent-text);box-shadow:inset 0 3px 0 var(--accent-text)}
#reception.picked .pick-tag,#more .row.picked .pick-tag{display:block}

.rows{margin-top:20px;border-top:1px solid var(--line)}
.row{display:grid;gap:8px 28px;padding:20px 0;border-bottom:1px solid var(--line)}
@media (min-width:720px){.row{grid-template-columns:240px 1fr}}
.row dt{font-weight:650;font-size:var(--t-l)}
.row dt .meta{display:block;font-weight:400;margin-top:2px}
.row dd p{color:var(--text-2);margin-bottom:12px;max-width:62ch}
.row.picked{box-shadow:inset 3px 0 0 var(--accent-text);padding-left:16px}

.faq{margin-top:20px;border-top:1px solid var(--line)}
.faq details{border-bottom:1px solid var(--line)}
.faq summary{cursor:pointer;padding:16px 0;font-weight:600;list-style-position:outside;margin-left:18px}
.faq p{color:var(--text-2);padding:0 0 18px 18px;max-width:68ch}

.wl{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;max-width:420px}
.wl label{font-size:var(--t-s);color:var(--text-2)}
.wl-row{display:flex;flex-wrap:wrap;gap:8px;min-width:0}
.wl input{flex:1 1 160px;min-width:0;min-height:40px;font:inherit;font-size:var(--t-b);color:var(--text);background:var(--canvas);border:1px solid var(--line);border-radius:8px;padding:7px 10px}
.wl input:hover{border-color:var(--text-3)}
.wl .btn{flex:1 1 auto;min-width:0;max-width:100%;white-space:normal;text-align:center}
.cmp .wl .btn{flex-basis:100%}
.msg{font-size:var(--t-s);min-height:1.4em;color:var(--text-2)}
.msg.ok{color:var(--accent-text)}
.wl.done .wl-row{display:none}

.foot{margin-top:88px;padding-top:24px;padding-bottom:40px;border-top:1px solid var(--line);font-size:var(--t-s);color:var(--text-3)}
.foot a{color:var(--text-2);text-decoration:none;margin-right:16px}
.foot p{display:flex;flex-wrap:wrap;row-gap:4px}
.foot a:hover{color:var(--text)}
.langs{display:flex;flex-wrap:wrap;gap:4px 0;margin-bottom:14px}
.langs span{margin-right:16px;color:var(--text)}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
`


// The pricing page's own sheet: the same colour tokens as CSS above (one source,
// sliced off its head), then roles only. CSS itself stays as it was because the
// integrations page (generate-integrations-page.ts) still builds on it.
const TOKEN_CSS = CSS.slice(0, CSS.indexOf('*,*::before'))

export const PAGE_CSS = `${TOKEN_CSS}*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html{background:var(--canvas);color:var(--text);font:400 var(--t-b)/1.55 'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;-webkit-text-size-adjust:100%}
body{background:var(--canvas);min-height:100vh;overflow-x:hidden}
a{color:var(--accent-text)}
img{display:block;max-width:100%;height:auto}
:focus-visible{outline:2px solid var(--accent-text);outline-offset:2px;border-radius:4px}
.skip{position:absolute;left:-9999px}.skip:focus{left:16px;top:8px;z-index:9;background:var(--panel);padding:8px 12px}
.wrap{max-width:1160px;margin:0 auto;padding:0 16px}
@media (min-width:720px){.wrap{padding:0 28px}}
h1,h2,h3{font-weight:650;letter-spacing:-.02em;line-height:1.15;text-wrap:balance}
h1{font-size:clamp(28px,4.4vw,44px);max-width:22ch}
h2{font-size:clamp(22px,2.6vw,28px)}
h3{font-size:var(--t-l)}
.sub{color:var(--text-2);max-width:62ch;margin-top:6px}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:10px 18px;border-radius:9px;font:inherit;font-size:14px;font-weight:600;text-decoration:none;cursor:pointer;border:1px solid transparent;text-align:center}
.btn-main{background:var(--accent);color:var(--on-accent)}
.btn-main:hover{filter:brightness(1.08)}
.btn-quiet{background:none;color:var(--text);border-color:var(--line)}
.btn-quiet:hover{border-color:var(--accent-text);color:var(--accent-text)}
.btn-s{min-height:36px;padding:6px 14px;font-size:13px;white-space:nowrap}

.site{position:sticky;top:0;z-index:5;background:var(--canvas);border-bottom:1px solid var(--line)}
.bar{display:flex;align-items:center;gap:20px;min-height:64px}
.brand{display:inline-flex;align-items:center;gap:10px;color:var(--text);font-weight:600;font-size:15px;letter-spacing:-.01em;text-decoration:none;white-space:nowrap}
.links{display:flex;gap:20px;margin-left:auto;font-size:var(--t-s)}
.links a{color:var(--text-2);text-decoration:none;white-space:nowrap}
.links a:hover,.links a[aria-current="page"]{color:var(--text)}
.links a[aria-current="page"]{font-weight:600}
.acts{display:flex;align-items:center;gap:10px}
.ic-moon{display:none}
@media (prefers-color-scheme: light){:root:not([data-theme="dark"]) .ic-sun{display:none}:root:not([data-theme="dark"]) .ic-moon{display:block}}
:root[data-theme="light"] .ic-sun{display:none}:root[data-theme="light"] .ic-moon{display:block}
@media (max-width:899px){.links{display:none}.acts{margin-left:auto}}

.hero{padding-top:48px}
.lead{color:var(--text-2);max-width:64ch;margin-top:14px}
@media (max-width:719px){.hero{padding-top:28px}.lead{font-size:15px;margin-top:10px}}

.sec{padding-top:64px}
.plans{padding-top:36px}
.glance{display:none}
@media (max-width:719px){
  .plans{padding-top:20px}
  .glance{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:24px}
  .glance a{display:flex;flex-direction:column;gap:2px;padding:10px 8px;border:1px solid var(--line);border-radius:10px;background:var(--panel);text-decoration:none;min-width:0}
  .glance span{font-size:var(--t-s);color:var(--text-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .glance strong{font-size:var(--t-l);color:var(--text);font-weight:650;white-space:nowrap}
}
.plans-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px 24px}
.bill{display:inline-flex;gap:2px;padding:3px;border:1px solid var(--line);border-radius:10px;background:var(--panel)}
.bill legend{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.bill label,.chips label{position:relative}
.bill input,.chips input{position:absolute;opacity:0;inset:0;width:100%;height:100%;margin:0;cursor:pointer}
.bill span{display:block;padding:7px 16px;border-radius:7px;font-size:var(--t-s);font-weight:600;color:var(--text-2)}
.bill input:checked+span{background:var(--raised);color:var(--text)}
.bill input:focus-visible+span,.chips input:focus-visible+span{outline:2px solid var(--accent-text);outline-offset:2px}
.py{display:none}
.plans:has(#bill-y:checked) .pm{display:none}
.plans:has(#bill-y:checked) .py{display:inline}
.amt.py{display:none}
.plans:has(#bill-y:checked) .amt.pm{display:none}
.plans:has(#bill-y:checked) .amt.py{display:block}

.cards{display:grid;gap:16px;margin-top:24px;grid-template-columns:minmax(0,1fr)}
@media (min-width:680px){.cards{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (min-width:1080px){.cards{grid-template-columns:repeat(4,minmax(0,1fr))}}
.card{display:flex;flex-direction:column;gap:12px;padding:22px 20px 20px;border:1px solid var(--line);border-radius:14px;background:var(--panel);min-width:0}
.card.c-project{border-color:var(--accent-text)}
.badge{display:inline-flex;align-items:center;gap:6px;font-size:var(--t-s);font-weight:600;color:var(--text-2)}
.badge.now{color:var(--accent-text)}
.badge.early svg{color:var(--warn)}
.card h3{font-size:var(--t-l)}
.price{display:flex;flex-direction:column;gap:2px}
.amt{display:block;font-size:44px;font-weight:650;letter-spacing:-.03em;line-height:1;color:var(--text);font-variant-numeric:tabular-nums}
.unit,.bill-note{font-size:var(--t-s);color:var(--text-2)}
.bill-note{margin-top:-6px}
.plan-example dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px 32px;margin-top:24px}
.plan-example dl>div,.d-example{border-inline-start:3px solid var(--accent);padding-inline-start:16px}
.plan-example dt,.d-example strong{color:var(--accent-text);font-weight:650}
.plan-example dd,.d-example p{margin:6px 0 0;color:var(--text-2)}
.d-example{margin:24px 0;max-width:68ch;text-align:start}
.plan-diff table{width:100%;border-collapse:collapse;line-height:1.55;text-align:start}
.plan-diff th,.plan-diff td{padding:14px 20px;vertical-align:top;text-align:start;border-top:1px solid var(--line);overflow-wrap:anywhere}
.plan-diff thead th{width:42%;color:var(--accent-text)}
.plan-diff td{color:var(--text-2)}
.plan-diff td b{display:none}
@media (max-width:679px){
  .plan-example dl{grid-template-columns:minmax(0,1fr)}
  .plan-diff table,.plan-diff tbody,.plan-diff tr,.plan-diff tbody th,.plan-diff tbody td{display:block}
  .plan-diff thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
  .plan-diff th,.plan-diff td{border:0;padding:6px 0}
  .plan-diff tr{padding:12px 18px;border-top:1px solid var(--line)}
  .plan-diff td b{display:block;color:var(--accent-text)}
}
.purpose{font-weight:600;color:var(--accent-text);text-wrap:balance}
.outcome{font-weight:500;color:var(--text)}
.inc{list-style:none;display:grid;align-content:start;gap:8px;font-size:14px;color:var(--text);flex:1}
.inc li{display:grid;grid-template-columns:16px 1fr;gap:8px;align-items:start}
.inc svg{margin-top:3px;color:var(--accent-text)}
.inc.later li{color:var(--text-2)}
.inc.later svg{color:var(--warn)}
.card .btn{width:100%}
.more-link{font-size:14px;font-weight:600;text-decoration:none;text-align:center}
.more-link:hover{text-decoration:underline}
.shot{margin-top:6px;border:1px solid var(--line);border-radius:10px;overflow:hidden;background:var(--canvas)}
.shot img{width:100%;aspect-ratio:16/10;object-fit:contain;object-position:center;background:var(--panel)}
.shot figcaption{padding:8px 10px;font-size:var(--t-s);color:var(--text-2);border-top:1px solid var(--line)}
.founder{margin-top:16px;font-size:var(--t-s);color:var(--text-2);max-width:80ch}

.minis{display:grid;gap:16px;margin-top:20px;grid-template-columns:minmax(0,1fr)}
@media (min-width:860px){.minis{grid-template-columns:repeat(3,minmax(0,1fr))}}
.mini{display:flex;flex-direction:column;gap:8px;padding:20px;border:1px solid var(--line);border-radius:14px;min-width:0}
.mini-price{font-weight:650;font-size:var(--t-l);color:var(--text)}
.mini .body{color:var(--text-2);font-size:14px;flex:1}
.mini .link{font-weight:600;font-size:14px;text-decoration:none}
.mini .link::after{content:' →'}
.mini .link:hover{text-decoration:underline}

.split{display:grid;gap:16px;margin-top:20px;grid-template-columns:minmax(0,1fr)}
@media (min-width:820px){.split{grid-template-columns:repeat(2,minmax(0,1fr))}}
.col{display:flex;flex-direction:column;gap:14px;align-items:flex-start;padding:24px;border-radius:14px;border:1px solid var(--line)}
.col h3{display:flex;align-items:center;gap:8px}
.col.now{background:var(--panel);box-shadow:inset 0 3px 0 var(--accent-text)}
.col.now h3 svg{color:var(--accent-text)}
.col.next{border-style:dashed}
.col.next h3 svg{color:var(--warn)}
.col p,.col li{color:var(--text-2)}
.col ul{padding-left:18px;display:grid;gap:6px}
.col .status{font-size:var(--t-s)}

.notify{display:grid;gap:10px;max-width:640px;padding:28px;border:1px solid var(--line);border-radius:14px;background:var(--panel)}
@media (max-width:719px){.notify{padding:20px}}
.chips{border:0;display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 4px}
.chips legend{font-size:var(--t-s);color:var(--text-2);margin-bottom:8px}
.chips span{display:block;padding:7px 14px;border:1px solid var(--line);border-radius:999px;font-size:var(--t-s);color:var(--text-2);background:var(--canvas)}
.chips input:hover+span{border-color:var(--text-3);color:var(--text)}
.chips input:checked+span{border-color:var(--accent-text);color:var(--text);box-shadow:inset 0 0 0 1px var(--accent-text)}
.notify > label{font-size:var(--t-s);color:var(--text-2)}
.wl-row{display:flex;flex-wrap:wrap;gap:8px;min-width:0}
.wl-row input{flex:1 1 220px;min-width:0;min-height:44px;font:inherit;font-size:var(--t-b);color:var(--text);background:var(--canvas);border:1px solid var(--line);border-radius:9px;padding:8px 12px}
.wl-row input:hover{border-color:var(--text-3)}
.wl-row .btn{flex:0 0 auto}
@media (max-width:479px){.wl-row .btn{flex:1 1 100%}}
.msg{font-size:var(--t-s);min-height:1.4em;color:var(--text-2)}
.msg.ok{color:var(--accent-text)}
.notify.done .wl-row,.notify.done .chips{display:none}
.ladder{list-style:none;display:grid;gap:16px;margin-top:20px;grid-template-columns:minmax(0,1fr)}
@media (min-width:860px){.ladder{grid-template-columns:1fr 1.4fr 1fr}}
.ladder li{display:flex;flex-direction:column;gap:8px;padding:20px;border:1px solid var(--line);border-radius:14px;min-width:0}
.ladder li.pack{background:var(--panel)}
.ladder p{color:var(--text-2);font-size:var(--t-s)}
.ladder .step-price{font-weight:650;font-size:var(--t-l);color:var(--text)}
.ladder .step-price .unit{font-weight:400;font-size:var(--t-s);color:var(--text-2)}
.tripwire{display:grid;gap:6px;margin-top:4px}
.tripwire > label,.tripwire .note{font-size:var(--t-s);color:var(--text-2)}
.tripwire.done .wl-row,.tripwire.done .note{display:none}
.hero-acts{display:flex;flex-wrap:wrap;gap:10px;margin-top:22px}
.story-clip{margin:20px 0 0}
.story-clip video{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;background:var(--canvas);border-radius:14px;border:1px solid var(--line)}
.story-clip figcaption{margin-top:8px;font-size:var(--t-s);color:var(--text-2)}
@media (max-width:600px){.story-clip video{aspect-ratio:4/5}}
.scenes{list-style:none;display:grid;gap:16px;margin-top:20px;grid-template-columns:minmax(0,1fr)}
@media (min-width:860px){.scenes{grid-template-columns:repeat(3,minmax(0,1fr))}}
.scenes li{display:flex;flex-direction:column;gap:8px;padding:20px;border:1px solid var(--line);border-radius:14px;min-width:0}
.scenes p{color:var(--text-2);font-size:var(--t-s)}
.scenes .scene-n{color:var(--accent-text);font-weight:600}
.scenes li>p:last-of-type{margin-bottom:8px}
.scenes .scene-shot{margin-top:auto}
.scenes .scene-shot img{display:block;aspect-ratio:16/10;object-fit:cover;object-position:top left}
.cmp3{margin-top:20px;overflow-x:auto}
.cmp3 table{width:100%;border-collapse:collapse;min-width:560px}
.cmp3 th,.cmp3 td{text-align:left;vertical-align:top;padding:12px 14px;border-bottom:1px solid var(--line);font-size:var(--t-s)}
.cmp3 td{color:var(--text-2)}
.cmp3 .us{background:var(--panel);color:var(--text)}
.close{text-align:center}
.close p{margin-top:16px}
.close .small{color:var(--text-2);font-size:var(--t-s)}
.anchor{margin-top:14px;font-size:var(--t-s);color:var(--text-2)}

.faq{margin-top:20px;max-width:820px;border-top:1px solid var(--line)}
.faq details{border-bottom:1px solid var(--line)}
.faq summary{display:flex;align-items:center;justify-content:space-between;gap:16px;cursor:pointer;padding:18px 0;font-weight:600;list-style:none}
.faq summary::-webkit-details-marker{display:none}
.faq summary::after{content:'';flex:none;width:8px;height:8px;border-right:1.5px solid var(--text-2);border-bottom:1.5px solid var(--text-2);transform:rotate(45deg) translateY(-3px);transition:transform .15s}
.faq details[open] summary::after{transform:rotate(-135deg) translateY(-3px)}
.faq summary:hover{color:var(--accent-text)}
.faq p{color:var(--text-2);padding:0 0 20px;max-width:68ch}

.foot{margin-top:88px;padding-top:24px;padding-bottom:40px;border-top:1px solid var(--line);font-size:var(--t-s);color:var(--text-3)}
.foot a{color:var(--text-2);text-decoration:none;margin-right:16px;display:inline-block;line-height:2}
/* T-950 funnel layout: one spacing scale (8/16/24/48/72), text that wraps inside its box, folds instead of walls. */
h1,h2,h3,p,li,summary,figcaption,td,th{overflow-wrap:break-word}
:lang(ja) *,:lang(zh) *,:lang(th) *{word-break:normal;line-break:strict;overflow-wrap:anywhere}
.sec{padding-top:72px}
.plans{padding-top:40px}
@media (max-width:719px){.sec{padding-top:48px}.plans{padding-top:24px}}
.sec > h2{max-width:28ch}
.sec > .sub,.lead,.faq p,.anchor,.founder,.vat-note,.soft-ask{max-width:68ch}
.step-price,.mini-price,.glance strong,.cmp3 td{font-variant-numeric:tabular-nums}
.card .btn{margin-top:4px}
.card .shot{margin-top:auto}
/* Four cards side by side share their rows: prices, buttons and pictures stand in line. */
@media (min-width:1080px){.card{display:grid;grid-row:span 11;grid-template-rows:subgrid;row-gap:12px}.card>.btn{align-self:start}.card>.badge{grid-row:1}.card>h3{grid-row:2}.card>.purpose{grid-row:3}.card>.price{grid-row:4}.card>.bill-note{grid-row:5}.card>.outcome{grid-row:6}.card>.inc{grid-row:7}.card>.btn{grid-row:8}.card>.buy-terms{grid-row:9}.card>.more-link{grid-row:10}.card>.shot{grid-row:11;margin-top:0}}
@media (max-width:679px){.card .shot{display:none}.card{gap:10px;padding:20px 18px}.amt{font-size:38px}}
.vat-note,.soft-ask{margin-top:8px;font-size:var(--t-s);color:var(--text-3)}
.fold{margin-top:20px;border:1px solid var(--line);border-radius:14px;background:var(--panel)}
.fold > summary{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px;padding:16px 44px 16px 20px;cursor:pointer;list-style:none;position:relative;font-weight:600}
.fold > summary::-webkit-details-marker{display:none}
.fold > summary::after{content:'';position:absolute;right:20px;top:22px;width:8px;height:8px;border-right:1.5px solid var(--text-2);border-bottom:1.5px solid var(--text-2);transform:rotate(45deg);transition:transform .15s}
.fold[open] > summary::after{transform:rotate(-135deg);top:26px}
.fold > summary:hover .fold-h{color:var(--accent-text)}
.fold-h{font-size:var(--t-l);font-weight:650;letter-spacing:-.01em}
.fold-sub{font-size:var(--t-s);color:var(--text-2);font-weight:400}
.fold > .minis,.fold > .ws-feats{margin:0;padding:0 20px 20px}
#more .fold{margin-top:0}
#workspace .clip{margin:24px 0 0}
.ws-feats{grid-template-columns:repeat(auto-fill,minmax(min(240px,100%),1fr))}
.split .col{padding:22px}
.cmp3{border:1px solid var(--line);border-radius:14px}
.cmp3 table{min-width:520px}
.cmp3 tbody th{min-width:6.5em;overflow-wrap:normal}
.cmp3 tr:last-child th,.cmp3 tr:last-child td{border-bottom:0}
.faq{margin-top:24px}
.finale{margin:88px auto 0;max-width:1160px;padding:0 16px}
@media (min-width:720px){.finale{padding:0 28px}}
.finale > section{max-width:none;padding-left:0;padding-right:0}
.finale .close{padding:48px 24px 8px;border:1px solid var(--line);border-bottom:0;border-radius:16px 16px 0 0;background:var(--panel)}
.finale .close h2{max-width:24ch;margin:0 auto}
.finale #notify{padding:8px 24px 40px;border:1px solid var(--line);border-top:0;border-radius:0 0 16px 16px;background:var(--panel)}
.finale .notify{margin:0 auto;border:0;padding:24px 0 0;background:none;border-top:1px solid var(--line);border-radius:0;max-width:560px}
.notify .small{font-size:var(--t-s)}
.finale .notify{text-align:center;justify-items:center}.finale .notify .sub{margin-left:auto;margin-right:auto}.finale .chips{justify-content:center}.finale .notify .wl-row{width:100%}.finale .notify > label{justify-self:start}
.finale + .foot,.foot{margin-top:72px}
.sticky-cta{display:none}
@media (max-width:719px){
  .sticky-cta{display:flex;gap:8px;position:fixed;left:0;right:0;bottom:0;z-index:6;padding:10px 16px calc(10px + env(safe-area-inset-bottom));background:var(--canvas);border-top:1px solid var(--line);transition:transform .2s}
  .sticky-cta .btn{flex:1 1 0;min-width:0;min-height:44px;padding:8px 10px;font-size:13px;white-space:normal;line-height:1.2}
  .sticky-cta.off{transform:translateY(110%)}
  body{padding-bottom:72px}
}

/* Phones: the four plans are one swipeable row with the price tabs on top, the comparison
   is stacked cards, one fixed bar carries the action, and everything tappable is 44px tall. */
.faq summary::after{margin-right:4px}
@media (max-width:679px){
  .acts .btn-s{display:none}
  .brand{min-height:44px}
  .glance{position:sticky;top:56px;z-index:4;grid-template-columns:repeat(4,minmax(min-content,1fr));gap:4px;margin:0 -16px 16px;padding:8px 16px;background:var(--canvas);border-bottom:1px solid var(--line)}
  .glance a{justify-content:space-between;gap:4px;min-height:60px;padding:8px;border-color:transparent;background:none;transition:background-color .25s cubic-bezier(.16,1,.3,1),border-color .25s cubic-bezier(.16,1,.3,1)}
  @media (max-width:349px){.glance{gap:0}.glance a{padding:8px 4px}.glance strong{font-size:16px}}
  .glance span{font-size:13px;line-height:1.2;letter-spacing:-.01em;white-space:normal;overflow:visible}
  .glance span:lang(ja){word-break:auto-phrase;overflow-wrap:normal}
  .glance a[aria-current]{background:var(--panel);border-color:var(--accent-text)}
  .glance a[aria-current] span{color:var(--text)}
  .bill{width:100%}
  .bill label{flex:1 1 0;text-align:center}
  .bill span{padding:11px 12px}
  .cards{display:flex;gap:12px;margin:16px -16px 0;padding:0 16px 4px;align-items:flex-start;transition:height .4s cubic-bezier(.16,1,.3,1)}
  .scenes{display:flex;gap:12px;margin:20px -16px 0;padding:0 16px 4px}
  .scenes li{flex:0 0 calc(100% - 44px);scroll-snap-align:start}
  .cards,.scenes{overflow:auto hidden;scroll-snap-type:x mandatory;scroll-padding:0 16px;overscroll-behavior-x:contain;scrollbar-width:none}
  .cards::-webkit-scrollbar,.scenes::-webkit-scrollbar{display:none}
  .card{flex:0 0 calc(100% - 28px);scroll-snap-align:start;scroll-snap-stop:always}
  .more-link,.mini .link,.ladder .link{display:flex;align-items:center;min-height:44px}
  .more-link{justify-content:center}
  .fold > summary{min-height:56px}
  .chips span{padding:11px 16px}
  .ladder li,.scenes li,.mini{padding:18px}
  .ladder p,.scenes p,.mini .body{font-size:15px}
  .cmp3{border:0;border-radius:0;overflow:visible}
  .cmp3 table{display:block;min-width:0}
  .cmp3 thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
  .cmp3 tbody{display:grid;gap:12px}
  .cmp3 tr{display:block;border:1px solid var(--line);border-radius:14px;overflow:hidden}
  .cmp3 tbody th{display:block;padding:14px 16px 6px;border:0;font-size:var(--t-l);color:var(--text)}
  .cmp3 tbody td{display:grid;grid-template-columns:minmax(0,38%) minmax(0,1fr);gap:12px;padding:10px 16px;border:0;font-size:15px}
  .cmp3 tbody td::before{content:attr(data-col);font-size:var(--t-s);line-height:1.75;color:var(--text-2)}
  .cmp3 tbody td.us{padding:14px 16px;font-weight:600;border-top:1px solid var(--line);margin-top:4px}
  .cmp3 tbody td.us::before{color:var(--accent-text);font-weight:600}
  .foot{margin-top:48px}
  .foot a,.langs span{display:inline-flex;align-items:center;min-height:44px;line-height:1.3}
}

.foot a:hover{color:var(--text)}
.langs{display:flex;flex-wrap:wrap;gap:4px 0;margin-bottom:14px}
.langs span{margin-right:16px;color:var(--text)}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
`

// ── Script ────────────────────────────────────────────────────────────────────
// Billing toggle analytics, theme switch, the one email form (plan picked from a
// card's link or ?plan=). Funnel events go to PostHog EU the way the app sends
// them: no cookies, no storage, a random id per page view, skipped on opt-out,
// GPC, DNT or localhost.

const SCRIPT = `(function(){
var LANG='__LANG__';
var T=JSON.parse(document.getElementById('pricing-i18n').textContent);
// Story clip: 4:5 cut on phones, plays only while on screen; poster only when
// the visitor prefers reduced motion or the browser lacks IntersectionObserver.
[].forEach.call(document.querySelectorAll('video[data-clip]'),function(v){
  var tall=window.matchMedia('(max-width:600px)').matches;if(tall)v.poster=v.getAttribute('data-tall-poster');
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches||!('IntersectionObserver' in window))return;
  var src=v.getAttribute(tall?'data-tall':'data-wide');
  new IntersectionObserver(function(es){es.forEach(function(e){if(v.dataset.done){if(!e.isIntersecting)v.pause();return}
    if(e.isIntersecting){if(!v.getAttribute('src'))v.src=src;var p=v.play();if(p&&p.catch)p.catch(function(){})}else if(v.getAttribute('src'))v.pause()})},{threshold:.35}).observe(v)});
${trackerJs('pricing_page')}
var params=new URLSearchParams(location.search);
track('$pageview');track('pricing_viewed',{role:params.get('role')||null});

document.querySelectorAll('.bill input').forEach(function(i){i.addEventListener('change',function(){track('pricing_billing_toggled',{billing:i.value})})});

document.querySelectorAll('[data-cta]').forEach(function(a){a.addEventListener('click',function(){track('pricing_cta_clicked',{cta:a.dataset.cta})})});

// The one email form. A card's "tell me" link only picks the plan and scrolls.
var form=document.querySelector('form.notify'),input=form.querySelector('input[type="email"]'),submit=form.querySelector('button'),msg=form.querySelector('.msg'),focused=false;
function plan(){var r=form.querySelector('input[name="plan"]:checked');return r?r.value:'pro'}
function choose(p){var r=form.querySelector('input[name="plan"][value="'+p+'"]');if(r){r.checked=true;return true}return false}
if(params.get('plan'))choose(params.get('plan'));
document.querySelectorAll('[data-notify]').forEach(function(a){a.addEventListener('click',function(e){
  var p=a.dataset.notify;if(!choose(p))return;e.preventDefault();track('pricing_cta_clicked',{cta:'notify_'+p,plan:p});
  var u=new URL(location.href);u.searchParams.set('plan',p);u.hash='notify';history.replaceState(null,'',u);
  document.getElementById('notify').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
  try{input.focus({preventScroll:true})}catch(x){}})});
input.addEventListener('focus',function(){if(focused)return;focused=true;var p=plan();
  track('pricing_email_focus',{plan:p});track('pricing_intent',{kind:'plan',item:p,surface:'pricing_page'})});
var ENDPOINT='https://ifc-viewer-email-capture.joelbenitezdonari.workers.dev/subscribe';
form.addEventListener('submit',function(e){e.preventDefault();var email=input.value.trim(),p=plan();
  if(!email||(input.checkValidity&&!input.checkValidity())){msg.className='msg';msg.textContent=T.err;input.focus();return}
  var source='pricing:'+p;
  submit.disabled=true;msg.className='msg';msg.textContent=T.saving;
  fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:email,source:source,locale:LANG})})
   .then(function(r){return r.json().then(function(d){return{ok:r.ok||d.ok,d:d}})})
   .then(function(res){if(res.ok||res.d.already){form.classList.add('done');msg.className='msg ok';msg.textContent=T.ok;
     track('email_captured',{source:source,surface:'pricing',plan:p,already_subscribed:!!res.d.already});
     track('lead_submitted',{surface:'pricing',source:source,plan:p})}else{throw new Error()}})
   .catch(function(){msg.className='msg';msg.textContent=T.err;submit.disabled=false;track('pricing_email_error',{plan:p})})});

// Phones: the price tabs and the swiped row of plans follow each other.
var row=document.querySelector('.cards'),tabs=[].slice.call(document.querySelectorAll('.glance a'));
if(row&&tabs.length){var cards=tabs.map(function(a){return document.getElementById(a.hash.slice(1))}),now=-1,calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
  var swiped=function(){return row.scrollWidth>row.clientWidth+4};
  var mark=function(i){if(i===now)return;now=i;tabs.forEach(function(a,k){if(k===i)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current')});fit()};
  var fit=function(){row.style.height=swiped()&&now>=0?cards[now].offsetHeight+6+'px':''};
  var sync=function(){if(!swiped())return;var x=row.scrollLeft,best=0,d=1e9;cards.forEach(function(c,k){var q=Math.abs(c.offsetLeft-cards[0].offsetLeft-x);if(q<d){d=q;best=k}});if(x>row.scrollWidth-row.clientWidth-8)best=cards.length-1;mark(best)};
  var go=function(i,smooth){row.scrollTo({left:cards[i].offsetLeft-cards[0].offsetLeft,behavior:smooth&&!calm?'smooth':'auto'})};
  row.addEventListener('scroll',function(){requestAnimationFrame(sync)},{passive:true});addEventListener('resize',function(){sync();fit()});document.querySelectorAll('.bill input').forEach(function(i){i.addEventListener('change',fit)});if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fit);
  tabs.forEach(function(a,i){a.addEventListener('click',function(e){if(!swiped())return;e.preventDefault();go(i,true);track('pricing_plan_tab',{plan:a.hash.slice(6)})})});
  var at=tabs.findIndex(function(a){return a.hash===location.hash});if(at>0&&swiped())go(at,false);sync()}

// Phones: the sticky bar steps aside while the hero, the plans' own buttons or the final form are on screen.
var bar=document.getElementById('sticky-cta');
if(bar&&'IntersectionObserver' in window){var seen={};var io=new IntersectionObserver(function(es){es.forEach(function(x){seen[x.target.id]=x.isIntersecting});
  bar.classList.toggle('off',!!(seen['story-hero']||seen.close||seen.notify))},{threshold:0});
 ['story-hero','close','notify'].forEach(function(id){var el=document.getElementById(id);if(el)io.observe(el)})}

// The €19 certified pack (T-435): billing opens in January 2027, so the button
// reserves it on the same email list. Only a saved answer is shown as reserved.
var tw=document.querySelector('form.tripwire');
if(tw){var twIn=tw.querySelector('input[type="email"]'),twBtn=tw.querySelector('button'),twMsg=tw.querySelector('.msg'),twSrc=tw.dataset.source;
 tw.addEventListener('submit',function(e){e.preventDefault();var email=twIn.value.trim();
  track('tripwire_reserve_clicked',{source:twSrc});
  if(!email||(twIn.checkValidity&&!twIn.checkValidity())){twMsg.className='msg';twMsg.textContent=T.err;twIn.focus();return}
  twBtn.disabled=true;twMsg.className='msg';twMsg.textContent=T.saving;
  fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:email,source:twSrc,locale:LANG})})
   .then(function(r){return r.json().then(function(d){return{ok:r.ok||d.ok,d:d}})})
   .then(function(res){if(res.ok||res.d.already){tw.classList.add('done');twMsg.className='msg ok';twMsg.textContent=T.twOk;
     track('email_captured',{source:twSrc,surface:'pricing',plan:'cert_pack',already_subscribed:!!res.d.already});
     track('tripwire_reserved',{source:twSrc,already_subscribed:!!res.d.already})}else{throw new Error()}})
   .catch(function(){twMsg.className='msg';twMsg.textContent=T.err;twBtn.disabled=false;track('pricing_email_error',{plan:'cert_pack'})})})}
})();`


// ── Write ─────────────────────────────────────────────────────────────────────

export function sitemapBlock(): string {
  return PRICING_LANGS.map((l) => [
    '  <url>',
    `    <loc>${SITE}${pricingPath(l)}</loc>`,
    `    <lastmod>${LASTMOD}</lastmod>`,
    '    <changefreq>monthly</changefreq>',
    '    <priority>0.8</priority>',
    ...PRICING_LANGS.map((a) => `    <xhtml:link rel="alternate" hreflang="${a}" href="${SITE}${pricingPath(a)}" />`),
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${pricingPath('en')}" />`,
    '  </url>',
  ].join('\n')).join('\n')
}

export const updateSitemap = (xml: string): string =>
  replaceSitemapBlock(xml, 'pricing', `  <!-- pricing:start (scripts/seo/generate-pricing-pages.ts) -->\n${sitemapBlock()}\n  <!-- pricing:end -->\n`)

export function main(): void {
  const out = outDir()
  for (const l of PRICING_LANGS) {
    const dir = path.join(out ?? path.join(ROOT, 'public'), pricingPath(l))
    mkdirSync(dir, { recursive: true })
    writeFileSync(path.join(dir, 'index.html'), renderPricingPage(l))
  }
  if (out) { console.log(`pricing: ${PRICING_LANGS.length} pages written to ${out}`); return }
  const sm = path.join(ROOT, 'public/sitemap.xml')
  writeFileSync(sm, updateSitemap(readFileSync(sm, 'utf-8')))
  console.log(`pricing: ${PRICING_LANGS.length} pages written`)
}

if (process.argv[1] && /generate-pricing-pages\.ts$/.test(process.argv[1])) main()
