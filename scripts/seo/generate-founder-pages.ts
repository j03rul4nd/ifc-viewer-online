// ─── /founder/ ×10: the January 2027 founder list ────────────────────────────
// What Pro and Project add, the founder offer (−{d} % on the first year, from
// PRICES), a real capture of the viewer, an honest FAQ and the email form.
// Copy and paths: src/lib/founder/founder-list.ts (shared with the home block).
// The form POSTs to the same Worker /subscribe as /pricing/, with the `website`
// honeypot and source `founder_page`.
//
// With the switch on (buy-online.ts) the page sells instead of listing: the offer,
// paid yearly, and a button that opens payment.
//
// Usage: npx tsx scripts/seo/generate-founder-pages.ts

import { BOT_JS, PAGE_PROPS_JS } from './static-analytics'
import { localizedSrc } from '../../src/lib/blog-image-lang'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { applyChrome } from './landing-chrome'
import { BUY_ONLINE, SALE_STAMP, buyTerms, outDir, withdrawalLink } from './buy-online'
import { WORKSPACE_READY, WORKSPACE_STAMP } from './workspace-ready'
import { COPY } from './pricing/pricing-i18n'
import { proGoUrl } from '../../src/lib/billing/billing-paths'
import { CSS as CORE_CSS } from './generate-core-landings'
import { founderOfferOpen } from '../../src/lib/pricing/founder-offer'
import { founderRedirect } from './founder-offer'
import { replaceSitemapBlock } from './sitemap-block'
import { pricingPath } from '../../src/lib/pricing/pricing-paths'
import {
  FOUNDER_BUY, FOUNDER_COPY, FOUNDER_LANGS, HONEYPOT, PAGE_SOURCE, SUBSCRIBE_ENDPOINT, fillFounder, founderPath, type FounderLang,
} from '../../src/lib/founder/founder-list'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const PUBLIC = join(ROOT, 'public')
export const SITE = 'https://www.ifcvieweronline.eu'
export const LASTMOD = '2026-12-09'
export const LANGS = FOUNDER_LANGS
const OG_LOCALE: Record<FounderLang, string> = { en: 'en_US', es: 'es_ES', de: 'de_DE', fr: 'fr_FR', pt: 'pt_PT', it: 'it_IT', ca: 'ca_ES', zh: 'zh_CN', ja: 'ja_JP', th: 'th_TH' }

/** A real capture of the viewer, already shipped in /screens/proof/. */
export const SHOT = { jpg: '/screens/proof/viewer-validation.jpg', webp: '/screens/proof/viewer-validation.webp', width: 2880, height: 1800 }

const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const json = (v: unknown) => JSON.stringify(v, null, 2).replace(/</g, '\\u003c')
const appPath = (l: FounderLang) => (l === 'en' ? '/' : `/${l}/`)
export const pageUrl = (l: FounderLang): string => `${SITE}${founderPath(l)}`

function hreflang(): string {
  return [...LANGS.map((l) => `  <link rel="alternate" hreflang="${l}" href="${pageUrl(l)}" />`),
    `  <link rel="alternate" hreflang="x-default" href="${pageUrl('en')}" />`].join('\n')
}

const CSS = `${CORE_CSS}
    .plans { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 16px; }
    .plan { background: var(--lc-panel); border: 1px solid var(--lc-line); border-radius: var(--r-media); padding: 22px 24px; }
    .plan h3 { font-size: 17px; font-weight: 650; margin-bottom: 4px; }
    .plan .price { font-size: 15px; color: var(--lc-text); margin-bottom: 14px; }
    .plan ul { list-style: none; display: grid; gap: 10px; }
    .plan li { font-size: 15px; color: var(--lc-text-2); padding-left: 16px; position: relative; }
    .plan li::before { content: ''; position: absolute; left: 0; top: 0.62em; width: 6px; height: 1px; background: var(--lc-text-3); }
    .free { margin-top: 18px; }
    .offer { display: grid; gap: 10px; max-width: 720px; padding-left: 18px; }
    .offer li { font-size: 16px; color: var(--lc-text-2); }
    .notify { display: grid; gap: 10px; max-width: 560px; }
    .notify .row { display: flex; flex-wrap: wrap; gap: 10px; }
    .notify input[type="email"] { flex: 1 1 240px; font: inherit; font-size: 16px; color: var(--lc-text); background: var(--lc-panel); border: 1px solid var(--lc-line); border-radius: var(--r-ctl); padding: 10px 12px; min-height: 48px; }
    .notify .hp { position: absolute; left: -10000px; width: 1px; height: 1px; overflow: hidden; }
    .notify .msg { font-size: 15px; color: var(--lc-text-2); min-height: 1.5em; }
    .notify .msg.ok { color: var(--lc-ok); }
    .notify.done .row { display: none; }
    .notify .fine { font-size: 14px; color: var(--lc-text-3); }
`

function formHtml(l: FounderLang): string {
  const c = FOUNDER_COPY[l]
  return `<form class="notify" id="notify" data-source="${PAGE_SOURCE}" novalidate>
          <label for="founder-email">${esc(c.emailLabel)}</label>
          <div class="row">
            <input id="founder-email" type="email" name="email" required autocomplete="email" placeholder="${esc(c.placeholder)}" />
            <button type="submit" class="btn">${esc(c.submit)}</button>
          </div>
          <div class="hp" aria-hidden="true"><label>Website <input type="text" name="${HONEYPOT}" tabindex="-1" autocomplete="off" /></label></div>
          <p class="msg" role="status" aria-live="polite"></p>
          <p class="fine">${esc(c.privacy)} <a href="/privacy/">${esc(c.privacyLink)}</a></p>
        </form>`
}

function formJs(l: FounderLang): string {
  const c = FOUNDER_COPY[l]
  const T = JSON.stringify(BUY_ONLINE ? {} : { saving: c.saving, ok: c.ok, err: c.err }).replace(/</g, '\\u003c')
  const js = `<script>
(function(){
var LANG='${l}',T=${T},ENDPOINT='${SUBSCRIBE_ENDPOINT}';
var PH_KEY='phc_mAs9WpD6z8RTQbqR8ZVvqbxhF8QUz59Yz4ZmDRjByXwr',PH_HOST='https://eu.i.posthog.com';
function uuid7(){var h=Date.now().toString(16);while(h.length<12)h='0'+h;var r='';for(var i=0;i<20;i++)r+=Math.floor(Math.random()*16).toString(16);
  return h.slice(0,8)+'-'+h.slice(8,12)+'-7'+r.slice(0,3)+'-'+'89ab'[Math.floor(Math.random()*4)]+r.slice(3,6)+'-'+r.slice(6,18)}
var visit=uuid7();
var LOCAL=/^(localhost|127\\.0\\.0\\.1|\\[::1\\]|0\\.0\\.0\\.0|.*\\.localhost|.*\\.local)$/i;
function optedOut(){try{var s=localStorage.getItem('ifc-analytics-optout:v1');if(s==='1')return true;if(s==='0')return false}catch(e){}
  if(navigator.globalPrivacyControl===true)return true;var d=navigator.doNotTrack||window.doNotTrack;return d==='1'||d==='yes'}
${BOT_JS}
function ref(){try{return document.referrer?new URL(document.referrer).origin:'$direct'}catch(e){return'$direct'}}
function track(n,p){if(optedOut()||LOCAL.test(location.hostname)||bot())return;var q={${PAGE_PROPS_JS},$referrer:ref(),$process_person_profile:false,$session_id:visit,visit_id:visit,surface:'founder_page',lang:LANG};
  for(var k in p||{})q[k]=p[k];try{fetch(PH_HOST+'/i/v0/e/',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({api_key:PH_KEY,event:n,distinct_id:visit,properties:q})}).catch(function(){})}catch(e){}}
track('$pageview');
${BUY_ONLINE ? "document.querySelectorAll('[data-buy]').forEach(function(a){a.addEventListener('click',function(){track('pricing_cta_clicked',{cta:'founder_buy',plan:'pro'})})});\n" : ''}var form=document.getElementById('notify');if(!form)return;
var input=form.querySelector('input[type="email"]'),hp=form.querySelector('input[name="${HONEYPOT}"]'),btn=form.querySelector('button'),msg=form.querySelector('.msg'),source=form.dataset.source;
form.addEventListener('submit',function(e){e.preventDefault();var email=input.value.trim();
  if(!email||(input.checkValidity&&!input.checkValidity())){msg.className='msg';msg.textContent=T.err;input.focus();return}
  btn.disabled=true;msg.className='msg';msg.textContent=T.saving;
  fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:email,source:source,locale:LANG,surface:source,plan:'pro_founder',${HONEYPOT}:hp?hp.value:''})})
   .then(function(r){return r.json().then(function(d){return{ok:r.ok||d.ok,d:d}})})
   .then(function(res){if(res.ok||res.d.already){form.classList.add('done');msg.className='msg ok';msg.textContent=T.ok;
     track('email_captured',{source:source,surface:'founder_page',plan:'pro_founder',already_subscribed:!!res.d.already});
     track('lead_submitted',{surface:'founder_page',source:source,plan:'pro_founder'})}else{throw new Error()}})
   .catch(function(){msg.className='msg';msg.textContent=T.err;btn.disabled=false;track('founder_email_error',{})})});
})();
</script>`
  // On sale there is no form: neither its script nor its texts.
  const i = js.indexOf("var form=document.getElementById('notify')")
  return BUY_ONLINE ? `${js.slice(0, i)}})();\n</script>` : js
}

/** The page as the template writes it, before the shared chrome. */
export function renderRaw(l: FounderLang): string {
  const c = FOUNDER_COPY[l]
  const p = c.page
  const f = (s: string) => esc(fillFounder(s, l, BUY_ONLINE))
  const buy = BUY_ONLINE ? FOUNDER_BUY[l] : null
  const headline = buy ? fillFounder(buy.title, l, BUY_ONLINE) : ''
  // A search result shows 60 characters: the condition of the offer goes before our name.
  const title = !buy ? fillFounder(p.title, l, BUY_ONLINE) : headline.length <= 47 ? `${headline} — IFC Viewer` : headline
  // On sale: the headline says yearly and the page the whole terms, too long for a search result.
  const desc = fillFounder(buy ? `${buy.title}. ${buy.body.replace(/ ?\{limit\}/, '')}` : p.desc, l, BUY_ONLINE)
  // On sale, the answers about the waitlist (when billing starts, the email) say nothing any more.
  const faq = buy ? p.faq.filter((_, i) => i !== 1 && i !== 4) : p.faq
  const buyBtn = buy ? `<a class="btn" href="${esc(proGoUrl('year', l))}" data-buy="pro" rel="nofollow">${esc(buy.cta)}</a>` : ''
  const canonical = pageUrl(l)
  const app = appPath(l)
  const img = `${SITE}${localizedSrc(SHOT.jpg, true, l)}`
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', '@id': canonical, url: canonical, name: title, description: desc, inLanguage: l,
        isPartOf: { '@id': `${SITE}/` }, primaryImageOfPage: { '@type': 'ImageObject', contentUrl: img, width: SHOT.width, height: SHOT.height }, dateModified: LASTMOD },
      { '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: p.home, item: `${SITE}${app}` },
        { '@type': 'ListItem', position: 2, name: buy ? buy.label : p.nav, item: canonical },
      ] },
    ],
  }
  // Two lines of Project wait for the workspace: once it is open they read as on /pricing/.
  const { link, ids } = COPY[l].rows
  const project = WORKSPACE_READY ? { ...p.project, items: p.project.items.map((x, i) => (i === 0 ? link.project! : i === 2 ? ids.label : x)) } : p.project
  const plan = (x: { h: string; price: string; items: string[] }) => `          <div class="plan">
            <h3>${esc(x.h)}</h3>
            <p class="price">${f(x.price)}</p>
            <ul>${x.items.map((i) => `<li>${f(i)}</li>`).join('')}</ul>
          </div>`

  return `<!doctype html>
<html lang="${l}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  ${founderRedirect(pricingPath(l))}
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  ${SALE_STAMP}
  ${WORKSPACE_STAMP}
  <link rel="canonical" href="${canonical}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${canonical}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(desc)}" />
  <meta property="og:site_name" content="IFC Viewer Online" />
  <meta property="og:locale" content="${OG_LOCALE[l]}" />
  <meta property="og:image" content="${img}" />
  <meta property="og:image:alt" content="${esc(p.imgAlt)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(desc)}" />
  <meta name="twitter:image" content="${img}" />
${hreflang()}
  <link rel="icon" href="/favicon.ico" sizes="48x48" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
  <link rel="stylesheet" href="/fonts.css" />
  <script type="application/ld+json">
${json(ld)}
  </script>
  <style>${CSS}  </style>
</head>
<body>
  <header>
    <div class="container"><a href="${app}" class="nav-cta">IFC Viewer Online</a></div>
  </header>
  <main>
    <section class="hero">
      <div class="container">
        <p class="badge">${esc(buy ? buy.label : p.kicker)}</p>
        <h1>${f(buy ? buy.title : p.h1)}</h1>
        <p class="lead">${f(buy ? buy.body : p.lead)}</p>
        ${buy ? `<p>${buyBtn}</p>${buyTerms(l)}` : formHtml(l)}
      </div>
    </section>

    <section class="section">
      <div class="container">
        <h2>${esc(p.plansH)}</h2>
        <div class="plans">
${plan(p.pro)}
${plan(project)}
        </div>
        <p class="prose free">${esc(p.free)}</p>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <h2>${esc(p.offerH)}</h2>
        <ul class="offer">${(buy ? p.offer.slice(0, 2) : p.offer).map((x) => `<li>${f(x)}</li>`).join('')}</ul>
        <figure class="shot">
          <picture>
            <source type="image/webp" srcset="${localizedSrc(SHOT.webp, true, l)}" />
            <img src="${localizedSrc(SHOT.jpg, true, l)}" alt="${esc(p.imgAlt)}" width="${SHOT.width}" height="${SHOT.height}" loading="lazy" decoding="async" />
          </picture>
          <figcaption>${esc(p.imgCap)}</figcaption>
        </figure>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <h2>${esc(p.faqH)}</h2>
        <div class="faq">
${faq.map(([q, a]) => `          <div><h3>${esc(q)}</h3><p>${esc(a)}</p></div>`).join('\n')}
        </div>
      </div>
    </section>

    <section class="bottom">
      <div class="container">
        <h2>${f(buy ? buy.title : p.formH)}</h2>
        <p>${f(buy ? buy.body : c.body)}</p>
        ${buy ? buyBtn : `<a href="#notify" class="btn" data-cta="founder_bottom">${esc(c.submit)}</a>`}${buyTerms(l)}
        <p class="note"><a href="${pricingPath(l)}">${esc(p.pricing)}</a></p>
      </div>
    </section>
  </main>
  <footer>
    <div class="container">
      <div class="links">
        <a href="${app}">${esc(p.home)}</a>
        <a href="${pricingPath(l)}">${esc(p.pricing)}</a>
        <a href="/privacy/">${esc(c.privacyLink)}</a>${withdrawalLink(l)}
      </div>
      <p class="copy">IFC Viewer Online © 2026 · MIT</p>
    </div>
  </footer>
${formJs(l)}
</body>
</html>
`
}

/** After the closing day the page has nothing to say: on to the prices, with or without JavaScript. */
export function renderClosed(l: FounderLang): string {
  const to = pricingPath(l), text = esc(FOUNDER_COPY[l].page.pricing)
  return `<!doctype html>
<html lang="${l}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${text} — IFC Viewer Online</title>
  <meta name="robots" content="noindex, follow" />
  ${SALE_STAMP}
  ${WORKSPACE_STAMP}
  <link rel="canonical" href="${SITE}${to}" />
  <meta http-equiv="refresh" content="0; url=${to}" />
</head>
<body><p><a href="${to}">${text}</a></p></body>
</html>
`
}

export function render(l: FounderLang): string {
  return founderOfferOpen() ? applyChrome(renderRaw(l)) : renderClosed(l)
}

// ── sitemap.xml ───────────────────────────────────────────────────────────────
export const SITEMAP_START = '  <!-- founder-pages:start (scripts/seo/generate-founder-pages.ts) -->'
export const SITEMAP_END = '  <!-- founder-pages:end -->'

export function sitemapBlock(): string {
  if (!founderOfferOpen()) return ''
  return LANGS.map((l) => `  <url>
    <loc>${pageUrl(l)}</loc>
    <lastmod>${LASTMOD}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>${l === 'en' ? '0.7' : '0.6'}</priority>
${LANGS.map((x) => `    <xhtml:link rel="alternate" hreflang="${x}" href="${pageUrl(x)}" />`).join('\n')}
    <xhtml:link rel="alternate" hreflang="x-default" href="${pageUrl('en')}" />
  </url>`).join('\n')
}

/** In its place: the block stays where it is, also when it empties after the closing day. */
export function updateSitemap(xml: string): string {
  const urls = sitemapBlock()
  const block = `${SITEMAP_START}\n${urls && `${urls}\n`}${SITEMAP_END}\n`
  return replaceSitemapBlock(xml.replace(/\r\n/g, '\n'), 'founder-pages', block, { after: 'solution-landings' })
}

export function main(): void {
  const dir = outDir()
  for (const l of LANGS) {
    const out = join(dir ?? PUBLIC, founderPath(l), 'index.html')
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, render(l))
  }
  if (dir) { console.log(`founder-pages: ${LANGS.length} pages written to ${dir}`); return }
  const sm = join(PUBLIC, 'sitemap.xml')
  writeFileSync(sm, updateSitemap(readFileSync(sm, 'utf8')))
  console.log(`founder-pages: ${LANGS.length} pages`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
