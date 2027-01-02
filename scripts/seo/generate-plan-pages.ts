// ── Plan detail pages ×10: /pricing/<plan>/ ──────────────────────────────────
//
//   npx tsx scripts/seo/generate-plan-pages.ts
//
// One page per paid plan card on /pricing/ (report, pro, project) in every
// pricing language, plus their block in public/sitemap.xml. Same chrome, tokens
// and stylesheet as the pricing page (generate-pricing-pages.ts); the pictures
// and clips are real captures of the app on the Wukang Mansion IFC
// (scripts/seo/plan-captures/capture.cjs) and the delivery demo
// (scripts/seo/proof-captures/capture.cjs). Billing is off: the call to action
// is the pricing page's one email form, with the plan preselected. With the
// switch on (buy-online.ts), report and Pro are bought from here. Project is
// always sold by email.

import { localizedSrc } from '../../src/lib/blog-image-lang'
import { jpgSize } from './jpg-size'
import { SOON } from '../../src/lib/videos/videos-page'
import { CLEAR_STORY, storyCss, storyPicture, storySection, type StoryStep } from './clear-story'
import path from 'path'
import { mkdirSync, readFileSync, writeFileSync } from 'fs'
import { PRICING_LANGS, pricingPath, type PricingLang } from '../../src/lib/pricing/pricing-paths'
import { PRICES } from './pricing/pricing-data'
import { COPY } from './pricing/pricing-i18n'
import { isoCss, isoFigure, PLAN_EXPLAINERS } from './pricing/iso-explainers'
import { PAGE_COPY } from './pricing/pricing-page-copy'
import { DETAIL_COPY, DETAIL_PLANS, type DetailPlan } from './pricing/plan-detail-copy'
import { BUY_COPY, PAGE_CSS, buyHref, writeLink, esc, eur, CLOCK, LOGO, SUN, MOON } from './generate-pricing-pages'
import { ON_SALE_COPY } from './pricing/on-sale-copy'
import { BUY_ONLINE, SALE_STAMP, conversionLimits, outDir, sharedCopy, buyTerms, withdrawalLink } from './buy-online'
import { WORKSPACE_READY, WORKSPACE_STAMP } from './workspace-ready'
import { trackerJs } from './static-analytics'
import { proGoUrl } from '../../src/lib/billing/billing-paths'
import { withSiteHeader } from './landing-chrome'
import { founderOfferOpen } from '../../src/lib/pricing/founder-offer'
import { offerText, withFounderHide, withoutOffer } from './founder-offer'
import { founderClosingDay } from '../../src/lib/pricing/founder-terms'
import { replaceSitemapBlock } from './sitemap-block'
import { FILM_CSS, FILM_SCRIPT, filmFigure } from './pricing/plan-films'
import { SOON, isNewScreen } from '../../src/lib/videos/videos-page'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', '..')
const SITE = 'https://www.ifcvieweronline.eu'
/** Day the content last changed, for the sitemap: change it with the content. A fixed day, so writing the same pages again changes nothing. */
const LASTMOD = '2027-01-02'
const LANG_NAME: Record<PricingLang, string> = {
  en: 'English', es: 'Español', de: 'Deutsch', fr: 'Français', pt: 'Português', it: 'Italiano', ca: 'Català', zh: '中文', ja: '日本語', th: 'ไทย',
}

export const planPath = (lang: PricingLang, plan: DetailPlan): string => `${pricingPath(lang)}${plan}/`

const jsonEsc = (s: string): string => s.replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')

/** A still (jpg + webp) or a clip (webm + poster). */
export type Media = { still: string } | { clip: string }

/** What the first picture of the report and of Pro shows; Project's says it itself. */
const HERO_SAYS: Record<PricingLang, { report: string; pro: string }> = {
  en: { report: 'The report your client opens: whether the file meets what was asked, and why.', pro: 'Three models of the Hotel Vela open together, one per discipline.' },
  es: { report: 'El informe que abre tu cliente: si el archivo cumple lo que se pidió, y por qué.', pro: 'Tres modelos del Hotel Vela abiertos a la vez, uno por disciplina.' },
  de: { report: 'Der Bericht, den Ihr Auftraggeber öffnet: ob die Datei die Anforderungen erfüllt und warum.', pro: 'Drei Modelle des Hotels Vela gleichzeitig geöffnet, eines pro Fachdisziplin.' },
  fr: { report: 'Le rapport que votre client ouvre : si le fichier répond à la demande, et pourquoi.', pro: 'Trois modèles de l’hôtel Vela ouverts ensemble, un par discipline.' },
  pt: { report: 'O relatório que o seu cliente abre: se o ficheiro cumpre o que foi pedido, e porquê.', pro: 'Três modelos do Hotel Vela abertos em conjunto, um por disciplina.' },
  it: { report: 'Il report che apre il tuo cliente: se il file rispetta ciò che è stato chiesto, e perché.', pro: 'Tre modelli dell’Hotel Vela aperti insieme, uno per disciplina.' },
  ca: { report: 'L\'informe que obre el teu client: si el fitxer compleix el que es va demanar, i per què.', pro: 'Tres models de l\'Hotel Vela oberts alhora, un per disciplina.' },
  zh: { report: '客户打开的报告：文件是否符合要求，以及原因。', pro: '同时打开 Hotel Vela 的三个模型，每个专业一个。' },
  ja: { report: '発注者が開くレポート：ファイルが要件を満たすかどうかと、その理由。', pro: 'Hotel Vela の 3 つのモデルを同時に表示。専門分野ごとに 1 つです。' },
  th: { report: 'รายงานที่ลูกค้าของคุณเปิดดู: ไฟล์ตรงตามที่ขอหรือไม่ และเพราะอะไร', pro: 'เปิดโมเดลของ Hotel Vela สามโมเดลพร้อมกัน แยกตามสาขางาน' },
}

const P = '/screens/plans/', R = '/screens/proof/', C = '/screens/clear/'
/** A screen of today's workspace, with its words (./clear-story). */
const clear = (step: StoryStep): Media => ({ still: `${C}${step}.jpg` })
export const clearStep = (m: Media): StoryStep | null => ('still' in m && m.still.startsWith(C) ? (m.still.slice(C.length, -4) as StoryStep) : null)
export const HERO: Record<DetailPlan, Media> = {
  report: { still: `${R}certificate-crop.jpg` },
  pro: { still: `${R}federation-light.jpg` },
  project: clear('problems'),
}
/** One picture for each idea. `null`: the drawing under the words (PLAN_EXPLAINERS) already shows it. */
export const FEATURE_MEDIA: Record<DetailPlan, (Media | null)[]> = {
  report: [null, { clip: `${P}clip-health` }, { still: `${R}certificate-proof.jpg` }],
  pro: [null, { clip: `${P}clip-clash` }, { still: `${R}delivery-report.jpg` }, { still: `${P}wukang-3d-light.jpg` }],
  project: [null, clear('rules'), clear('passes'), clear('lately')],
}

/** One problem, from start to finish, on Project's page. */
export const PROJECT_STORY: readonly StoryStep[] = ['clash', 'work', 'dates', 'client']

/** Pro's section about opening heavy files on our servers. */
const HEAVY_FILES = 3

/** Launch clips (public/media/launch, ×10 languages) matched to each plan's features. Played only on request. */
export const PLAN_CLIPS: Record<DetailPlan, string[]> = {
  report: [],
  // They showed the workspace as it was, which nobody gets: Project shows today's in its pictures, and Pro what opens today.
  pro: [],
  project: [],
}
const CLIPS_H: Record<PricingLang, string> = {
  en: 'See it in the app', es: 'Míralo en la aplicación', de: 'So sieht es in der App aus', fr: 'Voir dans l’application', pt: 'Veja na aplicação',
  it: 'Guardalo nell’app', ca: 'Mira-ho a l’aplicació', zh: '在应用中查看', ja: 'アプリで見る', th: 'ดูในแอป',
}
type LaunchVideo = { id: string; lang: string; orientation: string; title: string; src: string; poster: string }
const LAUNCH: LaunchVideo[] = JSON.parse(readFileSync(path.join(ROOT, 'public', 'media', 'launch', 'manifest.json'), 'utf8')).videos
function launchClips(lang: PricingLang, plan: DetailPlan): string {
  const items = PLAN_CLIPS[plan].map((id) => {
    const pick = (l: string) => LAUNCH.find((v) => v.id === id && v.lang === l && v.orientation === 'horizontal')
    const v = pick(lang) ?? pick('en')
    if (!v) return ''
    return `<figure class="frame lclip"><video controls muted playsinline preload="none" width="1920" height="1080" poster="${v.poster}" aria-label="${esc(v.title)}"><source src="${v.src}" type="video/mp4" /></video><figcaption>${esc(v.title)}${isNewScreen(id) && !WORKSPACE_READY ? ` ${esc(SOON[lang])}` : ''}</figcaption></figure>`
  }).join('')
  if (!items) return ''
  return `
    <section class="sec wrap lclips" id="clips" aria-labelledby="clips-h">
      <h2 id="clips-h">${esc(CLIPS_H[lang])}</h2>
      <div class="lclip-grid">${items}</div>
    </section>
`
}

function media(m: Media, lang: PricingLang, alt: string, note: string, eager = false): string {
  const step = clearStep(m)
  if (step) return storyPicture(step, lang, eager)
  if ('still' in m) {
    const src = localizedSrc(m.still, true, lang), { w, h } = jpgSize(src)
    return `<picture><source srcset="${src.replace(/\.jpg$/, '.webp')}" type="image/webp" /><img src="${src}" width="${w}" height="${h}" alt="${esc(alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async" /></picture>`
  }
  const poster = localizedSrc(`${m.clip}-poster.jpg`, true, lang), { w, h } = jpgSize(poster)
  return `<video class="clip" muted loop playsinline preload="none" width="${w}" height="${h}" poster="${poster}" aria-label="${esc(alt)}" title="${esc(note)}"><source src="${localizedSrc(`${m.clip}.webm`, true, lang)}" type="video/webm" /></video>`
}

const CALL_SUB: Record<PricingLang, string> = {
  en: 'Tell us how you receive models and we set up your project together.',
  es: 'Cuéntanos cómo recibes los modelos y preparamos tu proyecto contigo.',
  de: 'Erzählen Sie uns, wie Sie Modelle empfangen, und wir richten Ihr Projekt gemeinsam ein.',
  fr: 'Dites-nous comment vous recevez les maquettes et nous préparons votre projet ensemble.',
  pt: 'Conte-nos como recebe os modelos e preparamos o seu projeto consigo.',
  it: 'Raccontaci come ricevi i modelli e prepariamo insieme il tuo progetto.',
  ca: 'Explica’ns com reps els models i preparem el teu projecte amb tu.',
  zh: '告诉我们您如何接收模型，我们一起配置您的项目。',
  ja: 'モデルの受け取り方をお聞かせください。プロジェクトを一緒に設定します。',
  th: 'เล่าให้เราฟังว่าคุณรับโมเดลอย่างไร แล้วเราจะตั้งค่าโครงการไปด้วยกัน',
}

/** The page's main buttons, its closing block and whether it is on sale. */
function cta(lang: PricingLang, plan: DetailPlan): { buttons: string; h: string; sub: string; onSale: boolean } {
  const d = DETAIL_COPY[lang], v = vars(lang, plan), shared = sharedCopy(lang)
  if (plan === 'project') {
    const notify = BUY_ONLINE ? ON_SALE_COPY[lang].pilotCta : PAGE_COPY[lang].notifyCta
    return {
      buttons: `<a class="btn btn-main" href="${pricingPath(lang)}?plan=project#notify" data-cta="notify_project" hreflang="${lang}">${esc(notify)}</a>${writeLink(lang)}`,
      h: notify, sub: CALL_SUB[lang], onSale: false,
    }
  }
  if (!BUY_ONLINE) {
    return {
      buttons: `<a class="btn btn-main" href="${pricingPath(lang)}?plan=${plan}#notify" data-cta="notify_${plan}" hreflang="${lang}">${esc(fill(d.ctaBtn, v))}</a>`,
      h: fill(d.ctaH, v), sub: d.ctaSub, onSale: false,
    }
  }
  const buy = fill(BUY_COPY[lang], v)
  const main = `<a class="btn btn-main" href="${buyHref(plan, lang)}" data-cta="buy_${plan}" rel="nofollow">${esc(buy)}</a>`
  const yearly = plan === 'pro'
    ? `<a class="btn btn-quiet" href="${esc(proGoUrl('year', lang))}" data-cta="buy_pro_year" rel="nofollow">${esc(shared.yearly.replace('{{amount}}', eur(lang, PRICES.pro.yearly)))}</a>` : ''
  return { buttons: main + yearly, h: buy, sub: plan === 'pro' ? `${shared.noAccount} ${shared.secure}` : shared.secureOnce, onSale: true }
}

function vars(lang: PricingLang, plan: DetailPlan): Record<string, string | number> {
  const d = plan === 'pro' ? PRICES.pro : PRICES.project
  return {
    name: COPY[lang].names[plan],
    p: eur(lang, plan === 'report' ? PRICES.report.single : d.monthly),
    y: eur(lang, d.perMonthYearly), t: eur(lang, d.yearly),
    q: eur(lang, PRICES.report.pack5), k: PRICES.report.keptMonths, s: PRICES.project.seats,
    f: PRICES.founder.customers, d: PRICES.founder.discountPct, m: PRICES.founder.months, date: founderClosingDay(lang),
  }
}
const fill = (s: string, v: Record<string, string | number>): string => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? `{${k}}`))

/** Titles stay inside the 60 characters a results page shows (serp-budget.test.ts). */
export function shortTitle(s: string): string {
  if (s.length <= 60) return s
  let t = s.replace(/\s*\|\s*IFC Viewer Online\s*$/, '')
  if (t.length > 60) { const m = t.split(/\s[—–-]\s|：|:\s/); if (m.length > 1 && m[0].length <= 60) { const rest = m.slice(1).join(' '); t = rest.length <= 60 && rest.length >= 20 ? rest.charAt(0).toUpperCase() + rest.slice(1) : m[0] } }
  if (t.length > 60) { const cut = t.slice(0, 60); const i = Math.max(cut.lastIndexOf(','), cut.lastIndexOf('，'), cut.lastIndexOf('、')); t = (i > 30 ? cut.slice(0, i) : cut.slice(0, cut.lastIndexOf(' ') > 30 ? cut.lastIndexOf(' ') : 60)).trim() }
  return t
}

export function planMeta(lang: PricingLang, plan: DetailPlan): { title: string; description: string } {
  const v = vars(lang, plan), t = DETAIL_COPY[lang].plans[plan]
  return { title: shortTitle(fill(t.title, v)), description: fill(t.description, v) }
}

/** Where the Project page answers about the founder offer. */
export const FOUNDER_FAQ = 3

export function renderPlanPage(lang: PricingLang, plan: DetailPlan): string {
  const c = COPY[lang], d = DETAIL_COPY[lang], t = d.plans[plan], v = vars(lang, plan), f = (s: string) => esc(fill(s, v))
  const { scenario, steps } = PAGE_COPY[lang].example
  const url = SITE + planPath(lang, plan)
  const { title, description } = planMeta(lang, plan)
  const home = lang === 'en' ? '/' : `/${lang}/`
  const sell = cta(lang, plan)
  // The last answer says when it can be bought ("not open yet", "leave your email"): on sale the buttons say it.
  const faq = (BUY_ONLINE ? t.faq.slice(0, -1) : t.faq).map((x, i) => ({ ...x, founder: plan === 'project' && i === FOUNDER_FAQ }))
  const ctas = `${sell.buttons}<a class="btn btn-quiet" href="${home}" data-cta="${plan}_free" hreflang="${lang}">${esc(d.ctaFree)}</a>`
  const alternates = [...PRICING_LANGS.map((l) => `  <link rel="alternate" hreflang="${l}" href="${SITE}${planPath(l, plan)}" />`),
    `  <link rel="alternate" hreflang="x-default" href="${SITE}${planPath('en', plan)}" />`].join('\n')
  const price = plan === 'report' ? PRICES.report.single : PRICES[plan].monthly
  const hero = HERO[plan]
  // Project opens with what it finds in a building, and then follows one problem to the client.
  const first = CLEAR_STORY[lang].steps.problems, heroAlt = plan === 'project' ? first.alt : HERO_SAYS[lang][plan], heroSays = plan === 'project' ? first.p : HERO_SAYS[lang][plan]
  const image = `${SITE}${'still' in hero ? hero.still : `${hero.clip}-poster.jpg`}`
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', '@id': url, url, name: title, description, inLanguage: lang, isPartOf: { '@id': `${SITE}/` } },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: c.meta.title.split(' — ')[0], item: SITE + pricingPath(lang) },
        { '@type': 'ListItem', position: 2, name: c.names[plan], item: url }] },
      { '@type': 'Product', name: `IFC Viewer Online ${c.names[plan]}`, url, description, image, brand: { '@type': 'Brand', name: 'IFC Viewer Online' },
        offers: { '@type': 'Offer', price: String(price), priceCurrency: 'EUR', availability: `https://schema.org/${sell.onSale ? 'InStock' : 'PreOrder'}`, url } },
      { '@type': 'FAQPage', mainEntity: faq.filter((x) => !x.founder).map(({ q, a }) => ({ '@type': 'Question', name: fill(q, v), acceptedAnswer: { '@type': 'Answer', text: withoutOffer(lang, fill(a, v)) } })) },
    ],
  }
  // Pro's report section shows the delivery report picture: use the report page's caption for it.
  const altOf = (i: number) => { const step = clearStep(FEATURE_MEDIA[plan][i]); return step ? CLEAR_STORY[lang].steps[step].alt : plan === 'pro' && i === 2 ? d.plans.report.features[2].alt : t.features[i].alt }
  // The register is in the free page already; the rest is of the version to come.
  const soonOf = (i: number) => { const step = clearStep(FEATURE_MEDIA[plan][i]); return step && step !== 'register' ? `${lang === 'zh' || lang === 'ja' ? '。' : lang === 'th' ? ' ' : '. '}${esc(SOON[lang])}` : '' }
  // Pro explains the conversion in its heavy files section; Project has none, so it goes under its table.
  const limits = plan === 'report' ? '' : `<p class="proof-note" data-convert-limits>${esc(conversionLimits(lang, plan))}</p>`
  const shown = (i: number) => { const m = FEATURE_MEDIA[plan][i]; return m ? `<figure class="frame">${media(m, lang, fill(altOf(i), v), d.clipNote)}<figcaption>${f(altOf(i))}${soonOf(i)}</figcaption></figure>` : '' }
  const features = t.features.map((x, i) => `
      <section class="feat${!FEATURE_MEDIA[plan][i] ? ' solo' : i % 2 ? ' flip' : ''}" aria-labelledby="f-${i}">
        <div class="feat-text">
          <p class="num">${String(i + 1).padStart(2, '0')}</p>
          <h2 id="f-${i}">${f(x.h)}</h2>
          <p class="body">${f(x.body)}</p>
          <dl class="pair">
            <div><dt>${esc(d.problemLabel)}</dt><dd>${f(x.problem)}</dd></div>
            <div class="gain"><dt>${esc(d.savedLabel)}</dt><dd>${f(x.saved)}</dd></div>
          </dl>${plan === 'pro' && i === HEAVY_FILES ? `
          ${limits}` : ''}
        </div>
        ${shown(i)}
      </section>${PLAN_EXPLAINERS[plan][i] ? `
      ${isoFigure(PLAN_EXPLAINERS[plan][i]!, lang)}` : ''}`).join('')
  const others = DETAIL_PLANS.filter((p) => p !== plan).map((p) => `<a class="other" href="${planPath(lang, p)}" hreflang="${lang}"><span>${esc(c.names[p])}</span><span class="o-out">${esc(DETAIL_COPY[lang].plans[p].h1)}</span></a>`).join('')

  return withSiteHeader(withFounderHide(`<!doctype html>
<html lang="${c.htmlLang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="robots" content="index, follow" />
  ${SALE_STAMP}
  ${WORKSPACE_STAMP}
  <meta name="color-scheme" content="dark light" />
  <link rel="canonical" href="${url}" />
${alternates}
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${url}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:site_name" content="IFC Viewer Online" />
  <meta property="og:image" content="${image}" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="stylesheet" href="/fonts.css" />
  <script>try{var t=localStorage.getItem('lp-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}</script>
  <script type="application/ld+json">${jsonEsc(JSON.stringify(ld))}</script>
  <style>${PAGE_CSS}${DETAIL_CSS}${isoCss()}${FILM_CSS}.sec-film{padding-top:56px}${plan === 'project' ? storyCss('--line', '--text-2') : ''}</style>
</head>
<body>
  <a class="skip" href="#main">${esc(t.h1)}</a>
  <header></header>

  <main id="main">
    <section class="d-hero wrap">
      <nav class="crumb" aria-label="breadcrumb"><a href="${pricingPath(lang)}" hreflang="${lang}">← ${esc(d.back)}</a></nav>
      <p class="badge early">${sell.onSale ? '' : CLOCK}${esc(c.names[plan])}${BUY_ONLINE ? '' : ` · ${esc(d.early)}`}</p>
      <h1>${esc(t.h1)}</h1>
      <p class="lead">${f(t.lead)}</p>
      <p class="d-price">${f(t.priceLine)}</p>
      <div class="d-ctas">${ctas}</div>${sell.onSale ? buyTerms(lang, plan === 'report') : ''}
      <aside class="d-example"><strong>${esc(scenario)}</strong><p>${esc(steps[plan])}</p></aside>
      <figure class="frame hero-frame">${media(hero, lang, heroAlt, d.clipNote, true)}<figcaption>${esc(heroSays)}</figcaption></figure>
    </section>
${plan === 'project' ? `
    <div class="wrap">${storySection(lang, PROJECT_STORY)}</div>
` : ''}
${launchClips(lang, plan)}
${plan === 'project' ? '' : `    <section class="wrap proof" aria-labelledby="proof-h">
      <h2 id="proof-h">${esc(d.proofH)}</h2>
      <ul>${t.proof.map((p) => `<li><strong>${esc(p.n)}</strong><span>${esc(p.label)}</span></li>`).join('')}</ul>
      <p class="proof-note">${esc(d.proofNote)}</p>
    </section>
`}${filmFigure(ROOT, lang, plan) ? `
    <section class="wrap sec-film">${filmFigure(ROOT, lang, plan)}</section>
` : ''}
    <div class="wrap feats">${features}
    </div>
    <section class="sec wrap" aria-labelledby="cmp-h">
      <h2 id="cmp-h">${esc(d.compareH)}</h2>
      <div class="tbl"><table class="d-cmp">
        <thead><tr><th scope="col">${esc(d.colTask)}</th><th scope="col">${esc(d.colHand)}</th><th scope="col">${esc(d.colGeneric)}</th><th scope="col" class="us">${esc(c.names[plan])}</th></tr></thead>
        <tbody>${t.compare.map((r) => `<tr><th scope="row">${f(r.row)}</th><td>${f(r.hand)}</td><td>${f(r.generic)}</td><td class="us">${f(r.plan)}</td></tr>`).join('')}</tbody>
      </table></div>${plan === 'project' ? `
      ${limits}` : ''}
    </section>

    <section class="sec wrap" aria-labelledby="faq-h">
      <h2 id="faq-h">${esc(d.faqH)}</h2>
      <div class="faq">${faq.filter((x) => !x.founder || founderOfferOpen()).map((x) => `<details${x.founder ? ' data-founder' : ''}><summary>${f(x.q)}</summary><p>${offerText(lang, fill(x.a, v))}</p></details>`).join('')}</div>
    </section>

    <section class="sec wrap">
      <div class="d-cta">
        <h2>${esc(sell.h)}</h2>
        <p class="sub">${offerText(lang, sell.sub)}</p>
        <div class="d-ctas">${ctas}</div>${sell.onSale ? buyTerms(lang, plan === 'report') : ''}
      </div>
    </section>

    <section class="sec wrap" aria-labelledby="other-h">
      <h2 id="other-h">${esc(d.otherH)}</h2>
      <div class="others">${others}<a class="other" href="${pricingPath(lang)}" hreflang="${lang}"><span>${esc(d.back)}</span><span class="o-out">${esc(c.plans.h2)}</span></a></div>
    </section>
  </main>

  <footer class="wrap foot">
    <nav aria-label="${esc(LANG_NAME[lang])}" class="langs">${PRICING_LANGS.map((l) => l === lang
      ? `<span aria-current="page">${LANG_NAME[l]}</span>`
      : `<a href="${planPath(l, plan)}" hreflang="${l}" lang="${l}">${LANG_NAME[l]}</a>`).join('')}</nav>
    <p><a href="${home}">IFC Viewer Online</a><a href="${pricingPath(lang)}">${esc(d.back)}</a><a href="/sdk/">SDK</a><a href="/privacy/">${esc(c.footer.privacy)}</a><a href="/terms/">${esc(c.footer.terms)}</a>${withdrawalLink(lang)}</p>
  </footer>
  <script>${FILM_SCRIPT}${SCRIPT}${eventsJs(lang, plan)}</script>
</body>
</html>
`)).replace('data-sn-open', 'data-sn-open data-cta="header_open"')
}

// Roles only; colour values come from the pricing page's token blocks.
export const DETAIL_CSS = `
.d-hero{padding-top:28px}
.crumb a{font-size:var(--t-s);color:var(--text-2);text-decoration:none}
.crumb a:hover{color:var(--text)}
.d-hero .badge{margin-top:22px}
.d-hero h1{margin-top:12px;max-width:24ch}
.d-price{margin-top:16px;font-weight:600;color:var(--text);font-variant-numeric:tabular-nums}
.d-ctas{display:flex;flex-wrap:wrap;gap:10px;margin-top:20px}
.frame{border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--panel)}
.frame img,.frame video{display:block;width:100%;height:auto;background:var(--canvas)}
.frame figcaption{padding:10px 14px;font-size:var(--t-s);color:var(--text-2);border-top:1px solid var(--line)}
.hero-frame{margin-top:36px}
.proof{padding-top:56px}
.proof ul{list-style:none;display:grid;gap:1px;margin-top:18px;grid-template-columns:minmax(0,1fr);background:var(--line);border:1px solid var(--line);border-radius:12px;overflow:hidden}
@media (min-width:720px){.proof ul{grid-template-columns:repeat(3,minmax(0,1fr))}}
.proof li{display:flex;flex-direction:column;gap:4px;padding:20px 22px;background:var(--panel)}
.proof strong{font-size:32px;font-weight:650;letter-spacing:-.03em;line-height:1.1;font-variant-numeric:tabular-nums}
.proof span{font-size:14px;color:var(--text-2)}
.proof-note{margin-top:10px;font-size:var(--t-s);color:var(--text-3)}
.feats{display:grid;gap:72px;padding-top:80px}\n.lclip-grid{display:grid;gap:20px;margin-top:20px;grid-template-columns:minmax(0,1fr)}\n@media (min-width:760px){.lclip-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}\n.lclip video{aspect-ratio:16/9;object-fit:contain}
.feat{display:grid;gap:24px;align-items:center;grid-template-columns:minmax(0,1fr)}
@media (min-width:900px){.feat{grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:48px}.feat.solo{grid-template-columns:minmax(0,1fr)}.feat.flip{grid-template-columns:minmax(0,7fr) minmax(0,5fr)}.feat.flip .feat-text{order:2}}
.num{font-size:var(--t-s);font-weight:600;color:var(--accent-text);font-variant-numeric:tabular-nums}
.feat h2{margin-top:6px}
.feat .body{margin-top:12px;color:var(--text-2)}
.pair{display:grid;gap:12px;margin-top:18px}
.pair div{padding:12px 14px;border:1px solid var(--line);border-radius:10px}
.pair dt{font-size:var(--t-s);font-weight:600;color:var(--text-3)}
.pair dd{margin-top:2px;font-size:14px;color:var(--text-2)}
.pair .gain{border-color:var(--accent-text)}
.pair .gain dt{color:var(--accent-text)}
.pair .gain dd{color:var(--text)}
.tbl{margin-top:20px;overflow-x:auto;border:1px solid var(--line);border-radius:12px}
.d-cmp{width:100%;min-width:640px;border-collapse:collapse;font-size:14px}
.d-cmp th,.d-cmp td{padding:14px 16px;text-align:left;vertical-align:top;border-bottom:1px solid var(--line)}
.d-cmp tbody tr:last-child th,.d-cmp tbody tr:last-child td{border-bottom:0}
.d-cmp thead th{font-size:var(--t-s);color:var(--text-2);font-weight:600;background:var(--panel)}
.d-cmp tbody th{font-weight:600;color:var(--text)}
.d-cmp td{color:var(--text-2)}
.d-cmp .us{color:var(--text);box-shadow:inset 2px 0 0 var(--accent-text)}
.d-cmp thead .us{color:var(--accent-text)}
.d-cta{padding:32px;border:1px solid var(--line);border-radius:14px;background:var(--panel)}
@media (max-width:719px){.d-cta{padding:22px}}
.others{display:grid;gap:12px;margin-top:18px;grid-template-columns:minmax(0,1fr)}
@media (min-width:720px){.others{grid-template-columns:repeat(3,minmax(0,1fr))}}
.other{display:flex;flex-direction:column;gap:4px;padding:18px 20px;border:1px solid var(--line);border-radius:12px;text-decoration:none;color:var(--text)}
.other:hover{border-color:var(--accent-text)}
.other span:first-child{font-weight:650}
.o-out{font-size:14px;color:var(--text-2)}
`

// Clips: play only on screen, never with reduced motion.
const SCRIPT = `(function(){
var still=matchMedia('(prefers-reduced-motion: reduce)');
var vids=[].slice.call(document.querySelectorAll('video.clip'));
if(!('IntersectionObserver' in window))return;
var io=new IntersectionObserver(function(es){es.forEach(function(e){var v=e.target;
  if(e.isIntersecting&&!still.matches){v.preload='auto';var p=v.play();if(p&&p.catch)p.catch(function(){})}else{v.pause()}})},{threshold:.35});
vids.forEach(function(v){io.observe(v)});
})();`

/** The view and the clicks, as on /pricing/ (same names), with the plan. */
const eventsJs = (lang: PricingLang, plan: DetailPlan): string => `(function(){
var LANG='${lang}';
${trackerJs('plan_page')}
track('$pageview');track('pricing_viewed',{plan:'${plan}'});
document.querySelectorAll('[data-cta]').forEach(function(a){a.addEventListener('click',function(){track('pricing_cta_clicked',{cta:a.dataset.cta,plan:'${plan}'})})});
})();`

export function planSitemapBlock(): string {
  return DETAIL_PLANS.flatMap((plan) => PRICING_LANGS.map((l) => [
    '  <url>',
    `    <loc>${SITE}${planPath(l, plan)}</loc>`,
    `    <lastmod>${LASTMOD}</lastmod>`,
    '    <changefreq>monthly</changefreq>',
    '    <priority>0.7</priority>',
    ...PRICING_LANGS.map((a) => `    <xhtml:link rel="alternate" hreflang="${a}" href="${SITE}${planPath(a, plan)}" />`),
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${planPath('en', plan)}" />`,
    '  </url>',
  ].join('\n'))).join('\n')
}

export const updateSitemap = (xml: string): string =>
  replaceSitemapBlock(xml, 'plan-detail', `  <!-- plan-detail:start (scripts/seo/generate-plan-pages.ts) -->\n${planSitemapBlock()}\n  <!-- plan-detail:end -->\n`, { after: 'pricing' })

export function main(): void {
  const out = outDir()
  for (const l of PRICING_LANGS) for (const p of DETAIL_PLANS) {
    const dir = path.join(out ?? path.join(ROOT, 'public'), planPath(l, p))
    mkdirSync(dir, { recursive: true })
    writeFileSync(path.join(dir, 'index.html'), renderPlanPage(l, p))
  }
  if (out) { console.log(`plan detail: ${PRICING_LANGS.length * DETAIL_PLANS.length} pages written to ${out}`); return }
  const sm = path.join(ROOT, 'public/sitemap.xml')
  writeFileSync(sm, updateSitemap(readFileSync(sm, 'utf-8')))
  console.log(`plan detail: ${PRICING_LANGS.length * DETAIL_PLANS.length} pages written`)
}

if (process.argv[1] && /generate-plan-pages\.ts$/.test(process.argv[1])) main()
