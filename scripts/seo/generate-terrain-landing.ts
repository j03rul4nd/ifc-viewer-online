// ─── generate-terrain-landing ─────────────────────────────────────────────────
// One page × ten languages, written as static pages into public/: an IFC model
// on 3D mountain terrain, in the map's Presentation look (leaf-card trees,
// flowering undergrowth, meadows, rock on steep faces, haze on far ridges).
//
//   /ifc-on-3d-terrain/   (+ 9 languages, slugs in src/lib/terrain-landing-paths.ts)
//
// Same build as the solution pages: copy in terrain-landing/copy-<lang>.ts,
// captures and credits in pages.ts, the core landings' CSS, and the shared
// header and colour tokens from landing-chrome.ts, so the files on disk are final.
// Three page parts of its own: a before/after slider (Simple vs Presentation),
// a gallery, and the live scene behind a click (nothing loads until then).
//
// Usage:
//   npx tsx scripts/seo/generate-terrain-landing.ts [--rights]
//
// --rights rewrites this page's .jpg captures with their rights metadata
// (IPTC + XMP: OpenStreetMap, IGN, KIT). Run it once after new captures.

import { BOT_JS, PAGE_PROPS_JS } from './static-analytics'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { applyChrome } from './landing-chrome'
import { withRights } from './image-metadata'
import { CSS as CORE_CSS } from './generate-core-landings'
import {
  COMPARE, GALLERY, HERO, IMAGE_COPYRIGHT, IMAGE_CREDIT, IMAGE_DIR, LANGS, LASTMOD, LIVE_QUERY, OG, OSM, SITE, SLUGS, type Shot,
} from './terrain-landing/pages'
import type { Lang, TerrainCopy } from './terrain-landing/types'
import { COPY } from './terrain-landing/copy'
import { CITIES, CITY_SHOTS, type CityShot } from './terrain-landing/cities'

export { COPY }

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const PUBLIC = join(ROOT, 'public')
const OG_LOCALE: Record<Lang, string> = { en: 'en_US', es: 'es_ES', de: 'de_DE', fr: 'fr_FR', pt: 'pt_PT', it: 'it_IT', ca: 'ca_ES', zh: 'zh_CN', ja: 'ja_JP', th: 'th_TH' }

const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const json = (v: unknown) => JSON.stringify(v, null, 2).replace(/</g, '\\u003c')
const pre = (l: Lang) => (l === 'en' ? '' : `/${l}`)
const appPath = (l: Lang) => (l === 'en' ? '/' : `/${l}/`)

export const pagePath = (l: Lang): string => `/${SLUGS[l]}/`
export const pageUrl = (l: Lang): string => `${SITE}${pagePath(l)}`
/** The live scene, in the page's language. */
export const liveHref = (l: Lang): string => `${appPath(l)}${LIVE_QUERY}`
/**
 * The scene as a funnel link: utm_source/utm_medium are among the values the
 * viewer's analytics keep (analytics-url.ts), so the viewer's pageview, then
 * map_mode_enabled and map_detail_changed, can be tied back to this page.
 */
export const sceneHref = (l: Lang, medium: 'hero' | 'embed' | 'fullscreen' | 'bottom'): string =>
  `${liveHref(l)}&utm_source=terrain_page&utm_medium=${medium}`
const imgPath = (s: Shot) => `/${IMAGE_DIR}${s.file}.jpg`
export const imgUrl = (s: Shot) => `${SITE}${imgPath(s)}`
const srcset = (s: Shot) => s.webp.map((w) => `/${IMAGE_DIR}${s.file}-${w}.webp ${w}w`).join(', ')

/** Where a [text](key) link goes, in the page's language. */
export function linkTarget(key: string, l: Lang): string | null {
  switch (key) {
    case 'viewer': return appPath(l)
    case 'live': return sceneHref(l, 'fullscreen')
    case 'georef': return `${pre(l)}/blog/ifc-coordinates-georeferencing/`
    default: return null
  }
}

const LINK = /\[([^\]]+)\]\(([a-zA-Z]+)\)/g
function rich(t: string, l: Lang): string {
  return esc(t).replace(LINK, (_m, text: string, key: string) => {
    const href = linkTarget(key, l)
    if (!href) throw new Error(`unknown link key "${key}" in ${l}: ${t.slice(0, 60)}`)
    return `<a href="${esc(href)}"${key === 'live' ? ' data-cta="terrain_fullscreen"' : ''}>${text}</a>`
  })
}
export const plain = (t: string) => t.replace(LINK, '$1')

const SIZES = '(max-width: 1120px) 100vw, 1072px'

function picture(s: Shot, alt: string, cap: string | null, opts: { hero?: boolean; sizes?: string } = {}): string {
  const img = `<picture>
            <source type="image/webp" srcset="${srcset(s)}" sizes="${opts.sizes ?? SIZES}" />
            <img src="${imgPath(s)}" width="${s.width}" height="${s.height}" alt="${esc(alt)}" ${opts.hero ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'} />
          </picture>`
  return `<figure class="shot">
          <a href="${imgPath(s)}">${img}</a>${cap ? `\n          <figcaption>${esc(cap)}</figcaption>` : ''}
        </figure>`
}

function head2(label: string, h2: string, sub?: string): string {
  return `<p class="label">${esc(label)}</p>
        <h2>${esc(h2)}</h2>${sub ? `\n        <p class="sub">${esc(sub)}</p>` : ''}`
}

/** Before/after: the Presentation picture over the Simple one, cut by a handle. Works without script as two stacked pictures. */
function compare(p: TerrainCopy): string {
  const [a, b] = COMPARE
  const c = p.compare
  const img = (s: Shot, alt: string) => `<picture>
              <source type="image/webp" srcset="${srcset(s)}" sizes="${SIZES}" />
              <img src="${imgPath(s)}" width="${s.width}" height="${s.height}" alt="${esc(alt)}" loading="lazy" decoding="async" draggable="false" />
            </picture>`
  return `    <section class="section" id="compare">
      <div class="container">
        ${head2(c.label, c.h2, c.sub)}
        <div class="ba" data-ba style="--x: 50%">
          <div class="ba-a">${img(a, c.alt[0])}
            <span class="ba-tag ba-tag-a">${esc(c.before)}</span>
          </div>
          <div class="ba-b" aria-hidden="false">${img(b, c.alt[1])}
            <span class="ba-tag ba-tag-b">${esc(c.after)}</span>
          </div>
          <span class="ba-line" aria-hidden="true"><span class="ba-knob"></span></span>
          <input class="ba-range" type="range" min="0" max="100" value="50" aria-label="${esc(c.range)}" />
        </div>
      </div>
    </section>`
}

// Funnel events, cookieless, the same way as the offer pages: PostHog EU,
// no person profile, one random id per page view, nothing sent from localhost
// or when the visitor opted out (GPC / DNT / the site's own switch).
// landing_viewed → cta_clicked {cta} / compare_slider_used / live_scene_loaded.
const TRACK_JS = `
    var PH_KEY='phc_mAs9WpD6z8RTQbqR8ZVvqbxhF8QUz59Yz4ZmDRjByXwr',PH_HOST='https://eu.i.posthog.com';
    var visit=(Date.now().toString(16)+Math.random().toString(16).slice(2)).slice(0,32);
    var h=location.hostname,LOCAL=h==='localhost'||h==='127.0.0.1'||h==='[::1]'||h==='0.0.0.0'||/[.]local(host)?$/.test(h);
    function optedOut(){try{var s=localStorage.getItem('ifc-analytics-optout:v1');if(s==='1')return true;if(s==='0')return false}catch(e){}
      if(navigator.globalPrivacyControl===true)return true;var d=navigator.doNotTrack||window.doNotTrack;return d==='1'||d==='yes'}
    ${BOT_JS}
    function ref(){try{return document.referrer?new URL(document.referrer).origin:'$direct'}catch(e){return'$direct'}}
    var sent=window.__terrainEvents=[];
    function track(n,p){var q={${PAGE_PROPS_JS},$referrer:ref(),$process_person_profile:false,$session_id:visit,visit_id:visit,surface:'terrain_page',lang:document.documentElement.lang};
      for(var k in p||{})q[k]=p[k];sent.push({event:n,properties:q});if(optedOut()||LOCAL||bot())return;
      try{fetch(PH_HOST+'/i/v0/e/',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({api_key:PH_KEY,event:n,distinct_id:visit,properties:q})}).catch(function(){})}catch(e){}}
    track('$pageview');track('landing_viewed',{});
    document.querySelectorAll('[data-cta]').forEach(function(a){a.addEventListener('click',function(){track('cta_clicked',{cta:a.getAttribute('data-cta')})})});
`

const BA_JS = `<script>
  (function () {${TRACK_JS}
    document.querySelectorAll('[data-ba]').forEach(function (el) {
      el.classList.add('ba-on');
      var r = el.querySelector('.ba-range');
      var used = false;
      var set = function (v) { el.style.setProperty('--x', v + '%'); if (!used) { used = true; track('compare_slider_used', {}); } };
      r.addEventListener('input', function () { set(r.value); });
      var drag = function (e) {
        var b = el.getBoundingClientRect();
        var v = Math.max(0, Math.min(100, ((e.clientX - b.left) / b.width) * 100));
        r.value = String(Math.round(v)); set(v);
      };
      el.addEventListener('pointerdown', function (e) { if (e.target === r) return; el.setPointerCapture(e.pointerId); drag(e); el.onpointermove = drag; });
      el.addEventListener('pointerup', function () { el.onpointermove = null; });
    });
    document.querySelectorAll('[data-live]').forEach(function (box) {
      var btn = box.querySelector('button');
      btn.addEventListener('click', function () {
        var f = document.createElement('iframe');
        f.src = box.getAttribute('data-live');
        f.title = box.getAttribute('data-title');
        f.allow = 'fullscreen; xr-spatial-tracking';
        f.setAttribute('allowfullscreen', '');
        track('live_scene_loaded', {});
        box.classList.add('live-on');
        box.replaceChildren(f);
      });
    });
  })();
</script>`

function features(p: TerrainCopy, l: Lang): string {
  return `    <section class="section">
      <div class="container">
        ${head2(p.features.label, p.features.h2)}
        <div class="cards">
${p.features.items.map((f) => `          <div class="card"><h3>${esc(f.h)}</h3><p>${rich(f.p, l)}</p></div>`).join('\n')}
        </div>
      </div>
    </section>`
}

function gallery(p: TerrainCopy): string {
  return `    <section class="section">
      <div class="container">
        ${head2(p.gallery.label, p.gallery.h2)}
        <div class="gallery">
${GALLERY.map((s, i) => `        ${picture(s, p.gallery.shots[i].alt, p.gallery.shots[i].cap, { sizes: i === 0 ? SIZES : '(max-width: 760px) 100vw, 528px' })}`).join('\n')}
        </div>
      </div>
    </section>`
}

/** The same map in towns: one picture across the page, the others in pairs. */
function cities(l: Lang): string {
  const c = CITIES[l]
  return `    <section class="section" id="cities">
      <div class="container">
        ${head2(c.label, c.h2, c.sub)}
        <div class="gallery cities">
${CITY_SHOTS.map((s, i) => {
    const pic = picture(s, c.shots[i].alt, c.shots[i].cap, { sizes: i === 0 ? SIZES : '(max-width: 760px) 100vw, 528px' })
    const link = s.live ? ` <a href="${esc(`${appPath(l)}${s.live}&utm_source=terrain_page&utm_medium=city`)}" data-cta="terrain_city_${i + 1}">${esc(c.open)}</a>` : ''
    return `        ${pic.replace('</figcaption>', `${link}</figcaption>`)}`
  }).join('\n')}
        </div>
        <p class="note">${esc(c.note)}</p>
      </div>
    </section>`
}

function live(p: TerrainCopy, l: Lang): string {
  const poster = COMPARE[1]
  return `    <section class="section" id="live">
      <div class="container">
        ${head2(p.live.label, p.live.h2)}
        <p class="sub">${rich(p.live.p, l)}</p>
        <div class="live" data-live="${esc(`${sceneHref(l, 'embed')}&ui=client`)}" data-title="${esc(p.live.title)}">
          <picture>
            <source type="image/webp" srcset="${srcset(poster)}" sizes="${SIZES}" />
            <img src="${imgPath(poster)}" width="${poster.width}" height="${poster.height}" alt="" loading="lazy" decoding="async" />
          </picture>
          <button type="button" class="btn live-btn" data-cta="terrain_live">${esc(p.live.button)}</button>
        </div>
        <p class="note">${rich(p.live.note, l)}</p>
      </div>
    </section>`
}

const CSS = `${CORE_CSS}
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; }
    .card { background: var(--lc-panel); border: 1px solid var(--lc-line); border-radius: var(--r-media); padding: 22px 24px; }
    .card h3 { font-size: 16px; font-weight: 650; margin-bottom: 8px; }
    .card p { font-size: 15px; color: var(--lc-text-2); }
    .ba { position: relative; display: grid; gap: 12px; }
    .ba img { display: block; width: 100%; height: auto; border-radius: var(--r-media); border: 1px solid var(--lc-line); background: var(--lc-panel); user-select: none; }
    .ba-a, .ba-b { position: relative; }
    .ba-tag { position: absolute; top: 12px; font-size: 13px; font-weight: 600; color: #fff; background: rgba(0, 0, 0, 0.55); border-radius: 6px; padding: 3px 10px; pointer-events: none; }
    .ba-tag-a { left: 12px; } .ba-tag-b { right: 12px; }
    .ba-line, .ba-range { display: none; }
    .ba.ba-on { display: block; touch-action: pan-y; cursor: ew-resize; }
    .ba.ba-on .ba-b { position: absolute; inset: 0; clip-path: inset(0 0 0 var(--x)); }
    .ba.ba-on .ba-line { display: block; position: absolute; top: 0; bottom: 0; left: var(--x); width: 2px; margin-left: -1px; background: #fff; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.25); pointer-events: none; }
    .ba-knob { position: absolute; top: 50%; left: 50%; width: 40px; height: 40px; margin: -20px 0 0 -20px; border-radius: 50%; background: #fff; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35); }
    .ba-knob::before, .ba-knob::after { content: ''; position: absolute; top: 50%; width: 0; height: 0; margin-top: -6px; border: 6px solid transparent; }
    .ba-knob::before { left: 5px; border-right-color: var(--lc-text-3); } .ba-knob::after { right: 5px; border-left-color: var(--lc-text-3); }
    .ba.ba-on .ba-range { display: block; position: absolute; left: 0; right: 0; bottom: 0; width: 100%; height: 44px; opacity: 0; cursor: ew-resize; margin: 0; }
    .ba.ba-on .ba-range:focus-visible { opacity: 0.6; }
    .gallery { display: grid; grid-template-columns: 1fr 1fr; gap: 0 20px; }
    .gallery .shot { margin-top: 20px; }
    .gallery .shot:first-child { grid-column: 1 / -1; margin-top: 0; }
    .gallery .shot:not(:first-child) img { aspect-ratio: 16 / 9; object-fit: cover; }
    .cities figcaption a { white-space: nowrap; }
    .live { position: relative; border-radius: var(--r-media); overflow: hidden; border: 1px solid var(--lc-line); background: var(--lc-panel); aspect-ratio: 16 / 9; }
    .live img { display: block; width: 100%; height: 100%; object-fit: cover; filter: saturate(0.9) brightness(0.8); }
    .live-btn { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); box-shadow: 0 6px 24px rgba(0, 0, 0, 0.35); }
    .live iframe { display: block; width: 100%; height: 100%; border: 0; }
    .credits { font-size: 13px; color: var(--lc-text-3); max-width: 760px; }
    @media (max-width: 760px) { .gallery { grid-template-columns: 1fr; } .live { aspect-ratio: 4 / 5; } }
`

function hreflang(): string {
  return [...LANGS.map((l) => `  <link rel="alternate" hreflang="${l}" href="${pageUrl(l)}" />`),
    `  <link rel="alternate" hreflang="x-default" href="${pageUrl('en')}" />`].join('\n')
}

/** Whose data is in a city picture. */
const cityCredit = (s: CityShot) => `IFC Viewer Online · ${OSM} (ODbL) · ${s.relief}`

function imageObject(s: Shot, alt: string, cap: string, l: Lang, primary: boolean, credit = IMAGE_CREDIT, notice = IMAGE_COPYRIGHT): Record<string, unknown> {
  return {
    '@type': 'ImageObject', '@id': `${imgUrl(s)}#image`, contentUrl: imgUrl(s), url: imgUrl(s),
    width: s.width, height: s.height, name: alt, caption: cap, inLanguage: l,
    ...(primary ? { representativeOfPage: true } : {}),
    creator: { '@type': 'Organization', name: 'IFC Viewer Online', url: `${SITE}/` },
    creditText: credit, copyrightNotice: notice,
    license: `${SITE}/terms/`, acquireLicensePage: `${SITE}/terms/`,
  }
}

/** The page as the template writes it, before the shared chrome. */
export function renderRaw(l: Lang): string {
  const p = COPY[l]
  const canonical = pageUrl(l)
  const app = appPath(l)
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', '@id': canonical, url: canonical, name: p.title, description: p.desc, inLanguage: l,
        isPartOf: { '@id': `${SITE}/` }, primaryImageOfPage: { '@id': `${imgUrl(HERO)}#image` }, dateModified: LASTMOD },
      imageObject(HERO, p.hero.alt, p.hero.cap, l, true),
      ...CITY_SHOTS.map((s, i) => imageObject(s, CITIES[l].shots[i].alt, CITIES[l].shots[i].cap, l, false, cityCredit(s), `© 2026 ${cityCredit(s)}`)),
      ...GALLERY.map((s, i) => imageObject(s, p.gallery.shots[i].alt, p.gallery.shots[i].cap, l, false)),
      { '@type': 'FAQPage', mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: plain(a) } })) },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: p.home, item: `${SITE}${app}` },
        { '@type': 'ListItem', position: 2, name: p.nav, item: canonical },
      ] },
    ],
  }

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
  <meta property="og:image" content="${imgUrl(OG)}" />
  <meta property="og:image:width" content="${OG.width}" />
  <meta property="og:image:height" content="${OG.height}" />
  <meta property="og:image:alt" content="${esc(p.hero.alt)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(p.title)}" />
  <meta name="twitter:description" content="${esc(p.desc)}" />
  <meta name="twitter:image" content="${imgUrl(OG)}" />
${hreflang()}
  <link rel="preload" as="image" type="image/webp" imagesrcset="${srcset(HERO)}" imagesizes="${SIZES}" fetchpriority="high" />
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
        <p class="lead">${rich(p.lead, l)}</p>
        <div class="go">
          <a href="${esc(sceneHref(l, 'hero'))}" class="btn" data-cta="terrain_hero">${esc(p.cta)}</a>
          <a href="${app}" class="alt" data-cta="terrain_viewer">${esc(p.cta2)}</a>
        </div>
        ${picture(HERO, p.hero.alt, p.hero.cap, { hero: true })}
      </div>
    </section>

${cities(l)}

${compare(p)}

${features(p, l)}

${gallery(p)}

${live(p, l)}

    <section class="section">
      <div class="container">
        ${head2(p.steps.label, p.steps.h2)}
        <ol class="steps">
${p.steps.items.map((s) => `          <li><h3>${esc(s.h)}</h3><p>${rich(s.p, l)}</p></li>`).join('\n')}
        </ol>
      </div>
    </section>

    <section class="section">
      <div class="container">
        ${head2(p.honest.label, p.honest.h2)}
        ${p.honest.ps.map((x) => `<p class="prose">${rich(x, l)}</p>`).join('\n        ')}
      </div>
    </section>

    <section class="section">
      <div class="container">
        <p class="label">${esc(p.faqLabel)}</p>
        <h2>${esc(p.faqTitle)}</h2>
        <div class="faq">
${p.faq.map(([q, a]) => `          <div><h3>${esc(q)}</h3><p>${rich(a, l)}</p></div>`).join('\n')}
        </div>
        <p class="credits" data-credits>${esc(p.credits.label)}: ${esc(p.credits.p)} ${esc([...new Set(CITY_SHOTS.map((s) => s.relief))].join(' · '))}.</p>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <p class="label">${esc(p.related)}</p>
        <ul class="related">
          <li><a href="${app}">${esc(p.cta2)}</a></li>
          <li><a href="${linkTarget('georef', l)}">${esc(p.georef)}</a></li>
        </ul>
      </div>
    </section>

    <section class="bottom">
      <div class="container">
        <h2>${esc(p.bottom[0])}</h2>
        <p>${esc(p.bottom[1])}</p>
        <a href="${esc(sceneHref(l, 'bottom'))}" class="btn" data-cta="terrain_bottom">${esc(p.cta)}</a>
        <p class="note"><a href="${app}" data-cta="terrain_viewer_bottom">${esc(p.cta2)}</a></p>
      </div>
    </section>
  </main>
  <footer>
    <div class="container">
      <div class="links">
        <a href="${app}">${esc(p.home)}</a>
        <a href="${pagePath(l)}">${esc(p.nav)}</a>
      </div>
      <p class="copy">IFC Viewer Online © 2026 · MIT</p>
    </div>
  </footer>
${BA_JS}
</body>
</html>
`
}

export function render(l: Lang): string {
  return applyChrome(renderRaw(l))
}

// ── sitemap.xml / llms.txt ────────────────────────────────────────────────────
export const SITEMAP_START = '  <!-- terrain-landing:start (scripts/seo/generate-terrain-landing.ts) -->'
export const SITEMAP_END = '  <!-- terrain-landing:end -->'

export function sitemapBlock(): string {
  return LANGS.map((l) => `  <url>
    <loc>${pageUrl(l)}</loc>
    <lastmod>${LASTMOD}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>${l === 'en' ? '0.8' : '0.7'}</priority>
${LANGS.map((x) => `    <xhtml:link rel="alternate" hreflang="${x}" href="${pageUrl(x)}" />`).join('\n')}
    <xhtml:link rel="alternate" hreflang="x-default" href="${pageUrl('en')}" />
${[HERO, ...CITY_SHOTS, ...COMPARE, ...GALLERY].map((i) => `    <image:image><image:loc>${imgUrl(i)}</image:loc></image:image>`).join('\n')}
  </url>`).join('\n')
}

export function updateSitemap(xml: string): string {
  const x = xml.replace(/\r\n/g, '\n')
  const a = x.indexOf(SITEMAP_START), b = x.indexOf(SITEMAP_END)
  // Where it already is: moving it would put the other generators' blocks out of order.
  if (a >= 0 && b > a) return x.slice(0, a) + `${SITEMAP_START}\n${sitemapBlock()}\n${SITEMAP_END}` + x.slice(b + SITEMAP_END.length)
  // Before the core landings' block, which that generator always moves to the end.
  const block = `${SITEMAP_START}\n${sitemapBlock()}\n${SITEMAP_END}\n`
  const core = x.indexOf('  <!-- core-landings:start')
  return core >= 0 ? x.slice(0, core) + block + x.slice(core) : x.replace('</urlset>', `${block}</urlset>`)
}

const LLMS_START = '<!-- terrain-landing:start -->', LLMS_END = '<!-- terrain-landing:end -->'
export function updateLlms(text: string): string {
  const block = `${LLMS_START}\n- ${COPY.en.nav} (EN, + 9 languages): ${pageUrl('en')}\n${LLMS_END}`
  const a = text.indexOf(LLMS_START), b = text.indexOf(LLMS_END)
  if (a >= 0 && b > a) return text.slice(0, a) + block + text.slice(b + LLMS_END.length)
  return text.replace(/## Related pages\r?\n/, (m) => `${m}\n${block}\n`)
}

const DESCRIPTIONS: Record<string, string> = {
  [HERO.file]: 'KIT FZK-Haus IFC house on a flowering mountain meadow above Vielha, Pyrenees, on 3D IGN terrain with the OpenStreetMap village and valley haze behind, Presentation look, in IFC Viewer Online',
  [COMPARE[0].file]: 'Valley of Vielha, Pyrenees, on 3D IGN terrain in the Simple map look, with the KIT FZK-Haus IFC house on a slope, in IFC Viewer Online',
  [COMPARE[1].file]: 'Valley of Vielha, Pyrenees, on 3D IGN terrain in the Presentation map look with leaf-card trees and aerial haze, the KIT FZK-Haus IFC house on a slope, in IFC Viewer Online',
  [GALLERY[0].file]: 'Ridges above Vielha, Pyrenees, with rock on the steep faces, wooded slopes and blue aerial haze on the far peaks, 3D IGN terrain in IFC Viewer Online',
  [GALLERY[1].file]: 'KIT FZK-Haus IFC house in a wildflower meadow on a Pyrenees slope, scattered leaf-card trees behind, 3D IGN terrain in IFC Viewer Online',
  [OG.file]: 'KIT FZK-Haus IFC house on a flowering mountain meadow above Vielha on 3D terrain, in IFC Viewer Online',
}

function writeRights(): number {
  let n = 0
  for (const [file, description] of Object.entries(DESCRIPTIONS)) {
    const p = join(PUBLIC, IMAGE_DIR, `${file}.jpg`)
    writeFileSync(p, withRights(readFileSync(p), {
      creator: 'IFC Viewer Online', credit: IMAGE_CREDIT, copyright: IMAGE_COPYRIGHT,
      webStatement: `${SITE}/terms/`, licensorUrl: `${SITE}/terms/`, description, sourceType: 'screenCapture',
    }))
    n++
  }
  CITY_SHOTS.forEach((s, i) => {
    const p = join(PUBLIC, IMAGE_DIR, `${s.file}.jpg`)
    writeFileSync(p, withRights(readFileSync(p), {
      creator: 'IFC Viewer Online', credit: cityCredit(s), copyright: `© 2026 ${cityCredit(s)}`,
      webStatement: `${SITE}/terms/`, licensorUrl: `${SITE}/terms/`, description: CITIES.en.shots[i].alt, sourceType: 'screenCapture',
    }))
    n++
  })
  return n
}

function main(): void {
  const images = process.argv.includes('--rights') ? writeRights() : 0
  for (const l of LANGS) {
    const out = join(PUBLIC, SLUGS[l], 'index.html')
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, render(l))
  }
  const sm = join(PUBLIC, 'sitemap.xml')
  writeFileSync(sm, updateSitemap(readFileSync(sm, 'utf8')))
  const ll = join(PUBLIC, 'llms.txt')
  writeFileSync(ll, updateLlms(readFileSync(ll, 'utf8')))
  console.log(`terrain-landing: ${LANGS.length} pages, ${images} images tagged`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
