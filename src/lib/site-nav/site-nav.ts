// ─── The site header ──────────────────────────────────────────────────────────
// One header for the whole public site and the account pages: the static pages
// (scripts/seo/*) print siteHeaderHtml(); the app shows the same HTML through
// components/site-header/SiteHeader.tsx. Rules and sources: docs/SITE_NAVIGATION.md.
//
//   Computer: every group is on the bar, opened by click. Account and viewer at the right.
//   Phone:    account, viewer and menu on the bar; the menu shows everything at once.

import { validatorPath } from '../localized-landings'
import { pricingPath } from '../pricing/pricing-paths'
import { integrationsPath } from '../integrations/integrations-paths'
import { helpPath } from '../help-paths'
import { ACCOUNT_SCRIPT } from './account-hint'
import { LANG_NAMES, NAV_COPY, NAV_LANGS, type NavLang } from './copy'

export { NAV_COPY, NAV_LANGS, type NavLang }
export const asNavLang = (l: string | undefined): NavLang => {
  const s = (l ?? '').slice(0, 2).toLowerCase()
  return (NAV_LANGS as readonly string[]).includes(s) ? (s as NavLang) : 'en'
}

type Slugs = Record<NavLang, string>
const EDITOR: Slugs = { en: 'ifc-editor', es: 'editor-ifc-online', de: 'ifc-editor-online', fr: 'editeur-ifc-en-ligne', pt: 'editor-ifc-online', it: 'editor-ifc-online', ca: 'editor-ifc-en-linia', zh: 'ifc-editor-online', ja: 'ifc-editor-online', th: 'ifc-editor-online' }
const CONTRACTORS: Slugs = { en: 'for-contractors', es: 'para-constructoras', de: 'fuer-bauunternehmen', fr: 'pour-entreprises-generales', pt: 'para-construtoras', it: 'per-imprese-di-costruzione', ca: 'per-a-constructores', zh: 'for-contractors', ja: 'for-contractors', th: 'for-contractors' }
const ENGINEERING: Slugs = { en: 'for-engineering', es: 'para-ingenierias', de: 'fuer-ingenieurbueros', fr: 'pour-bureaux-etudes', pt: 'para-engenharias', it: 'per-studi-di-ingegneria', ca: 'per-a-enginyeries', zh: 'for-engineering', ja: 'for-engineering', th: 'for-engineering' }
const DELIVERY: Slugs = { en: 'ifc-delivery-control', es: 'control-entregas-ifc', de: 'ifc-lieferkontrolle', fr: 'controle-livraisons-ifc', pt: 'controlo-entregas-ifc', it: 'controllo-consegne-ifc', ca: 'control-lliuraments-ifc', zh: 'ifc-delivery-control', ja: 'ifc-delivery-control', th: 'ifc-delivery-control' }
const CDE: Slugs = { en: 'lightweight-cde-bim-studio', es: 'cde-ligero-estudio-bim', de: 'schlanke-cde-bim-buero', fr: 'cde-leger-bureau-bim', pt: 'cde-leve-gabinete-bim', it: 'cde-leggero-studio-bim', ca: 'cde-lleuger-estudi-bim', zh: 'lightweight-cde-bim-studio', ja: 'lightweight-cde-bim-studio', th: 'lightweight-cde-bim-studio' }
const EXAMPLES: Slugs = { en: 'ifc-viewer-examples', es: 'ejemplos-visor-ifc', de: 'ifc-viewer-beispiele', fr: 'exemples-visionneuse-ifc', pt: 'exemplos-visualizador-ifc', it: 'esempi-visualizzatore-ifc', ca: 'exemples-visor-ifc', zh: 'ifc-viewer-examples', ja: 'ifc-viewer-examples', th: 'ifc-viewer-examples' }

export const homePath = (l: NavLang): string => (l === 'en' ? '/' : `/${l}/`)
export const blogPath = (l: NavLang): string => `${homePath(l)}blog/`
/** Signing in from the header ends where the visitor was going: the dashboard. */
export const SIGN_IN = '/sign-in?redirect_url=%2Fdashboard'
export const SIGN_UP = '/sign-up'
export const DASHBOARD = '/dashboard'
export const ACCOUNT = '/account'

export interface NavLink { href: string; label: string }
export interface NavGroup { label: string; links: NavLink[] }

export function siteNav(l: NavLang): { groups: NavGroup[]; pricing: NavLink } {
  const c = NAV_COPY[l], at = (s: Slugs) => `${homePath(l)}${s[l]}/`
  return {
    groups: [
      { label: c.product, links: [
        { href: `/${validatorPath(l)}`, label: c.validator }, { href: at(EDITOR), label: c.editor },
        { href: integrationsPath(l), label: c.integrations }, { href: l === 'en' ? '/sdk/' : `/sdk/${l}/`, label: c.sdk } ] },
      { label: c.solutions, links: [
        { href: at(CONTRACTORS), label: c.contractors }, { href: at(ENGINEERING), label: c.engineering },
        { href: at(DELIVERY), label: c.delivery }, { href: at(CDE), label: c.cde } ] },
      { label: c.resources, links: [
        { href: `${homePath(l)}fix/`, label: c.guides }, { href: blogPath(l), label: c.blog }, { href: at(EXAMPLES), label: c.examples },
        { href: `${homePath(l)}${l === 'it' ? 'video' : 'videos'}/`, label: c.videos }, { href: helpPath(null, l), label: c.help } ] },
    ],
    pricing: { href: pricingPath(l), label: c.pricing },
  }
}

// ── HTML ─────────────────────────────────────────────────────────────────────
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const icon = (d: string, size = 20) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="${d}"/></svg>`
const CARET = icon('m7 10 5 5 5-5', 16)
const BARS = icon('M4 7h16M4 12h16M4 17h16').replace('<svg', '<svg class="sn-bars"')
const CROSS = icon('M6 6l12 12M18 6 6 18').replace('<svg', '<svg class="sn-cross"')
const PERSON = icon('M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5a7.5 7.5 0 0 1 15 0', 18)
const DIAL = '<svg class="sn-dial" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="6.25"/><path d="M8 1.75a6.25 6.25 0 0 1 0 12.5z"/></svg>'
const LOGO = '<svg class="sn-mark" viewBox="0 0 32 32" width="24" height="24" aria-hidden="true"><rect width="32" height="32" rx="7.5"/><path d="M7 23 16 8l9 15Z"/><path d="m11 23 5-8 5 8" opacity=".7"/></svg>'

export interface HeaderOptions {
  /** Path of the page, to mark it in the menu. */
  path?: string
  /** False on pages that only follow the system theme. */
  theme?: boolean
  /** The app sets the account state itself (account-hint.ts) and React does not run inline scripts. */
  app?: boolean
}

export function siteHeaderHtml(lang: string, { path = '', theme = true, app = false }: HeaderOptions = {}): string {
  const l = asNavLang(lang), c = NAV_COPY[l], nav = siteNav(l)
  // The page itself, or the section it belongs to (an article is under Blog).
  const here = (href: string) => path === href || (href !== homePath(l) && path.startsWith(href))
  const a = (n: NavLink, cls = '') => `<a${cls ? ` class="${cls}"` : ''} href="${n.href}"${here(n.href) ? ` aria-current="${path === n.href ? 'page' : 'true'}"` : ''}>${esc(n.label)}</a>`
  const list = (g: NavGroup) => `<ul>${g.links.map((n) => `<li>${a(n)}</li>`).join('')}</ul>`
  const themeBtn = theme ? `<button type="button" class="sn-icon" data-sn-theme aria-label="${esc(c.theme)}" title="${esc(c.theme)}">${DIAL}</button>` : ''
  const langBox = `<label class="sn-lang"><span>${esc(c.language)}</span><select aria-label="${esc(c.language)}">${NAV_LANGS.map((x) => `<option value="${x}" lang="${x}"${x === l ? ' selected' : ''}>${LANG_NAMES[x]}</option>`).join('')}</select></label>`
  return `<header class="lc-top sn" data-landing-chrome>${app ? '' : `<script data-sn>${ACCOUNT_SCRIPT}</script>`}
    <div class="sn-in">
      <a href="${homePath(l)}" class="sn-logo" aria-label="IFC Viewer">${LOGO}<span>IFC Viewer</span></a>
      <nav class="sn-nav" aria-label="${esc(c.main)}">
        ${nav.groups.map((g) => `<details class="sn-d"><summary class="sn-s${g.links.some((n) => here(n.href)) ? ' sn-here' : ''}">${esc(g.label)}${CARET}</summary><div class="sn-pop">${list(g)}</div></details>`).join('\n        ')}
        ${a(nav.pricing, 'sn-s')}
      </nav>
      <div class="sn-acts">
        <div class="sn-wide">${langBox}${themeBtn}</div>
        <a class="sn-acc sn-out" href="${SIGN_IN}" rel="nofollow">${esc(c.signIn)}</a>
        <a class="sn-acc sn-has" href="${DASHBOARD}" rel="nofollow"${path === DASHBOARD ? ' aria-current="page"' : ''}>${PERSON}<span>${esc(c.dashboard)}</span></a>
        <a class="sn-cta m-press" href="${homePath(l)}" data-sn-open aria-label="${esc(c.open)}"><span class="sn-long">${esc(c.open)}</span><span class="sn-short">${esc(c.openShort)}</span></a>
        <details class="sn-d sn-m"><summary class="sn-icon" aria-label="${esc(c.menu)}">${BARS}${CROSS}</summary>
          <div class="sn-sheet">
            <div class="sn-card sn-out"><p>${esc(c.accountWhy)}</p><div><a class="sn-btn sn-main" href="${SIGN_IN}" rel="nofollow">${esc(c.signIn)}</a><a class="sn-btn" href="${SIGN_UP}" rel="nofollow">${esc(c.create)}</a></div></div>
            <div class="sn-card sn-has"><div><a class="sn-btn sn-main" href="${DASHBOARD}" rel="nofollow">${esc(c.dashboard)}</a><a class="sn-btn" href="${ACCOUNT}" rel="nofollow">${esc(c.profile)}</a></div></div>
            <nav aria-label="${esc(c.main)}">
              ${nav.groups.map((g) => `<section><p class="sn-h">${esc(g.label)}</p>${list(g)}</section>`).join('\n              ')}
              <section>${`<ul><li>${a(nav.pricing)}</li></ul>`}</section>
            </nav>
            <div class="sn-prefs">${langBox}${themeBtn}</div>
          </div>
        </details>
      </div>
    </div>
  </header>`
}

// ── CSS ──────────────────────────────────────────────────────────────────────
// Colour tokens of docs/COLOR_SYSTEM.md. The header carries its own copy because
// it sits on pages with different token names. Two classes per selector: these
// pages style bare `details`, `summary`, `nav a` and `header` for their own use.
export const THEMES = {
  dark: {
    canvas: '#100f0c', panel: '#181714', line: '#34332e', text: '#ecebe7', 'text-2': '#b2b1ab', 'text-3': '#94928d',
    accent: '#0a8481', 'on-accent': '#ffffff', 'accent-text': '#55cac3', ok: '#6fc884', warn: '#f2af48', danger: '#f66e60',
    ink: '#ffffff', shadow: '#000000', tint: '1',
  },
  light: {
    canvas: '#f4f3f0', panel: '#fefdfc', line: '#d5d4d0', text: '#1c1b16', 'text-2': '#4e4d48', 'text-3': '#65635e',
    accent: '#00696a', 'on-accent': '#ffffff', 'accent-text': '#00696a', ok: '#206b38', warn: '#915c08', danger: '#af2b25',
    ink: '#1c1b16', shadow: '#1c1b16', tint: '.4',
  },
} as const
const block = (t: Record<string, string>) => Object.entries(t).map(([k, x]) => `--lc-${k}:${x}`).join(';')

/** Width from which every group fits on the bar in all ten languages. */
export const NAV_WIDE = 1040

export const SITE_HEADER_CSS = `
.lc-top.sn{${block(THEMES.dark)};--r-ctl:8px;--sn-h:60px;color-scheme:dark;position:sticky;top:0;z-index:50;display:block;margin:0;padding:0;width:auto;max-width:none;text-align:left;background:var(--lc-canvas);border:0;border-bottom:1px solid var(--lc-line);color:var(--lc-text);font-size:15px;line-height:1.3}
@media (prefers-color-scheme: light){:root:not([data-theme="dark"]) .lc-top.sn{${block(THEMES.light)};color-scheme:light}}
:root[data-theme="light"] .lc-top.sn{${block(THEMES.light)};color-scheme:light}
.sn *{box-sizing:border-box}
.sn .sn-in{max-width:1256px;height:var(--sn-h);margin:0 auto;padding:0 28px;display:flex;align-items:center;gap:24px}
.sn svg{flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.sn .sn-mark rect{fill:var(--lc-accent);stroke:none}.sn .sn-mark path{stroke:var(--lc-on-accent);stroke-width:1.6}
.sn .sn-dial{stroke-width:1.5}.sn .sn-dial path{fill:currentColor;stroke:none}
.sn a.sn-logo{display:inline-flex;align-items:center;gap:10px;min-height:44px;color:var(--lc-text);font-size:15px;font-weight:650;text-decoration:none;white-space:nowrap}
.sn nav.sn-nav{display:flex;align-items:center;gap:2px;margin:0;padding:0}
.sn details.sn-d{position:relative;margin:0;padding:0;border:0;border-radius:0;background:none}
.sn .sn-d>summary{list-style:none;cursor:pointer;margin:0}
.sn .sn-d>summary::-webkit-details-marker{display:none}
.sn .sn-d>summary::before,.sn .sn-d>summary::after{content:none}
.sn .sn-s{display:inline-flex;align-items:center;gap:3px;min-height:40px;padding:0 12px;border:0;border-radius:var(--r-ctl);background:none;color:var(--lc-text-2);font-size:14px;font-weight:500;text-decoration:none;white-space:nowrap}
.sn .sn-s svg{transition:transform 160ms ease}.sn .sn-d[open]>.sn-s svg{transform:rotate(180deg)}
.sn .sn-s.sn-here,.sn .sn-s[aria-current]{color:var(--lc-text);font-weight:650}
.sn .sn-pop{position:absolute;top:calc(100% + 6px);left:0;z-index:1;min-width:232px;padding:6px;border:1px solid var(--lc-line);border-radius:12px;background:var(--lc-panel);box-shadow:0 16px 40px -16px color-mix(in srgb,var(--lc-shadow) 45%,transparent)}
.sn ul{list-style:none;margin:0;padding:0}.sn li{margin:0;padding:0}
.sn li>a{position:relative;display:flex;align-items:center;min-height:40px;padding:6px 12px;border-radius:var(--r-ctl);color:var(--lc-text);font-size:14px;font-weight:450;text-decoration:none}
.sn li>a[aria-current]{background:color-mix(in srgb,var(--lc-accent) 14%,transparent);color:var(--lc-accent-text);font-weight:650}
.sn .sn-acts{display:flex;align-items:center;gap:8px;margin-left:auto}
.sn .sn-wide{display:flex;align-items:center;gap:8px}
.sn .sn-icon,.sn .sn-d>summary.sn-icon{display:inline-flex;align-items:center;justify-content:center;flex:none;width:40px;height:40px;padding:0;border:1px solid var(--lc-line);border-radius:var(--r-ctl);background:none;color:var(--lc-text-2);cursor:pointer}
.sn .sn-lang{display:inline-flex;align-items:center;gap:10px;margin:0}.sn .sn-lang[hidden]{display:none}
.sn .sn-wide .sn-lang>span{display:none}
.sn .sn-lang select{height:40px;width:auto;max-width:124px;margin:0;padding:0 8px;border:1px solid var(--lc-line);border-radius:var(--r-ctl);background-color:var(--lc-canvas);color:var(--lc-text-2);font:inherit;font-size:14px;cursor:pointer}
.sn .sn-lang option{background-color:var(--lc-panel);color:var(--lc-text)}
.sn a.sn-acc{display:inline-flex;align-items:center;gap:7px;min-height:40px;padding:0 12px;border-radius:var(--r-ctl);color:var(--lc-text);font-size:14px;font-weight:600;text-decoration:none;white-space:nowrap}
.sn a.sn-acc[aria-current]{color:var(--lc-accent-text)}
.sn a.sn-cta{display:inline-flex;align-items:center;min-height:40px;padding:0 16px;border-radius:var(--r-ctl);background:var(--lc-accent);color:var(--lc-on-accent);font-size:14px;font-weight:600;text-decoration:none;white-space:nowrap}
.sn .sn-short,.sn .sn-m,.sn .sn-has,.sn a.sn-acc.sn-has,.sn .sn-cross{display:none}
:root[data-acct="in"] .sn .sn-out,:root[data-acct="off"] .sn .sn-out{display:none}
:root[data-acct="in"] .sn a.sn-acc.sn-has{display:inline-flex}:root[data-acct="in"] .sn .sn-card.sn-has{display:block}
.sn a:focus-visible,.sn summary:focus-visible,.sn button:focus-visible,.sn select:focus-visible{outline:2px solid var(--lc-accent-text);outline-offset:2px}
@media (hover:hover){
.sn .sn-s:hover,.sn a.sn-acc:hover,.sn .sn-icon:hover{color:var(--lc-text);background:color-mix(in srgb,var(--lc-ink) 7%,transparent)}
.sn li>a:not([aria-current]):hover{background:color-mix(in srgb,var(--lc-ink) 7%,transparent)}
.sn a.sn-cta:hover,.sn a.sn-main:hover{filter:brightness(.92)}
}
.sn .sn-sheet{position:absolute;top:100%;left:0;right:0;height:calc(100dvh - var(--sn-h));overflow-y:auto;overscroll-behavior:contain;padding:16px 16px calc(24px + env(safe-area-inset-bottom));background:var(--lc-canvas)}
.sn .sn-sheet nav{display:grid;gap:18px;margin:20px 0 0;padding:0}
.sn .sn-sheet section{margin:0;padding:0}
.sn .sn-h{margin:0 0 2px;padding:0 10px;color:var(--lc-text-3);font-size:13px;font-weight:500}
.sn .sn-sheet ul{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 4px}
.sn .sn-sheet li>a{min-height:44px;padding:6px 10px;font-size:16px;line-height:1.25;overflow-wrap:anywhere}
.sn .sn-card{padding:14px;border:1px solid var(--lc-line);border-radius:12px;background:var(--lc-panel)}
.sn .sn-card p{margin:0 0 12px;color:var(--lc-text-2);font-size:14px;line-height:1.45}
.sn .sn-card>div{display:flex;flex-wrap:wrap;gap:8px}
.sn a.sn-btn{flex:1 1 auto;display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 14px;border:1px solid var(--lc-line);border-radius:var(--r-ctl);color:var(--lc-text);font-size:15px;font-weight:600;text-align:center;text-decoration:none}
.sn a.sn-btn.sn-main{border-color:transparent;background:var(--lc-accent);color:var(--lc-on-accent)}
.sn .sn-prefs{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:18px;padding:14px 10px 0;border-top:1px solid var(--lc-line);color:var(--lc-text-2);font-size:15px}
.sn .sn-prefs select{height:44px;max-width:180px;font-size:16px;color:var(--lc-text)}
.sn .sn-prefs .sn-icon{width:44px;height:44px}
@media (max-width:${NAV_WIDE - 1}px){
.lc-top.sn{--sn-h:56px}
.sn .sn-in{padding:0 16px;gap:8px}
.sn nav.sn-nav,.sn .sn-wide{display:none}
.sn .sn-acts{gap:6px}
.sn details.sn-m{display:block;position:static}
.sn .sn-m>summary.sn-icon,.sn a.sn-acc,.sn a.sn-cta{min-height:44px}
.sn .sn-m>summary.sn-icon{width:44px;height:44px;border-color:transparent;color:var(--lc-text)}
.sn .sn-m[open] .sn-bars{display:none}.sn .sn-m[open] .sn-cross{display:block}
}
@media (min-width:640px) and (max-width:${NAV_WIDE - 1}px){.sn .sn-sheet nav{grid-template-columns:repeat(2,minmax(0,1fr));gap:24px 32px}.sn .sn-card>div{max-width:460px}}
@media (max-width:559px){.sn .sn-long{display:none}.sn .sn-short{display:inline}.sn a.sn-acc{padding:0 8px}.sn a.sn-cta{padding:0 13px}}
@media (max-width:439px){.sn a.sn-logo span{display:none}}
@media print{.lc-top.sn{display:none}}
`

/** The inline script of the static pages: behaviour.js, unchanged, and its start. `source` is that file's text. */
export const siteHeaderScript = (source: string): string =>
  `(function(){${source.replace(/^\s*\/\/.*$/gm, '').replace(/^export /m, '').replace(/^\s+/gm, '').trim()}
document.querySelectorAll('.sn').forEach(function(h){mountSiteHeader(h)})})()`
