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

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { applyChrome } from './landing-chrome'
import { CSS as CORE_CSS } from './generate-core-landings'
import { pricingPath } from '../../src/lib/pricing/pricing-paths'
import { VALIDATOR_SLUG } from '../../src/lib/localized-landings'
import { SLUGS as SOLUTION_SLUGS } from './solution-landings/pages'
import { HERO, LANGS, LASTMOD, LIVE_DEMO, OFFERS, PRICE, ROLE, SITE, SLUGS, VIDEO, VIDEO_DIR, type Shot } from './offer-landings/pages'
import type { Lang, Offer, OfferCopy } from './offer-landings/types'
import { COPY } from './offer-landings/copy'
import { DELIVERY_LINK_LABEL } from './delivery-demo'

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
export const demoHref = (o: Offer, l: Lang): string => (o === 'delivery' && LIVE_DEMO ? LIVE_DEMO : validatorPath(l))
export const ctaPricing = (o: Offer, l: Lang): string => `${pricingPath(l)}?role=${ROLE[o]}`
export const videoSrc = (o: Offer, ext: 'webm' | 'mp4') => `${VIDEO_DIR}${VIDEO[o].id}-demo.${ext}`
export const posterSrc = (o: Offer) => `${VIDEO_DIR}${VIDEO[o].id}-poster.jpg`
export const stepSrc = (o: Offer, i: number) => `${VIDEO_DIR}${VIDEO[o].id}-step-${i + 1}.jpg`
export const captionsSrc = (o: Offer, l: Lang) => `${VIDEO_DIR}captions/${VIDEO[o].id}.${l}.vtt`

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
  const set = s.webp.map(([w, p]) => `${p} ${w}w`).join(', ')
  return `<figure class="shot">
          <picture>
            <source type="image/webp" srcset="${set}" sizes="(max-width: 1120px) 100vw, 1072px" />
            <img src="${s.path}" width="${s.width}" height="${s.height}" alt="${esc(alt)}" fetchpriority="high" />
          </picture>
          <figcaption>${esc(cap)}</figcaption>
        </figure>`
}

const sec = (label: string, h2: string, body: string, extra = '') => `    <section class="section"${extra}>
      <div class="container">
        <p class="label">${esc(label)}</p>
        <h2>${esc(h2)}</h2>
        ${body}
      </div>
    </section>`

// ── WebVTT captions, one file per video and language ─────────────────────────
const ts = (s: number) => `00:${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}.000`
export function vtt(o: Offer, l: Lang): string {
  const cues = page(o, l).video.cues
  return `WEBVTT\n\n${VIDEO[o].cues.map(([a, b], i) => `${i + 1}\n${ts(a)} --> ${ts(b)}\n${cues[i]}`).join('\n\n')}\n`
}

// ── Sections ─────────────────────────────────────────────────────────────────
function videoSection(o: Offer, l: Lang): string {
  const p = page(o, l), ui = COPY[l].ui
  const mp4 = existsSync(join(PUBLIC, videoSrc(o, 'mp4'))) ? `\n            <source src="${videoSrc(o, 'mp4')}" type="video/mp4" />` : ''
  return sec(p.video.label, p.video.h2, `<p class="sub">${esc(p.video.sub)}</p>
        <figure class="video">
          <video controls playsinline preload="none" muted poster="${posterSrc(o)}" width="1280" height="720" data-video="${VIDEO[o].id}" aria-label="${esc(p.video.title)}">
            <source src="${videoSrc(o, 'webm')}" type="video/webm" />${mp4}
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
  const p = page(o, l), ui = COPY[l].ui
  const tabs = p.steps.items.map((s, i) => `<button type="button" role="tab" id="st-${i}" aria-controls="sp-${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}"><span>${esc(ui.step)} ${i + 1}</span>${esc(s.h)}</button>`).join('\n            ')
  const panels = p.steps.items.map((s, i) => `<div role="tabpanel" id="sp-${i}" aria-labelledby="st-${i}"${i === 0 ? '' : ' hidden'}>
            <p>${esc(s.p)}</p>
            <img src="${stepSrc(o, i)}" width="1280" height="720" alt="${esc(s.alt)}" loading="lazy" decoding="async" />
          </div>`).join('\n          ')
  return sec(p.steps.label, p.steps.h2, `<p class="sub">${esc(p.steps.sub)}</p>
        <div class="stepper" data-steps="${p.steps.items.length}">
          <div role="tablist" class="st-tabs">
            ${tabs}
          </div>
          ${panels}
          <div class="st-nav"><button type="button" class="ghost" data-step="-1">${esc(ui.prev)}</button><button type="button" class="ghost" data-step="1">${esc(ui.next)}</button></div>
          <p class="note">${esc(ui.sample)}</p>
        </div>`)
}

function roiSection(o: Offer, l: Lang): string {
  const r = COPY[l].roi
  const field = (id: string, label: string, value: number, min: number, max: number, step: number) =>
    `<label>${esc(label)}<input type="number" inputmode="decimal" id="roi-${id}" value="${value}" min="${min}" max="${max}" step="${step}" /></label>`
  return sec(r.label, r.h2, `<p class="sub">${esc(r.sub)}</p>
        <form class="roi" id="roi" data-plan="${PRICE.project}" onsubmit="return false">
          <div class="roi-in">
            ${field('models', r.models, 20, 0, 2000, 1)}
            ${field('hours', r.hours, 1.5, 0, 40, 0.25)}
            ${field('returned', r.returned, 40, 0, 100, 5)}
            ${field('rate', r.rate, 45, 0, 500, 1)}
          </div>
          <dl class="roi-out" aria-live="polite">
            <div><dt>${esc(r.outHours)}</dt><dd id="roi-h">–</dd></div>
            <div><dt>${esc(r.outMoney)}</dt><dd id="roi-m">–</dd></div>
            <div><dt>${esc(r.outNet)}</dt><dd id="roi-n">–</dd></div>
          </dl>
          <p class="note">${esc(r.vsPlan.replace('{plan}', String(PRICE.project)))}</p>
        </form>
        <h3 class="mini">${esc(r.assumptionsH)}</h3>
        <ul class="assume">
${r.assumptions.map((a) => `          <li>${esc(a)}</li>`).join('\n')}
        </ul>
        <p class="note">${esc(r.disclaimer)}</p>`)
}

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
      </div>
    </section>`
}

// ── Page ─────────────────────────────────────────────────────────────────────
const CSS = `${CORE_CSS}
    .outcomes { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; margin-top: 28px; }
    .outcomes div { background: var(--lc-panel); border: 1px solid var(--lc-line); border-radius: 10px; padding: 22px 24px; }
    .outcomes strong { display: block; font-size: 30px; font-weight: 700; letter-spacing: -0.02em; color: var(--lc-text); }
    .outcomes h3 { font-size: 16px; font-weight: 650; margin: 4px 0 8px; }
    .outcomes p { font-size: 15px; color: var(--lc-text-2); }
    .video { margin: 0; }
    .video video { display: block; width: 100%; height: auto; aspect-ratio: 16 / 9; border-radius: 10px; border: 1px solid var(--lc-line); background: var(--lc-panel); }
    .transcript { margin-top: 14px; font-size: 15px; color: var(--lc-text-2); max-width: 760px; }
    .transcript summary { cursor: pointer; color: var(--lc-text); }
    .transcript ol { margin: 10px 0 0 20px; display: grid; gap: 6px; }
    .st-tabs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin-bottom: 16px; }
    .st-tabs button { font: inherit; font-size: 14px; font-weight: 600; text-align: left; color: var(--lc-text-2); background: var(--lc-panel); border: 1px solid var(--lc-line); border-radius: 8px; padding: 10px 12px; cursor: pointer; min-height: 44px; }
    .st-tabs button span { display: block; font-size: 13px; font-weight: 600; color: var(--lc-text-3); }
    .st-tabs button[aria-selected="true"] { color: var(--lc-text); border-color: var(--lc-accent-text); }
    .stepper [role="tabpanel"] p { font-size: 16px; color: var(--lc-text-2); margin-bottom: 12px; max-width: 720px; }
    .stepper img { display: block; width: 100%; height: auto; border-radius: 10px; border: 1px solid var(--lc-line); background: var(--lc-panel); }
    .st-nav { display: flex; gap: 10px; margin-top: 12px; }
    .ghost { font: inherit; font-size: 15px; color: var(--lc-text); background: transparent; border: 1px solid var(--lc-line); border-radius: 8px; padding: 0 16px; min-height: 44px; cursor: pointer; }
    .roi { background: var(--lc-panel); border: 1px solid var(--lc-line); border-radius: 10px; padding: 22px 24px; display: grid; gap: 18px; }
    .roi-in { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; }
    .roi label { display: grid; gap: 6px; font-size: 14px; color: var(--lc-text-2); }
    .roi input { font: inherit; font-size: 16px; color: var(--lc-text); background: var(--lc-canvas); border: 1px solid var(--lc-line); border-radius: 8px; padding: 10px 12px; min-height: 44px; width: 100%; }
    .roi-out { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; border-top: 1px solid var(--lc-line); padding-top: 16px; }
    .roi-out dt { font-size: 14px; color: var(--lc-text-2); }
    .roi-out dd { font-size: 28px; font-weight: 700; letter-spacing: -0.02em; }
    .roi .note { margin-top: 0; }
    .mini { font-size: 16px; font-weight: 650; margin: 24px 0 8px; }
    .assume, .trust { font-size: 15px; color: var(--lc-text-2); max-width: 760px; margin-left: 20px; display: grid; gap: 8px; }
    .trust { margin-top: 24px; }
    .msg { font-size: 15px; min-height: 1.4em; color: var(--lc-text-2); }
    .msg.ok { color: var(--lc-accent-text); }
    .lead.done .form-row, .lead.done .btn { display: none; }
    .ghost:focus-visible, .st-tabs button:focus-visible, .roi input:focus-visible { outline: 2px solid var(--lc-accent-text); outline-offset: 2px; }
    @media (max-width: 700px) { .st-tabs { grid-template-columns: repeat(2, minmax(0, 1fr)); } .outcomes strong { font-size: 26px; } }
    @media (max-width: 480px) {
      table.facts, table.facts tbody, table.facts tr, table.facts tbody th, table.facts tbody td { display: block; width: auto; min-width: 0; max-width: 100%; }
      table.facts tbody th, table.facts tbody td { overflow-wrap: break-word; white-space: normal; border: 0; }
      table.facts tbody th { padding-bottom: 2px; }
      table.facts tbody td { padding-top: 2px; padding-bottom: 6px; }
      table.facts tbody tr { padding: 8px 0; }
      table.facts tbody tr + tr { border-top: 1px solid var(--lc-line); }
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
function ref(){try{return document.referrer?new URL(document.referrer).origin:'$direct'}catch(e){return'$direct'}}
var sent=window.__offerEvents=[];
function track(n,p){var q={$current_url:location.origin+location.pathname,$pathname:location.pathname,$referrer:ref(),$process_person_profile:false,$session_id:visit,visit_id:visit,surface:'offer_page',page:D.page,icp:D.icp,lang:D.lang};
  for(var k in p||{})q[k]=p[k];sent.push({event:n,properties:q});if(optedOut()||local())return;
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

export function renderRaw(o: Offer, l: Lang): string {
  const p = page(o, l), ui = COPY[l].ui
  const canonical = pageUrl(o, l)
  const hero = HERO[o]
  const app = appPath(l)
  const other = OFFERS.find((x) => x !== o)!
  const icp = o === 'delivery' ? 'contractor' : 'engineering'
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', '@id': canonical, url: canonical, name: p.title, description: p.desc, inLanguage: l, isPartOf: { '@id': `${SITE}/` }, dateModified: LASTMOD },
      { '@type': 'VideoObject', name: p.video.title, description: plain(p.video.cues.join(' ')), thumbnailUrl: `${SITE}${posterSrc(o)}`, contentUrl: `${SITE}${videoSrc(o, 'webm')}`,
        uploadDate: LASTMOD, duration: `PT${VIDEO[o].duration}S`, inLanguage: l },
      { '@type': 'FAQPage', mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: plain(a) } })) },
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
  <link rel="preload" as="image" type="image/webp" imagesrcset="${heroSet}" imagesizes="(max-width: 1120px) 100vw, 1072px" fetchpriority="high" />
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
        <p class="badge">${esc(p.kicker)}</p>
        <h1>${esc(p.h1[0])} <span>${esc(p.h1[1])}</span></h1>
        <p class="lead">${rich(p.lead, l, o)}</p>
        <div class="go">
          <a href="#early-access" class="btn" data-cta="${o}_hero">${esc(p.cta)}</a>
          <a href="${demoHref(o, l)}" class="alt" data-cta="${o}_demo">${esc(o === 'delivery' && LIVE_DEMO ? DELIVERY_LINK_LABEL[l] : p.cta2)}</a>
        </div>
        <p class="note">${esc(p.note)}</p>
        ${picture(hero, p.hero.alt, p.hero.cap)}
      </div>
    </section>

${sec(p.outcomes.label, p.outcomes.h2, `<div class="outcomes">
${p.outcomes.items.map((x) => `          <div><strong>${esc(x.n)}</strong><h3>${esc(x.h)}</h3><p>${rich(x.p, l, o)}</p></div>`).join('\n')}
        </div>`)}

${sec(p.cost.label, p.cost.h2, p.cost.ps.map((x) => `<p class="prose">${rich(x, l, o)}</p>`).join('\n        '))}

${videoSection(o, l)}

${stepsSection(o, l)}
${o === 'delivery' ? `\n${roiSection(o, l)}\n` : ''}
${sec(p.price.label, p.price.h2, `<div class="table-wrap"><table class="facts">
          <tbody>
${p.price.rows.map((r) => `            <tr><th scope="row">${esc(r[0])}</th><td><strong>${esc(r[1])}</strong></td><td>${rich(r[2], l, o)}</td></tr>`).join('\n')}
          </tbody>
        </table></div>
        <p class="after">${rich(p.price.after, l, o)}</p>`)}

${sec(p.objections.label, p.objections.h2, `<div class="faq">
${p.objections.items.map(([q, a]) => `          <div><h3>${esc(q)}</h3><p>${rich(a, l, o)}</p></div>`).join('\n')}
        </div>`)}

${sec(p.trust.label, p.trust.h2, `<ul class="trust">
${p.trust.items.map((x) => `          <li>${rich(x, l, o)}</li>`).join('\n')}
        </ul>`)}

${captureSection(o, l)}

${sec(ui.faqLabel, ui.faqTitle, `<div class="faq">
${p.faq.map(([q, a]) => `          <div><h3>${esc(q)}</h3><p>${rich(a, l, o)}</p></div>`).join('\n')}
        </div>`)}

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

    <section class="bottom">
      <div class="container">
        <h2>${esc(p.bottom[0])}</h2>
        <p>${esc(p.bottom[1])}</p>
        <a href="#early-access" class="btn" data-cta="${o}_bottom">${esc(p.cta)}</a>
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
  const m = new RegExp(`\\[([^\\]]+)\\]\\(${key}\\)`).exec(all)
  return m ? m[1].charAt(0).toUpperCase() + m[1].slice(1) : key
}

export function render(o: Offer, l: Lang): string {
  return applyChrome(renderRaw(o, l))
}

// ── sitemap.xml / llms.txt ────────────────────────────────────────────────────
export const SITEMAP_START = '  <!-- offer-landings:start (scripts/seo/generate-offer-landings.ts) -->'
export const SITEMAP_END = '  <!-- offer-landings:end -->'

export function sitemapBlock(): string {
  return OFFERS.flatMap((o) => LANGS.map((l) => `  <url>
    <loc>${pageUrl(o, l)}</loc>
    <lastmod>${LASTMOD}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>${l === 'en' ? '0.9' : '0.8'}</priority>
${LANGS.map((x) => `    <xhtml:link rel="alternate" hreflang="${x}" href="${pageUrl(o, x)}" />`).join('\n')}
    <xhtml:link rel="alternate" hreflang="x-default" href="${pageUrl(o, 'en')}" />
    <image:image><image:loc>${SITE}${HERO[o].path}</image:loc></image:image>
  </url>`)).join('\n')
}

export function updateSitemap(xml: string): string {
  const x = xml.replace(/\r\n/g, '\n')
  const a = x.indexOf(SITEMAP_START), b = x.indexOf(SITEMAP_END)
  const out = a >= 0 && b > a ? x.slice(0, a).replace(/[ \t]*$/, '') + x.slice(b + SITEMAP_END.length).replace(/^\n/, '') : x
  const block = `${SITEMAP_START}\n${sitemapBlock()}\n${SITEMAP_END}\n`
  const core = out.indexOf('  <!-- core-landings:start')
  return core >= 0 ? out.slice(0, core) + block + out.slice(core) : out.replace('</urlset>', `${block}</urlset>`)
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
