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
import { SITE_THEMES as THEMES } from '../../theme/site-tokens'
import { LANG_NAMES, NAV_COPY, NAV_HINTS, NAV_LANGS, type NavKey, type NavLang } from './copy'

export { THEMES }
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

export interface NavLink { href: string; label: string; hint: string }
export interface NavGroup { label: string; links: NavLink[] }

export function siteNav(l: NavLang): { groups: NavGroup[]; pricing: NavLink } {
  const c = NAV_COPY[l], at = (s: Slugs) => `${homePath(l)}${s[l]}/`
  const link = (key: NavKey, href: string): NavLink => ({ href, label: c[key], hint: NAV_HINTS[l][key] })
  return {
    groups: [
      { label: c.product, links: [
        link('validator', `/${validatorPath(l)}`), link('editor', at(EDITOR)),
        link('integrations', integrationsPath(l)), link('sdk', l === 'en' ? '/sdk/' : `/sdk/${l}/`) ] },
      { label: c.solutions, links: [
        link('contractors', at(CONTRACTORS)), link('engineering', at(ENGINEERING)),
        link('delivery', at(DELIVERY)), link('cde', at(CDE)) ] },
      { label: c.resources, links: [
        link('guides', `${homePath(l)}fix/`), link('blog', blogPath(l)), link('examples', at(EXAMPLES)),
        link('videos', `${homePath(l)}${l === 'it' ? 'video' : 'videos'}/`), link('help', helpPath(null, l)) ] },
    ],
    pricing: link('pricing', pricingPath(l)),
  }
}

// ── HTML ─────────────────────────────────────────────────────────────────────
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const icon = (d: string, size = 20) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="${d}"/></svg>`
const CARET = icon('m7 10 5 5 5-5', 16)
/** Three bars that turn into the cross that closes the menu. */
const BARS = '<svg class="sn-bars" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/></svg>'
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
  const a = (n: NavLink, cls = '', hint = false) => `<a${cls ? ` class="${cls}"` : ''} href="${n.href}"${here(n.href) ? ` aria-current="${path === n.href ? 'page' : 'true'}"` : ''}>${hint ? `<span>${esc(n.label)}</span><small>${esc(n.hint)}</small>` : esc(n.label)}</a>`
  const list = (g: NavGroup, hint = false) => `<ul>${g.links.map((n) => `<li>${a(n, '', hint)}</li>`).join('')}</ul>`
  const themeBtn = theme ? `<button type="button" class="sn-icon" data-sn-theme aria-label="${esc(c.theme)}" title="${esc(c.theme)}">${DIAL}</button>` : ''
  const langBox = `<label class="sn-lang"><span>${esc(c.language)}</span><select aria-label="${esc(c.language)}">${NAV_LANGS.map((x) => `<option value="${x}" lang="${x}"${x === l ? ' selected' : ''}>${LANG_NAMES[x]}</option>`).join('')}</select>${CARET}</label>`
  return `<header class="lc-top sn" data-landing-chrome>${app ? '' : `<script data-sn>${ACCOUNT_SCRIPT}</script>`}
    <div class="sn-in">
      <a href="${homePath(l)}" class="sn-logo" aria-label="IFC Viewer">${LOGO}<span>IFC Viewer</span></a>
      <nav class="sn-nav" aria-label="${esc(c.main)}">
        ${nav.groups.map((g) => `<details class="sn-d"><summary class="sn-s${g.links.some((n) => here(n.href)) ? ' sn-here' : ''}">${esc(g.label)}${CARET}</summary><div class="sn-pop">${list(g, true)}</div></details>`).join('\n        ')}
        ${a(nav.pricing, 'sn-s')}
      </nav>
      <div class="sn-acts">
        <div class="sn-wide">${langBox}${themeBtn}</div>
        <a class="sn-acc sn-out" href="${SIGN_IN}" rel="nofollow">${esc(c.signIn)}</a>
        <a class="sn-acc sn-has" href="${DASHBOARD}" rel="nofollow"${path === DASHBOARD ? ' aria-current="page"' : ''}>${PERSON}<span>${esc(c.dashboard)}</span></a>
        <a class="sn-cta m-press" href="${homePath(l)}" data-sn-open aria-label="${esc(c.open)}"><span class="sn-long">${esc(c.open)}</span><span class="sn-short">${esc(c.openShort)}</span></a>
        <details class="sn-d sn-m"><summary class="sn-icon" aria-label="${esc(c.menu)}">${BARS}</summary>
          <div class="sn-sheet">
            <div class="sn-card sn-out"><p>${esc(c.accountWhy)}</p><div><a class="sn-btn sn-main" href="${SIGN_IN}" rel="nofollow">${esc(c.signIn)}</a><a class="sn-btn" href="${SIGN_UP}" rel="nofollow">${esc(c.create)}</a></div></div>
            <div class="sn-card sn-has"><div><a class="sn-btn sn-main" href="${DASHBOARD}" rel="nofollow">${esc(c.dashboard)}</a><a class="sn-btn" href="${ACCOUNT}" rel="nofollow">${esc(c.profile)}</a></div></div>
            <nav aria-label="${esc(c.main)}">
              ${nav.groups.map((g) => `<section><p class="sn-h">${esc(g.label)}</p>${list(g)}</section>`).join('\n              ')}
              <section class="sn-row"><ul><li>${a(nav.pricing, '', true)}</li></ul></section>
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
const block = (t: Record<string, string>) => Object.entries(t).map(([k, x]) => `--lc-${k}:${x}`).join(';')

/** Width from which every group fits on the bar in all ten languages. */
export const NAV_WIDE = 1120

export const SITE_HEADER_CSS = `
.lc-top.sn{${block(THEMES.dark)};--r-ctl:8px;--sn-h:64px;--sn-hover:color-mix(in srgb,var(--lc-ink) 6%,transparent);--sn-in:cubic-bezier(.22,1,.36,1);--sn-sheet:cubic-bezier(.32,.72,0,1);color-scheme:dark;position:sticky;top:0;z-index:50;display:block;margin:0;padding:0;width:auto;max-width:none;text-align:left;background:var(--lc-canvas);border:0;border-bottom:1px solid var(--lc-line);color:var(--lc-text);font-family:'Geist',-apple-system,BlinkMacSystemFont,'Noto Sans',sans-serif;font-size:15px;line-height:1.3;letter-spacing:normal;-webkit-tap-highlight-color:transparent}
@media (prefers-color-scheme: light){:root:not([data-theme="dark"]) .lc-top.sn{${block(THEMES.light)};color-scheme:light}}
:root[data-theme="light"] .lc-top.sn{${block(THEMES.light)};color-scheme:light}
.sn *{box-sizing:border-box}
.sn .sn-in{max-width:1256px;height:var(--sn-h);margin:0 auto;padding:0 max(28px,env(safe-area-inset-right)) 0 max(28px,env(safe-area-inset-left));display:flex;align-items:center;gap:28px}
.sn svg{flex:none;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}
.sn .sn-mark rect{fill:var(--lc-accent);stroke:none}.sn .sn-mark path{stroke:var(--lc-on-accent);stroke-width:1.6}
.sn .sn-dial{stroke-width:1.5}.sn .sn-dial path{fill:currentColor;stroke:none}
.sn a.sn-logo{display:inline-flex;align-items:center;gap:10px;min-height:44px;color:var(--lc-text);font-size:15px;font-weight:650;letter-spacing:-.01em;text-decoration:none;white-space:nowrap}
.sn nav.sn-nav{display:flex;align-items:stretch;align-self:stretch;gap:0;margin:0;padding:0;max-width:none}
.sn details.sn-d{position:relative;margin:0;padding:0;border:0;border-radius:0;background:none}
.sn .sn-nav>details{display:flex;align-items:stretch}
.sn .sn-d>summary{list-style:none;cursor:pointer;margin:0;-webkit-user-select:none;user-select:none}
.sn .sn-d>summary::-webkit-details-marker{display:none}
.sn .sn-d>summary::before{content:none}
.sn .sn-s,.sn .sn-d>summary.sn-s{position:relative;display:inline-flex;align-items:center;gap:4px;height:100%;padding:0 13px;border:0;background:none;color:var(--lc-text-2);font-size:14px;font-weight:500;text-decoration:none;white-space:nowrap;transition:color 160ms ease}
.sn .sn-s svg{margin-right:-3px;opacity:.7;transition:transform 240ms var(--sn-in)}.sn .sn-d[open]>.sn-s svg{transform:rotate(180deg)}
.sn .sn-d[open]>.sn-s,.sn .sn-s.sn-here,.sn .sn-s[aria-current]{color:var(--lc-text)}
.sn .sn-s::after,.sn .sn-d>summary.sn-s::after{content:"";position:absolute;left:13px;right:13px;bottom:14px;width:auto;height:2px;margin:0;border:0;border-radius:1px;background:var(--lc-accent-text);transform:scaleX(0);transform-origin:0 50%;transition:transform 240ms var(--sn-in)}
.sn .sn-d>summary.sn-s.sn-here::after,.sn a.sn-s[aria-current]::after{transform:none}
.sn .sn-pop{position:absolute;top:calc(100% + 7px);left:-3px;z-index:1;width:336px;padding:6px;border:1px solid var(--lc-line);border-radius:14px;background:var(--lc-panel);box-shadow:0 1px 2px color-mix(in srgb,var(--lc-shadow) 8%,transparent),0 20px 44px -18px color-mix(in srgb,var(--lc-shadow) 38%,transparent);transform-origin:48px 0}
.sn ul{list-style:none;margin:0;padding:0}.sn li{margin:0;padding:0}
.sn li>a{position:relative;display:flex;flex-direction:column;justify-content:center;min-height:56px;padding:8px 12px;border-radius:9px;color:var(--lc-text);font-size:14px;font-weight:550;line-height:1.35;text-decoration:none;transition:background-color 120ms ease}
.sn li>a small{margin-top:1px;color:var(--lc-text-3);font-size:13px;font-weight:400;line-height:1.4}
.sn li>a[aria-current]{color:var(--lc-accent-text)}
.sn .sn-pop li>a[aria-current]{background:color-mix(in srgb,var(--lc-accent) 10%,transparent)}
.sn .sn-acts{display:flex;align-items:center;gap:6px;margin-left:auto}
.sn .sn-wide{display:flex;align-items:center;gap:2px;margin-right:6px}
.sn .sn-icon,.sn .sn-d>summary.sn-icon{display:inline-flex;align-items:center;justify-content:center;flex:none;width:36px;height:36px;margin:0;padding:0;border:0;border-radius:var(--r-ctl);background:none;color:var(--lc-text-2);cursor:pointer}
.sn .sn-lang{position:relative;display:inline-flex;align-items:center;gap:12px;margin:0;color:var(--lc-text-2)}.sn .sn-lang[hidden]{display:none}
.sn .sn-lang>svg{position:absolute;right:9px;top:50%;margin-top:-8px;opacity:.7;pointer-events:none}
.sn .sn-wide .sn-lang>span{display:none}
.sn .sn-lang select{-webkit-appearance:none;appearance:none;field-sizing:content;height:36px;width:auto;max-width:140px;margin:0;padding:0 28px 0 10px;border:0;border-radius:var(--r-ctl);background:none;color:inherit;font:inherit;font-size:14px;font-weight:500;cursor:pointer}
.sn .sn-lang option{background-color:var(--lc-panel);color:var(--lc-text)}
.sn a.sn-acc{position:relative;display:inline-flex;align-items:center;gap:7px;height:38px;padding:0 12px;border-radius:var(--r-ctl);color:var(--lc-text);font-size:14px;font-weight:600;text-decoration:none;white-space:nowrap}
.sn a.sn-acc[aria-current]{color:var(--lc-accent-text)}
.sn a.sn-cta{position:relative;display:inline-flex;align-items:center;height:38px;padding:0 16px;border-radius:var(--r-ctl);background:var(--lc-accent);color:var(--lc-on-accent);font-size:14px;font-weight:600;text-decoration:none;white-space:nowrap}
.sn .sn-short,.sn .sn-m,.sn .sn-has,.sn a.sn-acc.sn-has{display:none}
:root[data-acct="in"] .sn .sn-out,:root[data-acct="off"] .sn .sn-out{display:none}
:root[data-acct="in"] .sn a.sn-acc.sn-has{display:inline-flex}:root[data-acct="in"] .sn .sn-card.sn-has{display:block}
.sn a:focus-visible,.sn summary:focus-visible,.sn button:focus-visible,.sn select:focus-visible{outline:2px solid var(--lc-accent-text);outline-offset:2px}
.sn .sn-nav .sn-s:focus-visible{outline-offset:-6px;border-radius:12px}
@media (hover:hover){
.sn .sn-s:hover{color:var(--lc-text)}.sn .sn-lang:hover{color:var(--lc-text)}
.sn a.sn-acc:hover,.sn .sn-icon:hover,.sn .sn-lang select:hover,.sn li>a:not([aria-current]):hover{background-color:var(--sn-hover)}
.sn .sn-icon:hover{color:var(--lc-text)}
.sn a.sn-cta:hover,.sn a.sn-main:hover{filter:brightness(.92)}
.sn a.sn-btn:not(.sn-main):hover{background-color:var(--sn-hover)}
}
.sn .sn-bars path{transform-origin:12px 12px;transition:transform 280ms var(--sn-sheet),opacity 120ms ease}
.sn .sn-m[open] .sn-bars path:nth-child(1){transform:translateY(5px) rotate(45deg)}
.sn .sn-m[open] .sn-bars path:nth-child(2){opacity:0;transform:scaleX(.3)}
.sn .sn-m[open] .sn-bars path:nth-child(3){transform:translateY(-5px) rotate(-45deg)}
.sn .sn-sheet{position:absolute;top:100%;left:0;right:0;height:calc(100vh - var(--sn-h));height:calc(100dvh - var(--sn-h));overflow-y:auto;overscroll-behavior:contain;padding:12px max(16px,env(safe-area-inset-right)) calc(24px + env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));background:var(--lc-canvas)}
.sn .sn-sheet nav{display:grid;gap:14px;margin:18px 0 0;padding:0;max-width:none}
.sn .sn-sheet section{margin:0;padding:0;border:0}
.sn .sn-h{margin:0 0 2px;padding:0 12px;color:var(--lc-text-3);font-size:13px;font-weight:500;line-height:1.5}
.sn .sn-sheet ul{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 4px}
.sn .sn-sheet li>a{height:100%;min-height:44px;padding:8px 12px;font-size:16px;font-weight:500;line-height:1.25;letter-spacing:-.005em;overflow-wrap:anywhere}
.sn .sn-sheet li>a[aria-current]::before{content:"";position:absolute;left:0;top:50%;width:3px;height:20px;margin-top:-10px;border-radius:2px;background:var(--lc-accent-text)}
.sn .sn-sheet .sn-row{padding-top:10px;border-top:1px solid var(--lc-line)}
.sn .sn-sheet .sn-row ul{display:block}
.sn .sn-sheet .sn-row li>a small{margin-top:2px;letter-spacing:normal}
.sn .sn-card{padding:16px;border:1px solid var(--lc-line);border-radius:14px;background:var(--lc-panel)}
.sn .sn-card p{margin:0 0 12px;color:var(--lc-text-2);font-size:14px;line-height:1.45;text-wrap:pretty}
.sn .sn-card>div{display:flex;flex-wrap:wrap;gap:8px}
.sn a.sn-btn{flex:1 1 auto;display:flex;align-items:center;justify-content:center;min-height:44px;padding:6px 10px;border:1px solid var(--lc-line);border-radius:var(--r-ctl);color:var(--lc-text);font-size:15px;font-weight:600;line-height:1.2;text-align:center;text-decoration:none}
.sn a.sn-btn.sn-main{border-color:transparent;background:var(--lc-accent);color:var(--lc-on-accent)}
.sn .sn-prefs{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:10px;padding:10px 4px 0 12px;border-top:1px solid var(--lc-line);color:var(--lc-text-2);font-size:15px}
.sn .sn-prefs select{height:44px;max-width:190px;font-size:16px;color:var(--lc-text)}
.sn .sn-prefs .sn-icon{width:44px;height:44px;margin-left:auto}
@media (max-width:${NAV_WIDE - 1}px){
.lc-top.sn{--sn-h:56px}
.sn .sn-in{padding:0 max(8px,env(safe-area-inset-right)) 0 max(16px,env(safe-area-inset-left));gap:8px}
.sn nav.sn-nav,.sn .sn-wide{display:none}
.sn .sn-acts{gap:4px}
.sn details.sn-m{display:block;position:static}
.sn .sn-m>summary.sn-icon{width:44px;height:44px;color:var(--lc-text)}
.sn a.sn-acc,.sn a.sn-cta{height:36px}
.sn a.sn-acc::after,.sn a.sn-cta::after{content:"";position:absolute;inset:-4px 0}
.sn a.sn-acc{transition:opacity 160ms ease}
.sn .sn-acts:has(.sn-m[open]) a.sn-acc{opacity:0;visibility:hidden}
}
@media (min-width:640px) and (max-width:${NAV_WIDE - 1}px){
.sn .sn-in{padding:0 max(18px,env(safe-area-inset-right)) 0 max(28px,env(safe-area-inset-left))}
.sn .sn-sheet{padding-left:max(28px,env(safe-area-inset-left));padding-right:max(28px,env(safe-area-inset-right))}
:root:not([data-acct="in"]):not([data-acct="off"]) .sn .sn-card.sn-out,:root[data-acct="in"] .sn .sn-card.sn-has{display:flex;align-items:center;justify-content:space-between;gap:24px}
.sn .sn-card p{margin:0}.sn .sn-card>div{display:flex;flex:none}.sn a.sn-btn{padding:6px 18px}
.sn .sn-sheet nav{grid-template-columns:repeat(3,minmax(0,1fr));gap:20px 16px}
.sn .sn-sheet ul{display:block}
.sn .sn-sheet .sn-row{grid-column:1/-1}
}
@media (max-width:559px){.sn .sn-long{display:none}.sn .sn-short{display:inline}.sn a.sn-acc{padding:0 9px}.sn a.sn-cta{padding:0 14px}}
@media (max-width:439px){.sn a.sn-logo span{display:none}}
@media (max-width:359px){.sn .sn-sheet li>a{font-size:15px;padding:8px 10px}.sn .sn-h{padding:0 10px}.sn a.sn-acc{font-size:13px;padding:0 6px}.sn a.sn-acc svg{display:none}}
@media (prefers-reduced-motion:no-preference){
.sn .sn-d::details-content{transition:content-visibility 160ms allow-discrete}
.sn .sn-pop{opacity:0;transform:translateY(-4px) scale(.98);transition:opacity 140ms ease,transform 160ms var(--sn-in);pointer-events:none}
.sn .sn-d[open]>.sn-pop{opacity:1;transform:none;transition:opacity 160ms ease,transform 240ms var(--sn-in);pointer-events:auto}
.sn .sn-nav[data-dir] .sn-d:not([open])>.sn-pop{transition:none}.sn .sn-nav[data-dir] .sn-d[open]>.sn-pop{transition:transform 260ms var(--sn-in)}
.sn .sn-sheet{opacity:0;transition:opacity 160ms ease}
.sn .sn-m[open]>.sn-sheet{opacity:1;transition:opacity 180ms ease}
.sn .sn-m[open] .sn-sheet>*,.sn .sn-m[open] .sn-sheet section{animation:sn-rise 320ms var(--sn-sheet) backwards}
.sn .sn-m[open] .sn-sheet section:nth-of-type(2){animation-delay:25ms}.sn .sn-m[open] .sn-sheet section:nth-of-type(3){animation-delay:50ms}.sn .sn-m[open] .sn-sheet section:nth-of-type(4){animation-delay:75ms}
@starting-style{
.sn .sn-d[open]>.sn-pop{opacity:0;transform:translateY(-6px) scale(.97)}
.sn .sn-nav[data-dir="next"] .sn-d[open]>.sn-pop{opacity:1;transform:translateX(-18px)}.sn .sn-nav[data-dir="prev"] .sn-d[open]>.sn-pop{opacity:1;transform:translateX(18px)}
.sn .sn-m[open]>.sn-sheet{opacity:0}
}
@supports (animation-timeline:scroll()){.lc-top.sn{animation:sn-line linear both;animation-timeline:scroll(nearest);animation-range:0 48px}.lc-top.sn:has(.sn-m[open]){animation:none}}
}
@keyframes sn-rise{from{opacity:0;transform:translateY(10px)}}
@keyframes sn-line{from{border-bottom-color:transparent}to{border-bottom-color:var(--lc-line)}}
@media (forced-colors:active){.sn .sn-s::after{background:Highlight}.sn a.sn-cta,.sn a.sn-btn{border:1px solid ButtonText}}
@media print{.lc-top.sn{display:none}}
`

/** The inline script of the static pages: behaviour.js, unchanged, and its start. `source` is that file's text. */
export const siteHeaderScript = (source: string): string =>
  `(function(){${source.replace(/^\s*\/\/.*$/gm, '').replace(/^export /m, '').replace(/^\s+/gm, '').trim()}
document.querySelectorAll('.sn').forEach(function(h){mountSiteHeader(h)})})()`
