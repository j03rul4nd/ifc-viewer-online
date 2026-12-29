// The page for an address that does not exist, and the list its search reads.
//
// Pages serves the closest 404.html going up the folders, so /es/404.html
// answers for everything under /es/. The one at the root speaks English until
// its script picks the language the visitor uses on the site or in the browser.
import { LANGS, addressOf } from './routes.mjs'

export const COPY = {
  en: {
    title: 'Page not found',
    body: 'There is no page at this address. It may have moved, or the link may be incomplete.',
    open: 'Open an IFC file', search: 'Search the site', hint: 'For example: duplicate GUID',
    near: 'Pages that may help', found: 'Results', none: 'Nothing found. Try another word.',
    blog: 'Blog', fix: 'How to fix IFC errors', help: 'Help',
  },
  es: {
    title: 'Página no encontrada',
    body: 'No hay ninguna página en esta dirección. Puede que haya cambiado de sitio o que el enlace esté incompleto.',
    open: 'Abrir un archivo IFC', search: 'Buscar en el sitio', hint: 'Por ejemplo: GUID duplicado',
    near: 'Páginas que pueden ayudarte', found: 'Resultados', none: 'No hay resultados. Prueba con otra palabra.',
    blog: 'Blog', fix: 'Cómo corregir errores IFC', help: 'Ayuda',
  },
  de: {
    title: 'Seite nicht gefunden',
    body: 'Unter dieser Adresse gibt es keine Seite. Vielleicht wurde sie verschoben, oder der Link ist unvollständig.',
    open: 'IFC-Datei öffnen', search: 'Website durchsuchen', hint: 'Zum Beispiel: doppelte GUID',
    near: 'Seiten, die helfen könnten', found: 'Ergebnisse', none: 'Nichts gefunden. Versuchen Sie ein anderes Wort.',
    blog: 'Blog', fix: 'IFC-Fehler beheben', help: 'Hilfe',
  },
  fr: {
    title: 'Page introuvable',
    body: 'Il n’y a pas de page à cette adresse. Elle a peut-être été déplacée, ou le lien est incomplet.',
    open: 'Ouvrir un fichier IFC', search: 'Rechercher sur le site', hint: 'Par exemple : GUID en double',
    near: 'Pages qui peuvent vous aider', found: 'Résultats', none: 'Aucun résultat. Essayez un autre mot.',
    blog: 'Blog', fix: 'Corriger les erreurs IFC', help: 'Aide',
  },
  it: {
    title: 'Pagina non trovata',
    body: 'A questo indirizzo non c’è nessuna pagina. Potrebbe essere stata spostata, oppure il link è incompleto.',
    open: 'Apri un file IFC', search: 'Cerca nel sito', hint: 'Per esempio: GUID duplicato',
    near: 'Pagine che possono aiutarti', found: 'Risultati', none: 'Nessun risultato. Prova con un’altra parola.',
    blog: 'Blog', fix: 'Correggere gli errori IFC', help: 'Aiuto',
  },
  pt: {
    title: 'Página não encontrada',
    body: 'Não existe nenhuma página neste endereço. Pode ter mudado de sítio ou a ligação pode estar incompleta.',
    open: 'Abrir um ficheiro IFC', search: 'Pesquisar no site', hint: 'Por exemplo: GUID duplicado',
    near: 'Páginas que podem ajudar', found: 'Resultados', none: 'Sem resultados. Tente outra palavra.',
    blog: 'Blog', fix: 'Como corrigir erros IFC', help: 'Ajuda',
  },
  ca: {
    title: 'Pàgina no trobada',
    body: 'No hi ha cap pàgina en aquesta adreça. Potser ha canviat de lloc o l’enllaç és incomplet.',
    open: 'Obre un fitxer IFC', search: 'Cerca al lloc web', hint: 'Per exemple: GUID duplicat',
    near: 'Pàgines que et poden ajudar', found: 'Resultats', none: 'Cap resultat. Prova amb una altra paraula.',
    blog: 'Blog', fix: 'Com corregir errors IFC', help: 'Ajuda',
  },
  ja: {
    title: 'ページが見つかりません',
    body: 'このアドレスにページはありません。移動したか、リンクが途中で切れている可能性があります。',
    open: 'IFCファイルを開く', search: 'サイト内を検索', hint: '例：GUID',
    near: '参考になりそうなページ', found: '検索結果', none: '見つかりませんでした。別の言葉でお試しください。',
    blog: 'ブログ', fix: 'IFCエラーの修正方法', help: 'ヘルプ',
  },
  zh: {
    title: '找不到页面',
    body: '这个地址没有对应的页面。页面可能已移动，或者链接不完整。',
    open: '打开 IFC 文件', search: '搜索本站', hint: '例如：GUID',
    near: '可能有帮助的页面', found: '搜索结果', none: '没有找到结果，请换个词试试。',
    blog: '博客', fix: '如何修复 IFC 错误', help: '帮助',
  },
  th: {
    title: 'ไม่พบหน้านี้',
    body: 'ไม่มีหน้าเว็บตามที่อยู่นี้ หน้าอาจถูกย้าย หรือลิงก์อาจไม่สมบูรณ์',
    open: 'เปิดไฟล์ IFC', search: 'ค้นหาในเว็บไซต์', hint: 'เช่น GUID',
    near: 'หน้าที่อาจช่วยคุณได้', found: 'ผลการค้นหา', none: 'ไม่พบผลลัพธ์ ลองใช้คำอื่น',
    blog: 'บล็อก', fix: 'วิธีแก้ข้อผิดพลาด IFC', help: 'ช่วยเหลือ',
  },
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const home = (l) => (l === 'en' ? '/' : `/${l}/`)

/**
 * The query parameters the app reads on any address when it starts.
 * `go` and `guest` belong to /billing: a payment link with the path mistyped still opens the app.
 * pages-routes.test.ts reads them out of src/ and fails when one is missing here.
 */
export const APP_PARAMS = [
  'accent', 'analysis', 'analytics', 'anchor', 'asbuilt', 'autoframe', 'bg', 'billing', 'bimo3d', 'by', 'camera',
  'compare', 'controls', 'demo', 'drawings', 'embed', 'expect', 'explore', 'file', 'fill', 'find', 'finish',
  'flood', 'frag', 'go', 'governor', 'grid', 'guest', 'hide', 'home', 'interior', 'internal', 'invite', 'isolate',
  'lang', 'layers', 'levels', 'lite', 'look', 'map', 'mapshare', 'model', 'moon', 'mountains', 'name', 'only',
  'openness', 'origin', 'panel', 'panels', 'preview', 'profile', 'rail', 'rails', 'ref', 'rule', 'scan', 'scene',
  'section', 'select', 'set', 'shared', 'sidebar', 'site', 'solar', 'split', 'src', 'stats', 'steel', 'theme',
  'tiles', 'together', 'toolbar', 'tools', 'tour', 'tree',
  'turntable', 'twin', 'ui', 'url', 'validate', 'view', 'wheel',
]

/**
 * Where an address without a page must go anyway, or null. The app used to open
 * on any path, and it still builds share links on the path it is at, so there
 * are links such as /old-page#report=… and /viewer?model=…. One parameter of the
 * app is enough, and the whole query goes along. The hash never reaches the
 * server: only the page can forward it.
 * Written into the page as it is: keep it self-contained.
 */
export function forwardTo(loc, params) {
  const q = new URLSearchParams(loc.search)
  const asks = params.some((k) => q.has(k)) || /^#(?:r|tour)=|[#&](?:report|scene)=/.test(loc.hash)
  if (!asks) return null
  const lang = /^\/(es|de|fr|pt|it|ca|zh|ja|th)\//.exec(loc.pathname)
  return (lang ? `/${lang[1]}/` : '/') + loc.search + loc.hash
}

/** The pages of `list` ([title, path] pairs) that match, best first. Also written into the page. */
export function rank(list, text, every) {
  const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const words = plain(text).split(/[^\p{L}\p{M}\p{N}]+/u).filter((w) => w.length > 2 || /[^\x00-\x7f]/.test(w) || (every && w))
  if (!words.length) return []
  return list
    .map(([title, path]) => {
      const hay = plain(`${title} ${path}`)
      return { title, path, hits: words.filter((w) => hay.includes(w)).length }
    })
    .filter((p) => (every ? p.hits === words.length : p.hits > 0))
    .sort((a, b) => b.hits - a.hits || a.path.length - b.path.length)
    .slice(0, 6)
}

function script(langs) {
  return `(function(){
var to=(${forwardTo.toString()})(location,${JSON.stringify(APP_PARAMS)});
if(to){location.replace(to);return}
var rank=${rank.toString()};
var copy=${JSON.stringify(Object.fromEntries(langs.map((l) => [l, COPY[l]]))).replace(/</g, '\\u003c')};
var lang=document.documentElement.lang,d=document,$=function(i){return d.getElementById(i)};
if(Object.keys(copy).length>1){
var asked=[];try{asked.push(localStorage.getItem('ifc-locale'))}catch(e){}
asked=asked.concat(navigator.languages||[navigator.language]);
for(var i=0;i<asked.length;i++){var c=String(asked[i]||'').split('-')[0].toLowerCase();if(copy[c]){lang=c;break}}
}
var t=copy[lang],root=lang==='en'?'/':'/'+lang+'/';
d.documentElement.lang=lang;d.title=t.title+' — IFC Viewer Online';
d.querySelectorAll('[data-t]').forEach(function(e){e.textContent=t[e.dataset.t]});
d.querySelectorAll('[data-to]').forEach(function(e){e.href=root+e.dataset.to});
$('q').placeholder=t.hint;$('f').hidden=false;
var list=null;
function load(){return list||(list=fetch('/search-index/'+lang+'.json').then(function(r){if(!r.ok)throw 0;return r.json()}).catch(function(){list=null;return[]}))}
function show(pages,head,empty){
var ul=$('l');ul.textContent='';
pages.forEach(function(p){var li=d.createElement('li'),a=d.createElement('a');a.href=p.path;a.textContent=p.title;li.appendChild(a);ul.appendChild(li)});
$('h').textContent=pages.length?head:empty}
var asks=location.pathname.replace(/\\.\\w+$/,'').replace(/^\\/(es|de|fr|pt|it|ca|zh|ja|th)\\//,'/');
try{asks=decodeURIComponent(asks)}catch(e){}
function near(){return load().then(function(l){show(rank(l,asks,false),t.near,'')})}
var turn=0;
$('q').addEventListener('input',function(){var v=this.value.trim(),n=++turn;
(v?load().then(function(l){if(n===turn)show(rank(l,v,true),t.found,t.none)}):near())});
$('f').addEventListener('submit',function(e){e.preventDefault();var a=$('l').querySelector('a');if(a&&$('q').value.trim())location.href=a.href});
near();
})()`
}

export function notFoundPage(lang) {
  const t = COPY[lang]
  const to = home(lang)
  const langs = lang === 'en' ? ['en', ...LANGS] : [lang]
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, follow">
<title>${esc(t.title)} — IFC Viewer Online</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/fonts.css">
<script>(function(){var m;try{m=localStorage.getItem('lp-theme')||localStorage.getItem('ifc-theme')}catch(e){}
if(m!=='light'&&m!=='dark')m=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.dataset.theme=m})()</script>
<style>
:root{--bg:#F1F0ED;--surface:#FFFFFF;--border:#DEDDD8;--control:#8A8984;--text:#1C1B16;--dim:#4E4D48;--accent:#00696A;--link:#00696A;color-scheme:light}
[data-theme=dark]{--bg:#100F0C;--surface:#181714;--border:#2B2A26;--control:#706E68;--text:#ECEBE7;--dim:#A09E98;--accent:#0A8481;--link:#55CAC3;color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;background:var(--bg);color:var(--text);font:16px/1.55 Geist,system-ui,sans-serif}
header,main{max-width:640px;margin:0 auto;padding:20px}
header a{color:var(--text);font-weight:600;text-decoration:none;display:inline-flex;align-items:center;gap:8px;padding:10px 0}
main{padding-top:6vh}
h1{font-size:clamp(28px,6vw,40px);line-height:1.15;margin:0 0 12px;letter-spacing:-.02em}
p{margin:0 0 24px;color:var(--dim)}
a{color:var(--link)}
:focus-visible{outline:2px solid var(--link);outline-offset:2px}
.open{display:inline-flex;align-items:center;min-height:48px;padding:0 20px;border-radius:8px;background:var(--accent);color:#fff;font-weight:600;text-decoration:none}
form{margin:32px 0 0}
label{display:block;font-weight:600;margin-bottom:8px}
input{width:100%;min-height:48px;padding:0 14px;border:1px solid var(--control);border-radius:8px;background:var(--surface);color:var(--text);font:inherit}
h2{font-size:16px;margin:24px 0 4px}
h2:empty{display:none}
ul{list-style:none;margin:0;padding:0}
#l a{display:block;padding:12px 0;border-bottom:1px solid var(--border)}
nav{display:flex;flex-wrap:wrap;gap:4px 24px;margin-top:28px}
nav a{padding:10px 0}
</style>
</head>
<body>
<header><a href="${to}" data-to=""><img src="/brand/mark-72.webp" width="24" height="24" alt=""><span>IFC Viewer Online</span></a></header>
<main>
<h1 data-t="title">${esc(t.title)}</h1>
<p data-t="body">${esc(t.body)}</p>
<a class="open" href="${to}" data-to="" data-t="open">${esc(t.open)}</a>
<form id="f" role="search" hidden>
<label for="q" data-t="search">${esc(t.search)}</label>
<input id="q" type="search" autocomplete="off" placeholder="${esc(t.hint)}">
</form>
<h2 id="h" aria-live="polite"></h2>
<ul id="l"></ul>
<nav>
<a href="${to}blog/" data-to="blog/" data-t="blog">${esc(t.blog)}</a>
<a href="${to}fix/" data-to="fix/" data-t="fix">${esc(t.fix)}</a>
<a href="${to}help/" data-to="help/" data-t="help">${esc(t.help)}</a>
</nav>
</main>
<script>${script(langs)}</script>
</body>
</html>
`
}

const decode = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')

/** One entry of the search list, or null for a page that search engines must not list either. */
export function indexEntry(file, html) {
  const title = /<title>([^<]+)<\/title>/.exec(html)?.[1]
  if (!title || /<meta name="robots" content="noindex/.test(html)) return null
  const path = addressOf(file)
  const lang = /^\/(es|de|fr|pt|it|ca|zh|ja|th)\//.exec(path)?.[1] ?? 'en'
  return { lang, entry: [decode(title).replace(/\s*[|·—–-]\s*IFC Viewer Online$/, '').trim(), path] }
}
