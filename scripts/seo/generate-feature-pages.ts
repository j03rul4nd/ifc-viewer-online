// ─── generate-feature-pages ──────────────────────────────────────────────────
// Feature share pages × ten languages: the page a forum thread, a LinkedIn post
// or a Medium article links to. Hook first (the pain + one measured number),
// a real capture, before/after, three proofs, three steps, then one call to
// action: try it free, and an email form for the paid part (billing opens
// January 2027, so the form keeps the email via the email Worker with
// source feature:<id>:<utm_source|direct>).
//
// Copy in feature-pages/copy-<lang>.ts, facts and captures in
// feature-pages/pages.ts; the look is the core landings' CSS and the shared
// chrome of landing-chrome.ts. Distribution kits (hooks per channel, UTMs) live
// outside git in content/distribution/.
//
// Usage:
//   npx tsx scripts/seo/generate-feature-pages.ts

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { applyChrome } from './landing-chrome'
import { CSS as CORE_CSS } from './generate-core-landings'
import { pricingPath } from '../../src/lib/pricing/pricing-paths'
import { resolvePriceTokensDeep } from '../../src/lib/pricing/plans'
import { EARLY, FEATURES, LANGS, LASTMOD, MEDIA, SITE, SLUG, SOURCE_PREFIX, TRY } from './feature-pages/pages'
import type { Feature, FeatureCopy, Lang, LangCopy } from './feature-pages/types'
import { copy as en } from './feature-pages/copy-en'
import { copy as es } from './feature-pages/copy-es'
import { copy as de } from './feature-pages/copy-de'
import { copy as fr } from './feature-pages/copy-fr'
import { copy as pt } from './feature-pages/copy-pt'
import { copy as it } from './feature-pages/copy-it'
import { copy as ca } from './feature-pages/copy-ca'
import { copy as zh } from './feature-pages/copy-zh'
import { copy as ja } from './feature-pages/copy-ja'
import { copy as th } from './feature-pages/copy-th'

export const RAW: Record<Lang, LangCopy> = { en, es, de, fr, pt, it, ca, zh, ja, th }
export const COPY: Record<Lang, LangCopy> = Object.fromEntries(
  Object.entries(RAW).map(([l, c]) => [l, resolvePriceTokensDeep(c, l)]),
) as Record<Lang, LangCopy>

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const PUBLIC = join(ROOT, 'public')
const OG_LOCALE: Record<Lang, string> = { en: 'en_US', es: 'es_ES', de: 'de_DE', fr: 'fr_FR', pt: 'pt_PT', it: 'it_IT', ca: 'ca_ES', zh: 'zh_CN', ja: 'ja_JP', th: 'th_TH' }
const PRICING_LABEL: Record<Lang, string> = { en: 'Pricing', es: 'Precios', de: 'Preise', fr: 'Tarifs', pt: 'Preços', it: 'Prezzi', ca: 'Preus', zh: '价格', ja: '料金', th: 'ราคา' }
const GITHUB = 'https://github.com/j03rul4nd/ifc-viewer-online'
export const ENDPOINT = 'https://ifc-viewer-email-capture.joelbenitezdonari.workers.dev/subscribe'

const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const json = (v: unknown) => JSON.stringify(v, null, 2).replace(/</g, '\\u003c')
const appPath = (l: Lang) => (l === 'en' ? '/' : `/${l}/`)

export const page = (f: Feature, l: Lang): FeatureCopy => COPY[l].pages[f]
export const pagePath = (f: Feature, l: Lang): string => (l === 'en' ? `/${SLUG[f]}/` : `/${l}/${SLUG[f]}/`)
export const pageUrl = (f: Feature, l: Lang): string => `${SITE}${pagePath(f, l)}`
export const tryHref = (f: Feature, l: Lang): string => TRY[f].replace('{app}', appPath(l))

/** Width and height of a JPEG under public/, from its SOF marker. */
export function jpgSize(src: string): { w: number; h: number } {
  const b = readFileSync(join(PUBLIC, src))
  let i = 2
  while (i < b.length) {
    const m = b[i + 1], len = b.readUInt16BE(i + 2)
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) }
    i += 2 + len
  }
  throw new Error(`no size in ${src}`)
}

function picture(src: string, alt: string, cap: string, hero: boolean): string {
  const { w, h } = jpgSize(src)
  return `<figure class="shot">
          <picture>
            <source type="image/webp" srcset="${src.replace(/\.jpg$/, '.webp')}" />
            <img src="${src}" width="${w}" height="${h}" alt="${esc(alt)}" ${hero ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" />
          </picture>
          <figcaption>${esc(cap)}</figcaption>
        </figure>`
}

const EXTRA_CSS = `
    .proofs { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-top: 28px; }
    .proof { background: var(--lc-panel); border: 1px solid var(--lc-line); border-radius: var(--r-media); padding: 22px 24px; }
    .proof b { display: block; font-size: 2rem; font-weight: 700; letter-spacing: -0.02em; color: var(--lc-text); }
    .proof span { font-size: 15px; color: var(--lc-text-2); }
    .tag { display: inline-block; font-size: 13px; font-weight: 600; border: 1px solid var(--lc-line); border-radius: var(--r-ctl); padding: 2px 8px; margin-left: 8px; color: var(--lc-text-2); }
    form.lead { display: flex; flex-wrap: wrap; gap: 12px; align-items: end; max-width: 640px; margin-top: 8px; }
    form.lead label { display: grid; gap: 6px; font-size: 14px; color: var(--lc-text-2); flex: 1 1 260px; }
    form.lead input { font: inherit; font-size: 16px; color: var(--lc-text); background: var(--lc-panel); border: 1px solid var(--lc-line); border-radius: var(--r-ctl); padding: 10px 12px; min-height: 48px; width: 100%; }
    form.lead.done input, form.lead.done button { display: none; }
    .msg { flex-basis: 100%; font-size: 14px; color: var(--lc-text-2); min-height: 1em; }
    .msg.ok { color: var(--lc-accent-text); }
`

// Funnel events and the email form. Plain ES5. Same PostHog rules as the offer pages:
// no cookies, no storage, skipped on opt-out, GPC, DNT or localhost.
const SCRIPT = `(function(){
var D=JSON.parse(document.getElementById('feature-data').textContent);
var PH_KEY='phc_mAs9WpD6z8RTQbqR8ZVvqbxhF8QUz59Yz4ZmDRjByXwr',PH_HOST='https://eu.i.posthog.com';
function uuid7(){var h=Date.now().toString(16);while(h.length<12)h='0'+h;var r='';for(var i=0;i<20;i++)r+=Math.floor(Math.random()*16).toString(16);
  return h.slice(0,8)+'-'+h.slice(8,12)+'-7'+r.slice(0,3)+'-'+'89ab'[Math.floor(Math.random()*4)]+r.slice(3,6)+'-'+r.slice(6,18)}
var visit=uuid7();
var LOCAL=/^(localhost|127\\.0\\.0\\.1|\\[::1\\]|0\\.0\\.0\\.0|.*\\.localhost|.*\\.local)$/i;
function optedOut(){try{var s=localStorage.getItem('ifc-analytics-optout:v1');if(s==='1')return true;if(s==='0')return false}catch(e){}
  if(navigator.globalPrivacyControl===true)return true;var d=navigator.doNotTrack||window.doNotTrack;return d==='1'||d==='yes'}
function ref(){try{return document.referrer?new URL(document.referrer).origin:'$direct'}catch(e){return'$direct'}}
var utm='direct';try{var u=new URLSearchParams(location.search).get('utm_source');if(u)utm=u.toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,24)||'direct'}catch(e){}
var sent=window.__featureEvents=[];
function track(n,p){var q={$current_url:location.origin+location.pathname,$pathname:location.pathname,$referrer:ref(),$process_person_profile:false,$session_id:visit,visit_id:visit,surface:'feature_page',page:D.page,lang:D.lang,utm_source:utm};
  for(var k in p||{})q[k]=p[k];sent.push({event:n,properties:q});if(optedOut()||LOCAL.test(location.hostname))return;
  try{fetch(PH_HOST+'/i/v0/e/',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({api_key:PH_KEY,event:n,distinct_id:visit,properties:q})}).catch(function(){})}catch(e){}}
track('$pageview');track('landing_viewed',{});
document.querySelectorAll('[data-cta]').forEach(function(a){a.addEventListener('click',function(){track('cta_clicked',{cta:a.dataset.cta})})});
document.querySelectorAll('form.lead').forEach(function(form){
  var input=form.querySelector('input[type=email]'),submit=form.querySelector('button'),msg=form.querySelector('.msg'),focused=false;
  input.addEventListener('focus',function(){if(focused)return;focused=true;track('lead_form_focus',{})});
  form.addEventListener('submit',function(e){e.preventDefault();var email=input.value.trim();
    if(!email||(input.checkValidity&&!input.checkValidity())){msg.className='msg';msg.textContent=D.t.err;input.focus();return}
    var source=D.source+':'+utm;
    submit.disabled=true;msg.className='msg';msg.textContent=D.t.saving;
    fetch('${ENDPOINT}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:email,source:source,locale:D.lang})})
     .then(function(r){return r.json().then(function(d){return{ok:r.ok||d.ok,d:d}})})
     .then(function(res){if(res.ok||res.d.already){form.classList.add('done');msg.className='msg ok';msg.textContent=D.t.ok;
       track('email_captured',{source:source,already_subscribed:!!res.d.already})}else{throw new Error()}})
     .catch(function(){msg.className='msg';msg.textContent=D.t.err;submit.disabled=false;track('lead_form_error',{})})})});
})();`

function hreflang(f: Feature): string {
  return [...LANGS.map((l) => `  <link rel="alternate" hreflang="${l}" href="${pageUrl(f, l)}" />`),
    `  <link rel="alternate" hreflang="x-default" href="${pageUrl(f, 'en')}" />`].join('\n')
}

export function renderRaw(f: Feature, l: Lang): string {
  const p = page(f, l), ui = COPY[l].ui
  const canonical = pageUrl(f, l)
  const [hero, second] = MEDIA[f]
  const heroSize = jpgSize(hero)
  const app = appPath(l)
  const tryUrl = tryHref(f, l)
  const others = FEATURES.filter((x) => x !== f)
  const data = { page: f, lang: l, source: `${SOURCE_PREFIX}${f}`, t: { saving: ui.saving, ok: ui.ok, err: ui.err } }
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', '@id': canonical, url: canonical, name: p.title, description: p.desc, inLanguage: l,
        isPartOf: { '@id': `${SITE}/` }, primaryImageOfPage: { '@type': 'ImageObject', url: `${SITE}${hero}`, caption: p.shots[0].cap }, dateModified: LASTMOD },
      { '@type': 'FAQPage', mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: ui.home, item: `${SITE}${app}` },
        { '@type': 'ListItem', position: 2, name: p.nav, item: canonical },
      ] },
    ],
  }
  const list = (items: string[]) => `<ul>\n${items.map((x) => `            <li>${esc(x)}</li>`).join('\n')}\n          </ul>`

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
  <meta property="og:image" content="${SITE}${hero}" />
  <meta property="og:image:width" content="${heroSize.w}" />
  <meta property="og:image:height" content="${heroSize.h}" />
  <meta property="og:image:alt" content="${esc(p.shots[0].alt)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(p.title)}" />
  <meta name="twitter:description" content="${esc(p.desc)}" />
  <meta name="twitter:image" content="${SITE}${hero}" />
${hreflang(f)}
  <link rel="icon" href="/favicon.ico" sizes="48x48" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
  <link rel="stylesheet" href="/fonts.css" />
  <script type="application/ld+json">
${json(ld)}
  </script>
  <style>${CORE_CSS}${EXTRA_CSS}  </style>
</head>
<body>
  <header>
    <div class="container"><a href="${app}" class="nav-cta">IFC Viewer Online</a></div>
  </header>
  <main>
    <section class="hero">
      <div class="container">
        <p class="badge">${esc(p.kicker)}${EARLY[f] ? `<span class="tag">${esc(ui.early)}</span>` : ''}</p>
        <h1>${esc(p.h1[0])} <span>${esc(p.h1[1])}</span></h1>
        <p class="lead">${esc(p.lead)}</p>
        <div class="go">
          <a href="${tryUrl}" class="btn" data-cta="hero_try">${esc(p.cta)}</a>
        </div>
        <p class="note">${esc(p.note)}</p>
        ${picture(hero, p.shots[0].alt, p.shots[0].cap, true)}
      </div>
    </section>

    <section class="section">
      <div class="container">
        <p class="label">${esc(ui.beforeLabel)}</p>
        <div class="cols">
          <div class="col"><h3>${esc(ui.beforeH)}</h3>
          ${list(p.before)}</div>
          <div class="col"><h3>${esc(ui.afterH)}</h3>
          ${list(p.after)}</div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <p class="label">${esc(ui.proofLabel)}</p>
        <h2>${esc(ui.proofH)}</h2>
        <div class="proofs">
${p.proofs.map(([n, t]) => `          <div class="proof"><b>${esc(n)}</b><span>${esc(t)}</span></div>`).join('\n')}
        </div>
        ${picture(second, p.shots[1].alt, p.shots[1].cap, false)}
      </div>
    </section>

    <section class="section">
      <div class="container">
        <p class="label">${esc(ui.howLabel)}</p>
        <h2>${esc(ui.howH)}</h2>
        <ol class="steps">
${p.how.map(([h, b]) => `          <li><h3>${esc(h)}</h3><p>${esc(b)}</p></li>`).join('\n')}
        </ol>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <h2>${esc(ui.faqTitle)}</h2>
        <div class="faq">
${p.faq.map(([q, a]) => `          <div><h3>${esc(q)}</h3><p>${esc(a)}</p></div>`).join('\n')}
        </div>
      </div>
    </section>

    <section class="bottom" id="early">
      <div class="container">
        <h2>${esc(p.formH)}</h2>
        <p>${esc(p.formSub)}</p>
        <form class="lead" novalidate>
          <label>${esc(ui.emailLabel)}<input type="email" name="email" required autocomplete="email" placeholder="${esc(ui.emailPh)}" /></label>
          <button type="submit" class="btn">${esc(ui.emailBtn)}</button>
          <p class="msg" role="status" aria-live="polite"></p>
        </form>
        <p class="note">${esc(ui.privacy)} <a href="${tryUrl}" data-cta="bottom_try">${esc(ui.tryFree)}</a></p>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <p class="label">${esc(ui.related)}</p>
        <ul class="related">
${others.map((x) => `          <li><a href="${pagePath(x, l)}">${esc(page(x, l).nav)}</a></li>`).join('\n')}
          <li><a href="${pricingPath(l)}">${esc(PRICING_LABEL[l])}</a></li>
        </ul>
      </div>
    </section>
  </main>
  <footer>
    <div class="container">
      <div class="links">
        <a href="${app}">${esc(ui.home)}</a>
${others.map((x) => `        <a href="${pagePath(x, l)}">${esc(page(x, l).nav)}</a>`).join('\n')}
        <a href="${GITHUB}" rel="noopener noreferrer">GitHub</a>
      </div>
      <p class="copy">IFC Viewer Online © 2026 · MIT</p>
    </div>
  </footer>
  <script type="application/json" id="feature-data">${json(data)}</script>
  <script>${SCRIPT}</script>
</body>
</html>
`
}

export function render(f: Feature, l: Lang): string {
  return applyChrome(renderRaw(f, l))
}

// ── sitemap ───────────────────────────────────────────────────────────────────
export const SITEMAP_START = '  <!-- feature-pages:start (scripts/seo/generate-feature-pages.ts) -->'
export const SITEMAP_END = '  <!-- feature-pages:end -->'

export function sitemapBlock(): string {
  return FEATURES.flatMap((f) => LANGS.map((l) => `  <url>
    <loc>${pageUrl(f, l)}</loc>
    <lastmod>${LASTMOD}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>${l === 'en' ? '0.8' : '0.7'}</priority>
${LANGS.map((x) => `    <xhtml:link rel="alternate" hreflang="${x}" href="${pageUrl(f, x)}" />`).join('\n')}
    <xhtml:link rel="alternate" hreflang="x-default" href="${pageUrl(f, 'en')}" />
${MEDIA[f].map((src) => `    <image:image><image:loc>${SITE}${src}</image:loc></image:image>`).join('\n')}
  </url>`)).join('\n')
}

export function updateSitemap(xml: string): string {
  const a = xml.indexOf(SITEMAP_START), b = xml.indexOf(SITEMAP_END)
  const out = a >= 0 && b > a ? xml.slice(0, a).replace(/[ \t]*$/, '') + xml.slice(b + SITEMAP_END.length).replace(/^\r?\n/, '') : xml
  // Before the core landings' block: that generator always moves its own block to the end.
  const block = `${SITEMAP_START}\n${sitemapBlock()}\n${SITEMAP_END}\n`
  const core = out.indexOf('  <!-- core-landings:start')
  return core >= 0 ? out.slice(0, core) + block + out.slice(core) : out.replace('</urlset>', `${block}</urlset>`)
}

function main(): void {
  let n = 0
  for (const f of FEATURES) for (const l of LANGS) {
    const out = join(PUBLIC, pagePath(f, l), 'index.html')
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, render(f, l))
    n++
  }
  const sm = join(PUBLIC, 'sitemap.xml')
  writeFileSync(sm, updateSitemap(readFileSync(sm, 'utf8')))
  console.log(`feature-pages: ${n} pages`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
