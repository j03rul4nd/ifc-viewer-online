// ─── The site footer ──────────────────────────────────────────────────────────
// One footer for the whole public site, printed by the static generators
// (landing-chrome.ts, site-header.mjs) and by the app (components/site-header/SiteFooter.tsx).
//
// Its picture is the product: six models a visitor can open here, drawn to one scale from
// the geometry of their own IFC files (scripts/brand/build-footer-elevations.mjs). Every
// number in it is measured, and every building is a link. Rules: docs/SITE_FOOTER.md.

import { SITE_THEMES as THEMES } from '../../theme/site-tokens'
import { solibriPath, toolLandings } from '../localized-landings'
import { LANG_NAMES, NAV_COPY, NAV_LANGS, type NavLang } from './copy'
import { asNavLang, homePath, siteNav } from './site-nav'
import { FOOTER_COPY } from './footer-copy'
import { withdrawalLabel, withdrawalPath } from '../withdrawal/withdrawal-paths'
import SIZES from './elevations.json'

export const REPO = 'https://github.com/j03rul4nd/ifc-viewer-online'

/** Left to right as they stand on the ground line, shortest first. `mb`: what opening it downloads. */
export const FOOTER_MODELS = [
  { id: 'duplex', name: 'Duplex', mb: 2, files: ['/Ifc2x3_Duplex_Architecture.ifc'] },
  { id: 'torre-poblenou', name: 'Torre Poblenou', mb: 3, files: ['/models/torre-poblenou/BCN-IVO-ZZ-XX-M3-Z-0002.ifc'] },
  { id: 'hotel-vela', name: 'Hotel Vela', mb: 7, files: ['A', 'S', 'M'].map((d) => `/models/hotel-vela/BCN-IVO-ZZ-XX-M3-${d}-0002.ifc`) },
  { id: 'oriental-pearl', name: 'Oriental Pearl', mb: 22, files: ['/models/oriental-pearl/SHA-IVO-ORIENTAL-PEARL-A-0001.ifc'] },
  { id: 'swfc', name: 'SWFC', mb: 13, files: ['/models/swfc/SHA-IVO-SWFC-A-0001.ifc'] },
  { id: 'shanghai-tower', name: 'Shanghai Tower', mb: 94, files: ['/models/shanghai-tower/SHA-IVO-SHANGHAI-TOWER-A-0001.ifc'] },
] as const
export type FooterModelId = (typeof FOOTER_MODELS)[number]['id']

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export interface FooterLink { href: string; label: string; lang?: string }
export interface FooterOptions {
  /** This page in other languages, as links a crawler can follow. */
  langs?: Array<{ code: string; href: string }>
  /** Pages about the same subject, only on this page's footer. */
  related?: FooterLink[]
  /** On the legal pages: the way to withdraw from a purchase. */
  withdrawal?: boolean
}

/** The columns of the footer. The menu's own links, plus the pages it has no room for. */
export function footerColumns(l: NavLang, withdrawal = false): Array<{ label: string; links: FooterLink[] }> {
  const nav = siteNav(l), n = NAV_COPY[l], c = FOOTER_COPY[l], home = homePath(l)
  const [product, solutions, resources] = nav.groups
  const tools = toolLandings(l).filter((t) => t.key !== 'editor').map((t) => ({ href: `/${t.path}`, label: t.label }))
  return [
    { label: product.label, links: [{ href: home, label: n.viewer }, ...product.links.slice(0, 2), ...tools, ...product.links.slice(2), nav.pricing] },
    { label: solutions.label, links: [...solutions.links, { href: `/${solibriPath(l)}`, label: c.solibri }] },
    { label: resources.label, links: [...resources.links, ...(l === 'en' ? [{ href: '/ebook/', label: 'IFC delivery handbook' }] : [])] },
    { label: c.project, links: [
      { href: REPO, label: c.source }, { href: '/llms.txt', label: 'llms.txt' },
      { href: '/privacy/', label: c.privacy }, { href: '/terms/', label: c.terms },
      ...(withdrawal ? [{ href: withdrawalPath(l), label: withdrawalLabel(l) }] : []) ] },
  ]
}

export function siteFooterHtml(lang: string, { langs = [], related = [], withdrawal = false }: FooterOptions = {}): string {
  const l = asNavLang(lang), c = FOOTER_COPY[l], home = homePath(l)
  const metres = (n: number) => `${n.toLocaleString(l, { maximumFractionDigits: n < 100 ? 1 : 0 })} m`
  const a = (x: FooterLink) => `<a href="${esc(x.href)}"${x.lang ? ` hreflang="${x.lang}" lang="${x.lang}"` : ''}${/^https?:/.test(x.href) ? ' rel="noopener noreferrer"' : ''}>${esc(x.label)}</a>`
  const model = (m: (typeof FOOTER_MODELS)[number]) => {
    const s = SIZES[m.id], name = c.names?.[m.id] ?? m.name
    return `<li class="sf-m sf-${m.id}"><a href="${home}?model=${m.files.join(',')}" rel="nofollow" title="${esc(c.open(name, m.mb))}">
          <span class="sf-e" style="--w:${s.width};--h:${s.height}"><i style="--src:url(/brand/elevations/${m.id}.svg)"></i></span>
          <span class="sf-w"><span class="sf-n">${esc(name)}</span> <span class="sf-h">${metres(s.height)}</span></span>
        </a></li>`
  }
  const here = langs.filter((x) => (NAV_LANGS as readonly string[]).includes(x.code))
  return `<footer class="sf" data-site-footer lang="${l}">
    <div class="sf-in">
      <section class="sf-draw" aria-labelledby="sf-t">
        <div class="sf-say"><h2 id="sf-t">${esc(c.title)}</h2><p>${esc(c.caption)}</p></div>
        <ul class="sf-sky">
        ${FOOTER_MODELS.map(model).join('\n        ')}
        </ul>
      </section>
      <nav class="sf-cols" aria-label="${esc(c.nav)}">
        ${footerColumns(l, withdrawal).map((g) => `<div><p class="sf-g">${esc(g.label)}</p><ul>${g.links.map((x) => `<li>${a(x)}</li>`).join('')}</ul></div>`).join('\n        ')}
      </nav>${related.length ? `
      <nav class="sf-row sf-rel" aria-labelledby="sf-r"><p class="sf-g" id="sf-r">${esc(c.related)}</p><ul>${related.map((x) => `<li>${a(x)}</li>`).join('')}</ul></nav>` : ''}${here.length > 1 ? `
      <nav class="sf-row sf-langs" aria-labelledby="sf-l"><p class="sf-g" id="sf-l">${esc(NAV_COPY[l].language)}</p><ul>${here.map((x) => `<li>${x.code === l ? `<span lang="${l}" aria-current="true">${LANG_NAMES[l]}</span>` : a({ href: x.href, label: LANG_NAMES[x.code as NavLang], lang: x.code })}</li>`).join('')}</ul></nav>` : ''}
      <p class="sf-end"><span>${esc(c.privacyLine)}</span> <span>© 2026 IFC Viewer Online · ${esc(c.madeBy)} <a href="https://github.com/j03rul4nd" rel="noopener noreferrer author">Joel Benitez</a> · MIT</span></p>
    </div>
  </footer>`
}

// ── CSS ──────────────────────────────────────────────────────────────────────
// Own copy of the tokens, like the header: it sits on pages with other names. Doubled
// class, because those pages style bare `footer`, `footer a`, `ul` and `nav`.
const block = (t: Record<string, string>) => Object.entries(t).map(([k, x]) => `--lc-${k}:${x}`).join(';')

/** Pixels per metre are set once (--m), so the six models always share a scale. */
export const SITE_FOOTER_CSS = `
footer.sf.sf{${block(THEMES.dark)};--m:.36px;color-scheme:dark;display:block;clear:both;margin:0;padding:0;width:auto;max-width:none;border:0;border-top:1px solid var(--lc-line);background:var(--lc-canvas);color:var(--lc-text-2);font-family:'Geist',-apple-system,BlinkMacSystemFont,'Noto Sans',sans-serif;font-size:14px;line-height:1.45;letter-spacing:normal;text-align:left}
@media (prefers-color-scheme: light){:root:not([data-theme="dark"]) footer.sf.sf{${block(THEMES.light)};color-scheme:light}}
:root[data-theme="light"] footer.sf.sf{${block(THEMES.light)};color-scheme:light}
.sf.sf *{box-sizing:border-box}
.sf .sf-in{max-width:1256px;margin:0 auto;padding:56px max(28px,env(safe-area-inset-right)) calc(28px + env(safe-area-inset-bottom)) max(28px,env(safe-area-inset-left))}
.sf.sf ul{list-style:none;margin:0;padding:0}.sf.sf li{margin:0;padding:0}
.sf.sf a{color:var(--lc-text-2);font-size:inherit;font-weight:400;text-decoration:none}
.sf.sf a:focus-visible{outline:2px solid var(--lc-accent-text);outline-offset:2px;border-radius:4px}
.sf .sf-draw{position:relative;margin:0;padding:0;border:0;background:none}
.sf .sf-say{position:absolute;top:0;left:0;max-width:430px}
.sf.sf h2{margin:0;padding:0;border:0;color:var(--lc-text);font-size:26px;font-weight:600;line-height:1.18;letter-spacing:-.022em;text-align:left;text-wrap:balance}
.sf.sf .sf-say p{margin:10px 0 0;color:var(--lc-text-2);font-size:15px;line-height:1.5;text-wrap:pretty}
.sf.sf .sf-sky{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));grid-template-rows:auto auto}
.sf.sf .sf-m,.sf.sf .sf-m>a{display:grid;grid-row:1/span 2;grid-template-rows:subgrid;align-items:end}
.sf.sf .sf-m>a{position:relative;padding:0 0 4px;color:var(--lc-text-2)}
.sf .sf-e{display:block;overflow:clip;overflow-clip-margin:0;border-bottom:1px solid var(--lc-text-3)}
.sf .sf-e i{display:block;width:calc(var(--w)*var(--m));height:calc(var(--h)*var(--m));background:color-mix(in srgb,var(--lc-text) 34%,var(--lc-canvas));-webkit-mask:var(--src) 0 100%/100% 100% no-repeat;mask:var(--src) 0 100%/100% 100% no-repeat;transition:background-color 160ms ease}
.sf .sf-n,.sf .sf-h{display:block;font-size:13px;line-height:1.4}
.sf .sf-w{align-self:start;padding:10px 6px 0 0}
.sf .sf-n{color:var(--lc-text);font-weight:500}
.sf .sf-h{color:var(--lc-text-3);font-variant-numeric:tabular-nums}
.sf .sf-cols{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:32px 24px;margin:48px 0 0;padding:0;max-width:none}
.sf.sf .sf-g{margin:0 0 6px;color:var(--lc-text-3);font-size:13px;font-weight:400;line-height:1.5;letter-spacing:normal;text-transform:none}
.sf .sf-cols a,.sf .sf-row a,.sf .sf-row span{display:inline-flex;align-items:center;min-height:32px;line-height:1.35}
.sf.sf .sf-cols a{color:var(--lc-text)}
.sf .sf-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,3fr);gap:0 24px;align-items:baseline;margin:28px 0 0;padding:14px 0 0;max-width:none;border-top:1px solid var(--lc-line)}
.sf .sf-row+.sf-row{margin-top:14px}
.sf .sf-row ul{display:flex;flex-wrap:wrap;gap:0 20px}
.sf .sf-row [aria-current]{color:var(--lc-text);font-weight:500}
.sf.sf .sf-end{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px 24px;margin:20px 0 0;padding:18px 0 0;border-top:1px solid var(--lc-line);color:var(--lc-text-3);font-size:13px;line-height:1.5}
.sf.sf .sf-end a{color:inherit;text-decoration:underline;text-decoration-color:var(--lc-line);text-underline-offset:3px}
@media (hover:hover){
.sf.sf .sf-cols a:hover,.sf.sf .sf-row a:hover{color:var(--lc-accent-text)}.sf.sf .sf-end a:hover{color:var(--lc-text)}
.sf .sf-m>a:hover i{background-color:var(--lc-accent-text)}.sf .sf-m>a:hover .sf-n{color:var(--lc-accent-text)}
}
.sf .sf-m>a:focus-visible i{background-color:var(--lc-accent-text)}
@media (max-width:899px){
footer.sf.sf{--m:.27px}
.sf .sf-in{padding-top:44px}
.sf .sf-say{max-width:320px}
.sf .sf-cols{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:639px){
footer.sf.sf{--m:.24px;font-size:15px}
.sf .sf-in{padding:36px max(16px,env(safe-area-inset-right)) calc(24px + env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}
.sf .sf-say{position:static;max-width:none}
.sf.sf h2{font-size:23px}
.sf.sf .sf-sky{grid-template-columns:.8fr 1.1fr 1.1fr 1fr;margin-top:12px}
.sf.sf .sf-torre-poblenou,.sf.sf .sf-swfc{display:none}
.sf .sf-cols{gap:24px 16px;margin-top:36px}
.sf .sf-cols a{min-height:44px}
.sf .sf-row{display:block}.sf .sf-row a,.sf .sf-row span{min-height:40px}
.sf.sf .sf-end{display:block}.sf .sf-end span{display:block}.sf .sf-end span+span{margin-top:6px}
}
@media (prefers-reduced-motion:no-preference){
@supports (animation-timeline:view()){
.sf .sf-e i{animation:sf-rise linear both;animation-timeline:view(nearest);animation-range:entry 0% entry 100%}
}
}
@keyframes sf-rise{from{transform:translateY(100%)}}
@media (forced-colors:active){.sf .sf-e i{forced-color-adjust:none;background:CanvasText}}
@media print{footer.sf.sf{display:none}}
`
