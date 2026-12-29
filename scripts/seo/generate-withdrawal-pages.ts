// ─── /withdrawal/ ×10: the online withdrawal function ────────────────────────
// Directive 2011/83/EU art. 11a (TRLGDCU art. 106 bis): who withdraws, from what
// and where the receipt goes, then a second step that confirms. No account, no
// reason asked. Works with billing off: stopping sales does not stop withdrawals.
// Copy: withdrawal/copy.ts. Paths and labels: src/lib/withdrawal/withdrawal-paths.ts.
//
// The receipt mail opens /withdrawal/#confirm=<token>. The first script of the page
// takes the token out of the address, before anything else runs, and only a click
// sends it. Nothing typed here, nor the token, goes to analytics.
//
// The address of the API is known only to the build (VITE_API_URL): vite.config.ts
// stamps it into dist/. Without it, without JavaScript or when the API does not
// answer, the page gives the mail address, which counts just the same.
//
// Usage: npx tsx scripts/seo/generate-withdrawal-pages.ts

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { opensLater } from '../../src/lib/cloud/opens-at'
import { PRICING_LANGS, type PricingLang } from '../../src/lib/pricing/pricing-paths'
import { LEGAL_CONTACT, withdrawalLabel, withdrawalPath } from '../../src/lib/withdrawal/withdrawal-paths'
import { buyOnline } from './buy-online'
import { TOKEN_CSS, withSiteHeader } from './landing-chrome'
import { replaceSitemapBlock } from './sitemap-block'
import { trackerJs } from './static-analytics'
import { WITHDRAWAL_COPY } from './withdrawal/copy'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const PUBLIC = join(ROOT, 'public')
const SITE = 'https://www.ifcvieweronline.eu'
export const LASTMOD = '2026-12-25'
/** What the legal pages say of the seller, and no more. */
export const SELLER = `IFC Viewer Online, ${SITE}, ${LEGAL_CONTACT}`
/** The API answers in a few seconds or not at all. */
const TIMEOUT_MS = 20_000

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const js = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c')
const url = (l: PricingLang) => SITE + withdrawalPath(l)
const MAIL = `<a href="mailto:${LEGAL_CONTACT}">${LEGAL_CONTACT}</a>`

const CSS = `${TOKEN_CSS}
*{box-sizing:border-box}[hidden]{display:none!important}
body{margin:0;font-family:'Geist',-apple-system,BlinkMacSystemFont,'Noto Sans',sans-serif;font-size:16px;line-height:1.6}
main{max-width:640px;margin:0 auto;padding:48px 20px 72px}
h1{font-size:32px;line-height:1.2;letter-spacing:-.02em;margin:0 0 12px;text-wrap:balance}
h2{font-size:21px;line-height:1.3;margin:0 0 10px;text-wrap:balance}
p{margin:0 0 14px;color:var(--lc-text-2)}
main a{color:var(--lc-accent-text);text-underline-offset:3px}
.box{margin:26px 0;padding:24px;border:1px solid var(--lc-line);border-radius:12px;background:var(--lc-panel)}
.f{margin:0 0 18px}.f label{display:block;font-weight:550;margin-bottom:4px}
.f input{width:100%;min-height:48px;padding:10px 12px;font:inherit;color:var(--lc-text);background:var(--lc-canvas);border:1px solid var(--lc-text-3);border-radius:8px}
.f input[aria-invalid="true"]{border-color:var(--lc-danger)}
.f small{display:block;margin-top:4px;font-size:14px;line-height:1.45;color:var(--lc-text-2)}.f .err{color:var(--lc-danger)}
.b{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:10px 20px;border:1px solid transparent;border-radius:8px;font:inherit;font-weight:600;cursor:pointer;text-decoration:none}
main .b1{background:var(--lc-accent);color:var(--lc-on-accent)}main .b2{background:none;border-color:var(--lc-line);color:var(--lc-text)}
.b[disabled]{opacity:.6;cursor:default}
:is(.b,input,main a):focus-visible{outline:2px solid var(--lc-accent-text);outline-offset:2px}h2:focus{outline:none}
.acts{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}
dl{margin:0 0 14px;display:grid;gap:10px}dt{font-size:14px;color:var(--lc-text-2)}dd{margin:0;overflow-wrap:anywhere}
.model p{margin:0 0 10px}.fine{font-size:14px}
@media (max-width:480px){main{padding-top:32px}h1{font-size:27px}.box{padding:18px 16px}.acts .b{width:100%}}`

/** First in the page: the token leaves the address before any other script. */
export const TAKE_TOKEN = `(function(){function take(){var m=/^#confirm=(.+)$/.exec(location.hash);if(!m)return;
var t=m[1];try{t=decodeURIComponent(t)}catch(e){}
try{history.replaceState(null,'',location.pathname+location.search)}catch(e){location.hash=''}
window.__withdrawal=t;if(window.__withdrawalOpen)window.__withdrawalOpen()}
take();addEventListener('hashchange',take)})()`

const script = (l: PricingLang): string => {
  const c = WITHDRAWAL_COPY[l]
  const T = { name: c.name, email: c.email, ref: c.ref, blank: c.blank, sending: c.sending, confirm: c.confirm, doneP: c.doneP, subject: c.subject, failH: c.failH, failP: c.failP, maybeH: c.maybeH, maybeP: c.maybeP, errName: c.errName, errEmail: c.errEmail }
  // The mail links here whatever its language: on this page, that part follows the browser's.
  const links = l === 'en' ? Object.fromEntries(PRICING_LANGS.map((x) => [x, WITHDRAWAL_COPY[x].link])) : { [l]: c.link }
  return `(function(){
var LANG='${l}',T=${js(T)},LINKS=${js(links)},TO='${LEGAL_CONTACT}';
var $=function(id){return document.getElementById(id)},form=$('w-form'),API=form.dataset.api,all=['w-form','w-review','w-done','w-fail','w-link','w-link-done'];
function show(id){all.forEach(function(x){$(x).hidden=x!==id});var h=$(id).querySelector('h2');if(h)h.focus()}
// Rejects with the status when the API said no, 0 when it was never asked, nothing when there is no telling.
function post(path,body){return new Promise(function(ok,no){if(!API){no(0);return}var c=window.AbortController?new AbortController():null,t=setTimeout(function(){if(c)c.abort();no()},${TIMEOUT_MS});
fetch(API+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:c?c.signal:undefined})
.then(function(r){return r.json().then(function(d){clearTimeout(t);r.ok?ok(d):no(r.status<500||(d&&d.error&&d.error.code==='service_disabled')?r.status:undefined)})}).catch(function(){clearTimeout(t);no()})})}
var name=$('w-name'),email=$('w-email'),ref=$('w-ref');
function v(x){return x.value.replace(/\\s+/g,' ').trim()}
function bad(x,msg){var e=$(x.id+'-err');e.textContent=msg||'';e.hidden=!msg;if(msg)x.setAttribute('aria-invalid','true');else x.removeAttribute('aria-invalid');return!!msg}
form.addEventListener('submit',function(e){e.preventDefault();
var b=bad(email,/^[^\\s@<>,;:"]+@[^\\s@<>,;:"]+\\.[^\\s@<>,;:".]+$/.test(v(email))?'':T.errEmail),a=bad(name,v(name)?'':T.errName);
if(a||b){(a?name:email).focus();return}
$('r-name').textContent=v(name);$('r-email').textContent=v(email);$('r-ref').textContent=v(ref)||T.blank;show('w-review')});
$('w-back').addEventListener('click',function(){show('w-form');name.focus()});
// unsure: one try had no answer; a later refusal does not say that that one did not arrive.
var go=$('w-confirm'),busy=false,unsure=false;
function send(){if(busy)return;busy=true;go.disabled=true;go.textContent=T.sending;
var b={name:v(name),email:v(email),lang:LANG};if(v(ref))b.reference=v(ref);
post('/withdrawal',b).then(function(d){if(!d||!d.received)throw undefined;var at=new Date(d.receivedAt||Date.now()),s;
try{s=at.toLocaleString(LANG+'-u-ca-gregory',{dateStyle:'long',timeStyle:'short'})}catch(e){s=at.toISOString()}
$('w-done-p').textContent=T.doneP.replace('{date}',function(){return s}).replace('{email}',function(){return b.email});show('w-done')})
.catch(function(why){if(why===400){show('w-form');bad(email,T.errEmail);email.focus();return}
if(why===undefined)unsure=true;$('w-fail-h').textContent=unsure?T.maybeH:T.failH;$('w-fail-p').textContent=unsure?T.maybeP:T.failP;
$('w-mail').href='mailto:'+TO+'?subject='+encodeURIComponent(T.subject)+'&body='+encodeURIComponent([T.subject,T.name+': '+b.name,T.email+': '+b.email,T.ref+': '+(b.reference||T.blank)].join('\\n'));show('w-fail')})
.then(function(){busy=false;go.disabled=false;go.textContent=T.confirm})}
go.addEventListener('click',send);$('w-retry').addEventListener('click',function(){show('w-review');send()});
var L=LINKS[LANG],ll=LANG,k=$('l-go'),used=false;
(navigator.languages||[navigator.language]).some(function(x){x=String(x).slice(0,2);if(LINKS[x]){L=LINKS[x];ll=x;return true}return false});
function link(){used=false;$('w-link').lang=$('w-link-done').lang=ll;$('l-h').textContent=L.h;$('l-p').textContent=L.p;$('l-to').hidden=true;k.textContent=L.btn;k.disabled=false;show('w-link')}
function end(h,p){$('l-done-h').textContent=h;$('l-done-p').textContent=p}
k.addEventListener('click',function(){if(used)return;used=true;k.disabled=true;k.textContent=L.sending;
post('/withdrawal/confirm',{token:window.__withdrawal}).then(function(d){var yes=!!d&&d.confirmed===true;window.__withdrawal=null;end(yes?L.okH:L.noH,yes?L.okP:L.noP);$('l-mail').hidden=yes;show('w-link-done')})
.catch(function(why){var m=why===undefined;link();$('l-h').textContent=m?L.maybeH:L.failH;$('l-p').textContent=m?L.maybeP:L.failP;$('l-to').hidden=false})});
window.__withdrawalOpen=link;if(window.__withdrawal)link();
})();`
}

export function render(l: PricingLang): string {
  const c = WITHDRAWAL_COPY[l], k = c.link, canonical = url(l), label = withdrawalLabel(l)
  const field = (id: string, name: string, title: string, hint: string, attrs: string) => `<div class="f"><label for="w-${id}">${esc(title)}</label>
        <input id="w-${id}" name="${name}" aria-describedby="${hint ? `w-${id}-hint ` : ''}w-${id}-err" ${attrs}>
        ${hint ? `<small id="w-${id}-hint">${esc(hint)}</small>` : ''}<small class="err" id="w-${id}-err" hidden></small></div>`
  const [formIntro, formTo, ...formRest] = c.form
  return withSiteHeader(`<!doctype html>
<html lang="${l}">
<head>
  <meta charset="UTF-8" />
  <script>${TAKE_TOKEN}</script>
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(c.title)}</title>
  <meta name="description" content="${esc(c.desc)}" />
  <meta name="referrer" content="strict-origin-when-cross-origin" />
  <link rel="canonical" href="${canonical}" />
${PRICING_LANGS.map((x) => `  <link rel="alternate" hreflang="${x}" href="${url(x)}" />`).join('\n')}
  <link rel="alternate" hreflang="x-default" href="${url('en')}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${canonical}" />
  <meta property="og:title" content="${esc(c.title)}" />
  <meta property="og:description" content="${esc(c.desc)}" />
  <meta property="og:image" content="${SITE}/og-image.png" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="icon" href="/favicon.ico" sizes="48x48" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="stylesheet" href="/fonts.css" />
  <style>${CSS}</style>
</head>
<body>
  <header></header>
  <main>
    <h1>${esc(c.h1)}</h1>
    <p>${esc(c.lead)}</p>
    <p>${esc(c.mailToo)} ${MAIL}</p>
    <noscript><p><strong>${esc(c.nojs)}</strong></p></noscript>

    <form class="box" id="w-form" data-api="" action="mailto:${LEGAL_CONTACT}?subject=${encodeURIComponent(c.subject)}" method="post" enctype="text/plain" novalidate>
      ${field('name', 'name', c.name, '', 'type="text" autocomplete="name" maxlength="500" required')}
      ${field('email', 'email', c.email, c.emailHint, 'type="email" autocomplete="email" maxlength="320" required')}
      ${field('ref', 'reference', c.ref, c.refHint, 'type="text" autocomplete="off" maxlength="500"')}
      <button class="b b1" type="submit">${esc(label)}</button>
      <p class="fine" style="margin:14px 0 0">${esc(c.data)} <a href="/privacy/">${esc(c.privacy)}</a></p>
    </form>

    <section class="box" id="w-review" aria-labelledby="w-review-h" hidden>
      <h2 id="w-review-h" tabindex="-1">${esc(c.reviewH)}</h2>
      <p>${esc(c.reviewP)}</p>
      <dl><div><dt>${esc(c.name)}</dt><dd id="r-name"></dd></div><div><dt>${esc(c.email)}</dt><dd id="r-email"></dd></div><div><dt>${esc(c.ref)}</dt><dd id="r-ref"></dd></div></dl>
      <div class="acts"><button class="b b1" type="button" id="w-confirm">${esc(c.confirm)}</button><button class="b b2" type="button" id="w-back">${esc(c.back)}</button></div>
    </section>

    <section class="box" id="w-done" aria-labelledby="w-done-h" hidden>
      <h2 id="w-done-h" tabindex="-1">${esc(c.doneH)}</h2>
      <p id="w-done-p"></p>
      <p>${esc(c.doneNext)} ${MAIL}</p>
    </section>

    <section class="box" id="w-fail" aria-labelledby="w-fail-h" hidden>
      <h2 id="w-fail-h" tabindex="-1">${esc(c.failH)}</h2>
      <p><span id="w-fail-p">${esc(c.failP)}</span> ${MAIL}</p>
      <div class="acts"><a class="b b1" id="w-mail" href="mailto:${LEGAL_CONTACT}">${esc(c.write)}</a><button class="b b2" type="button" id="w-retry">${esc(c.retry)}</button></div>
    </section>

    <section class="box" id="w-link" aria-labelledby="l-h" hidden>
      <h2 id="l-h" tabindex="-1">${esc(k.h)}</h2>
      <p id="l-p">${esc(k.p)}</p>
      <p id="l-to" hidden>${MAIL}</p>
      <div class="acts"><button class="b b1" type="button" id="l-go">${esc(k.btn)}</button></div>
    </section>
    <section class="box" id="w-link-done" aria-labelledby="l-done-h" hidden>
      <h2 id="l-done-h" tabindex="-1">${esc(k.okH)}</h2>
      <p id="l-done-p"></p>
      <p id="l-mail">${MAIL}</p>
    </section>

    <section class="model" aria-labelledby="w-model-h">
      <h2 id="w-model-h">${esc(c.formH)}</h2>
      <p>${esc(formIntro)}</p>
      <p>${esc(formTo.replace('{seller}', SELLER))}</p>
      ${formRest.map((x) => `<p>${esc(x)}</p>`).join('\n      ')}
    </section>
  </main>
  <footer></footer>
  <script>${script(l)}</script>
  <script>(function(){var LANG='${l}';${trackerJs('withdrawal_page')}
track('$pageview')})()</script>
</body>
</html>
`)
}

const apiBase = (api: string | undefined): string | null => {
  const base = (api ?? '').trim().replace(/\/+$/, '')
  return /^https?:\/\/[^\s"<>]+$/.test(base) ? base : null
}

/** Build time: where the API is. Returns how many pages were stamped. */
export function stampWithdrawalApi(dist: string, api: string | undefined): number {
  const base = apiBase(api)
  if (!base) return 0
  let n = 0
  for (const l of PRICING_LANGS) {
    const f = join(dist, withdrawalPath(l), 'index.html')
    if (!existsSync(f)) continue
    writeFileSync(f, readFileSync(f, 'utf8').replace(/data-api="[^"]*"/, () => `data-api="${base}"`))
    n++
  }
  return n
}

/** Selling without a working withdrawal function is not allowed: such a build stops here. */
export function requireWithdrawalApi(env: Record<string, unknown>): void {
  const on = buyOnline({ VITE_BILLING_ENABLED: String(env.VITE_BILLING_ENABLED ?? '') })
  if ((on || opensLater(env.VITE_BILLING_ENABLED)) && !apiBase(env.VITE_API_URL as string | undefined)) {
    throw new Error('VITE_BILLING_ENABLED is on, or opens by itself, and VITE_API_URL is missing or is not an http(s) address: /withdrawal/ could not send anything. Set VITE_API_URL, or build with billing off.')
  }
}

export function sitemapBlock(): string {
  const alt = [...PRICING_LANGS.map((x) => `    <xhtml:link rel="alternate" hreflang="${x}" href="${url(x)}" />`), `    <xhtml:link rel="alternate" hreflang="x-default" href="${url('en')}" />`].join('\n')
  return `  <!-- withdrawal-pages:start (scripts/seo/generate-withdrawal-pages.ts) -->
${PRICING_LANGS.map((l) => `  <url>
    <loc>${url(l)}</loc>
    <lastmod>${LASTMOD}</lastmod>
    <changefreq>yearly</changefreq>
    <priority>0.3</priority>
${alt}
  </url>`).join('\n')}
  <!-- withdrawal-pages:end -->
`
}

export function main(): void {
  for (const l of PRICING_LANGS) {
    const out = join(PUBLIC, withdrawalPath(l), 'index.html')
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, render(l))
  }
  const sm = join(PUBLIC, 'sitemap.xml')
  writeFileSync(sm, replaceSitemapBlock(readFileSync(sm, 'utf8').replace(/\r\n/g, '\n'), 'withdrawal-pages', sitemapBlock(), { after: 'founder-pages' }))
  console.log(`withdrawal-pages: ${PRICING_LANGS.length} pages`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
