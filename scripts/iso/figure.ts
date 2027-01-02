// Lays a scene out as (1) an HTML <figure> for the static landings — inline SVG
// drawing plus HTML notes, so the words stay readable and translatable at 375 px
// — or (2) one self-contained .svg file under public/images/explainers/.

import { f1 } from './iso-render'
import { drawingCss, MATERIALS, NEUTRAL, standaloneTokens, tones } from './palette'
import { buildScene, type Drawing, type Scene, type SceneId } from './scenes'
import { PLAYER_JS } from './player'
import { storyCss, unrole } from './stories'

// ── Motion ───────────────────────────────────────────────────────────────────
// Every scene tells its own short story (Scene.story, see stories.ts): 6-10 s,
// then it holds on the end state, with the note or step being told lit in sync.
// Only opacity, the individual translate / scale properties, stroke-dashoffset
// and one integer counter are animated, never `transform` (that would override
// the SVG transform attributes). Everything sits behind prefers-reduced-motion:
// no-preference and `.isx-on` (set by the player when the figure is on screen),
// so the static render IS the end state. This sheet holds the shared keyframes;
// each figure carries its own timeline in a small <style>.
const E = 'cubic-bezier(.2,.7,.2,1)'
const MOTION_CSS = [
  '.isx-fig{position:relative}',
  '.isx-ctl{position:absolute;bottom:10px;right:10px;display:flex;gap:6px;z-index:1}.isx-flowhead .isx-ctl{position:static;flex:none}',
  '.isx-ctl button{width:30px;height:30px;border-radius:50%;border:1px solid var(--lc-line);background:var(--lc-panel);color:var(--lc-text);font:600 13px/1 system-ui,sans-serif;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0}',
  '.isx-ctl button:focus-visible{outline:2px solid var(--lc-accent-text);outline-offset:2px}',
  '.isx-ctl [aria-pressed="true"] .ip,.isx-ctl [aria-pressed="false"] .ir{display:none}',
  '@media (prefers-reduced-motion:reduce){.isx-ctl{display:none}}.isx-fig:not(.isx-on) [data-isx-act="replay"]{display:none}',
  // marks that only exist while a story plays, and the "being told" highlight
  '.isx .r-ghost>*{opacity:0}.isx .r-fl{fill:none;stroke:var(--x-danger);stroke-width:2}.isx .r-snap{fill:var(--x-accent);fill-opacity:.14;stroke:var(--x-accent);stroke-width:2}',
  '.isx-notes li,.isx-flow li,.isx-card code{position:relative;isolation:isolate}',
  '.isx-notes li::after,.isx-flow li::after,.isx-card code::after{content:"";position:absolute;inset:-4px -8px;border-radius:8px;background:var(--lc-accent);opacity:0;z-index:-1;pointer-events:none}',
  '.isx-flow li::after{inset:-6px}',
  '.isx-bar i{transform-origin:left}.isx-legend b{font-variant-numeric:tabular-nums}',
  '.isx .pin,.isx .chip,.isx .chk,.isx .cl,.isx .marks,.isx .fr,.isx .zoom,.isx .dim,.isx .cam,.isx .r-fl{transform-box:fill-box;transform-origin:center}',
  '@property --isx-n{syntax:"<integer>";inherits:false;initial-value:0}',
  '.isx-paused,.isx-paused *,.isx-paused *::after{animation-play-state:paused!important}',
  '@keyframes isx-in{from{opacity:0}}',
  '@keyframes isx-rise{from{opacity:0;translate:0 14px}}',
  '@keyframes isx-pop{from{opacity:0;scale:.6}}',
  '@keyframes isx-note{from{opacity:.65}}',
  '@keyframes isx-side{from{opacity:0;translate:24px 0}}',
  '@keyframes isx-lit{0%,100%{opacity:0}25%,70%{opacity:.13}}',
  '@keyframes isx-pulse{0%,100%{opacity:1}35%{opacity:.3}}',
  '@keyframes isx-slide{from{translate:var(--dx,0) var(--dy,0);opacity:var(--o0,0)}}',
  '@keyframes isx-sep{from{translate:0 var(--y)}}',
  '@keyframes isx-draw{from{stroke-dasharray:400;stroke-dashoffset:400}to{stroke-dasharray:400;stroke-dashoffset:0}}',
  '@keyframes isx-grow{from{scale:0 1}}',
  '@keyframes isx-feed{0%{opacity:1;translate:0 0}45%{opacity:0;translate:var(--dx) var(--dy)}46%{opacity:0;translate:0 0}100%{opacity:1;translate:0 0}}',
  '@keyframes isx-ring{0%{opacity:.9;scale:.5}100%{opacity:0;scale:2.6}}',
  '@keyframes isx-flick{0%,100%{opacity:0}25%,70%{opacity:1}}',
  '@keyframes isx-gone{from{opacity:1}to{opacity:0;scale:.6}}',
].join('')
void E

const CTL: Record<string, [string, string, string]> = {
  en: ['Replay', 'Pause', 'Play'], es: ['Repetir', 'Pausa', 'Reproducir'], de: ['Wiederholen', 'Pause', 'Abspielen'], fr: ['Rejouer', 'Pause', 'Lecture'],
  pt: ['Repetir', 'Pausa', 'Reproduzir'], it: ['Ripeti', 'Pausa', 'Riproduci'], ca: ['Repeteix', 'Pausa', 'Reprodueix'], zh: ['重播', '暂停', '播放'], ja: ['もう一度', '一時停止', '再生'], th: ['เล่นซ้ำ', 'หยุดชั่วคราว', 'เล่น'],
}

function controls(lang: string): string {
  const [rp, pa, pl] = CTL[lang] ?? CTL.en
  return `<div class="isx-ctl"><button type="button" data-isx-act="toggle" aria-pressed="false" aria-label="${pa}" data-pause="${pa}" data-play="${pl}"><span class="ip" aria-hidden="true">❚❚</span><span class="ir" aria-hidden="true">▶</span></button><button type="button" data-isx-act="replay" aria-label="${rp}"><span aria-hidden="true">↻</span></button></div>`
}

/** Inline player script; include once per static page (explainerCss() pages). */
export const explainerScript = (): string => `<script>${PLAYER_JS}</script>`

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** CSS of the drawing marks (pins, clash spheres, zoom, frustum, motion). */
const MARKS_CSS = [
  '.isx .fc path{stroke-width:.7;stroke-opacity:.42;stroke-linejoin:round;vector-effect:non-scaling-stroke}',
  '.isx .sh{fill:var(--x-shadow);stroke:none!important}',
  '.isx .gh path{fill:var(--x-canvas);fill-opacity:.55;stroke:var(--x-text2)!important;stroke-opacity:.8!important;stroke-dasharray:5 4}',
  '.isx .ld{fill:none;stroke:var(--x-text2);stroke-width:1.2;vector-effect:non-scaling-stroke}',
  '.isx .pin .dot{fill:var(--x-text)}.isx .pin .bub{fill:var(--x-panel);stroke:var(--x-text2);stroke-width:1.5}',
  '.isx .pin text{fill:var(--x-text);font:600 15px/1 system-ui,-apple-system,"Segoe UI",sans-serif;text-anchor:middle}.isx .pin text.sm{font-size:11px;letter-spacing:.04em}',
  '.isx .pin.accent .bub{stroke:var(--x-accent)}.isx .pin.danger .bub{stroke:var(--x-danger)}.isx .pin.ok .bub{stroke:var(--x-ok)}',
  '.isx .pin.danger .dot{fill:var(--x-danger)}.isx .pin.accent .dot{fill:var(--x-accent)}.isx .pin.ok .dot{fill:var(--x-ok)}',
  '.isx .clh{fill:var(--x-canvas);fill-opacity:.85}.isx .clb{fill:var(--x-danger)}.isx .clc{fill:var(--x-white);fill-opacity:.55}',
  '.isx .zbg{fill:var(--x-canvas)}.isx .zr{fill:none;stroke:var(--x-text2);stroke-width:1.5}.isx .zr0{fill:none;stroke:var(--x-text2);stroke-width:1;stroke-dasharray:3 3}',
  '.isx .dim path{fill:none;stroke:var(--x-text);stroke-width:1.3}.isx .dim .ext{stroke:var(--x-text2);stroke-width:1;stroke-dasharray:2 2}.isx .dim text{fill:var(--x-text);paint-order:stroke;stroke:var(--x-canvas);stroke-width:4px;stroke-linejoin:round;font:600 14px/1 system-ui,-apple-system,"Segoe UI",sans-serif;text-anchor:start}.isx .zcap{fill:var(--x-text2);font:13px/1 system-ui,-apple-system,"Segoe UI",sans-serif;text-anchor:middle}',
  '.isx .tag rect{fill:var(--x-danger)}.isx .tag text{fill:var(--x-canvas);font:600 13px/1 system-ui,-apple-system,"Segoe UI",sans-serif;text-anchor:middle}',
  '.isx .frf{fill:var(--x-accent);fill-opacity:.12}.isx .frw{fill:none;stroke:var(--x-accent);stroke-width:1.5}.isx .frl{stroke:var(--x-accent);stroke-width:1.2;stroke-dasharray:4 3}',
  '.isx .cam rect,.isx .cam path{fill:var(--x-accent)}.isx .cam .lens{fill:var(--x-canvas)}',
  '.isx .tbg{fill:var(--x-canvas)}',
  '.isx .tol path{fill-opacity:.32;stroke-dasharray:3 3}.isx .tolh{fill:none;stroke:var(--x-danger);stroke-width:1;stroke-dasharray:4 3;vector-effect:non-scaling-stroke}',
  '.isx .vl{fill:none;stroke:var(--x-danger);stroke-width:1.4;stroke-dasharray:5 4;vector-effect:non-scaling-stroke}.isx .ring{fill:var(--x-canvas);stroke:var(--x-danger);stroke-width:2}',
  '.isx .arw{fill:none;stroke:var(--x-text2);stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}.isx .arw.ok{stroke:var(--x-ok)}.isx .arw.danger{stroke:var(--x-danger)}.isx .arw.accent{stroke:var(--x-accent)}',
  '.isx .win{fill:var(--x-panel);stroke:var(--x-line);stroke-width:1.5}.isx .wbar{fill:var(--x-line)}.isx .wdot{fill:var(--x-text2);opacity:.5}',
  '.isx .chip rect{fill:var(--x-panel);stroke:var(--x-text2);stroke-width:1.2}.isx .chip text{fill:var(--x-text);font:600 13px/1 system-ui,-apple-system,"Segoe UI",sans-serif;text-anchor:middle}.isx .chip.ok rect{stroke:var(--x-ok)}.isx .chip.danger rect{stroke:var(--x-danger)}.isx .chip.accent rect{stroke:var(--x-accent)}.isx .chip.warn rect{stroke:var(--x-warn)}',
  '.isx .chk{fill:var(--x-ok)}.isx .chk path{fill:none;stroke:var(--x-canvas);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}',
  '.isx text.st{fill:var(--x-text);font:600 15px/1.3 system-ui,-apple-system,"Segoe UI",sans-serif}.isx text.sb{fill:var(--x-text2);font:13px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif}.isx text.sk{fill:var(--x-accent);font:600 12px/1 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:.08em;text-transform:uppercase}',
].join('')

/** Layout of the HTML figure; colours from the landing tokens with fallbacks. */
const FIGURE_CSS = [
  '.isx-fig{margin:28px 0;padding:0;border:1px solid var(--lc-line);border-radius:12px;background:var(--lc-panel);overflow:hidden;color:var(--lc-text);text-align:left}',
  '.isx-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(250px,320px)}',
  '.isx-stage{position:relative;padding:20px 20px 48px;background:var(--lc-canvas);display:flex;align-items:center;justify-content:center}',
  '.isx-svg{display:block;width:100%;height:auto;max-height:min(60vh,440px);overflow:visible}',
  '.isx-side{padding:20px 20px 18px;border-left:1px solid var(--lc-line);display:flex;flex-direction:column;gap:14px;font-size:14px;line-height:1.5}',
  '.isx-k{margin:0;font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--lc-accent-text)}',
  '.isx-t{margin:2px 0 0;font-size:17px;line-height:1.3;font-weight:600;color:var(--lc-text)}',
  '.isx-d{margin:0;color:var(--lc-text-2)}',
  '.isx-notes{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:9px}',
  '.isx-notes li{display:grid;grid-template-columns:24px 1fr;gap:10px;align-items:start;color:var(--lc-text-2)}',
  '.isx-n{width:22px;height:22px;border-radius:50%;border:1.5px solid var(--lc-text-3);display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:600;color:var(--lc-text)}',
  '.isx-n.danger{border-color:var(--lc-danger)}.isx-n.ok{border-color:var(--lc-ok)}.isx-n.accent{border-color:var(--lc-accent-text)}.isx-n.blank{border-style:dashed}',
  '.isx-legend{margin:0;padding:12px 0 0;border-top:1px solid var(--lc-line);list-style:none;display:flex;flex-wrap:wrap;gap:8px 16px;font-size:13px;color:var(--lc-text-2)}',
  '.isx-legend li{display:flex;align-items:center;gap:7px}.isx-legend b{color:var(--lc-text);font-weight:600}',
  '.isx-cube{width:16px;height:16px;flex:none}',
  '.isx-card{border:1px solid var(--lc-line);border-radius:8px;padding:12px 14px;background:var(--lc-canvas);display:flex;flex-direction:column;gap:4px}',
  '.isx-card .isx-ct{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 10px;align-items:baseline;font-weight:600;color:var(--lc-text)}',
  '.isx-card code{font:12.5px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:var(--lc-text-2)}',
  '.isx-st{flex:none;font-size:12px;font-weight:600;padding:1px 8px;border-radius:999px;border:1px solid currentColor}.isx-st.danger{color:var(--lc-danger)}.isx-st.ok{color:var(--lc-ok)}',
  '.isx-thumb{display:block;width:100%;height:auto;border-radius:5px;margin-top:6px;border:1px solid var(--lc-line)}',
  '.isx-flow{list-style:none;margin:0;padding:16px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:22px;counter-reset:isx}',
  '.isx-flow li{position:relative;display:flex;flex-direction:column;gap:6px;counter-increment:isx}',
  '.isx-flow li+li::before{content:"";position:absolute;left:-17px;top:62px;width:10px;height:10px;border-top:2px solid var(--lc-text-3);border-right:2px solid var(--lc-text-3);transform:rotate(45deg)}',
  '.isx-flow .isx-mini{background:var(--lc-canvas);border-radius:8px;padding:6px}',
  '.isx-flow h4{margin:4px 0 0;font-size:15px;line-height:1.35;color:var(--lc-text)}.isx-flow h4::before{content:counter(isx) ". ";color:var(--lc-accent-text)}',
  '.isx-flow p{margin:0;font-size:13.5px;line-height:1.5;color:var(--lc-text-2)}',
  '.isx-bar{display:flex;height:6px;border-radius:3px;overflow:hidden;background:var(--lc-line)}.isx-bar i{display:block}',
  '.isx-flowhead{padding:18px 20px 0;display:flex;gap:16px;justify-content:space-between;align-items:flex-start}',
  '.isx-flow2{grid-template-columns:repeat(2,minmax(0,1fr))}.isx-flowfoot{padding:0 20px 16px}.isx-flowfoot .isx-legend{border-top:0;padding-top:0}',
    '.isx-chk{font:12.5px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:var(--lc-text-2)}',
  // stack the drawing above the notes when the figure itself is narrow (blog column, sidebars), whatever the viewport
  '.isx-fig{container-type:inline-size}@container (max-width:900px){.isx-grid{grid-template-columns:1fr}.isx-side{border-left:0;border-top:1px solid var(--lc-line)}}',
  '@media (max-width:860px){.isx-grid{grid-template-columns:1fr}.isx-side{border-left:0;border-top:1px solid var(--lc-line)}.isx-flow,.isx-flow2{grid-template-columns:1fr 1fr}.isx-flow li+li::before{display:none}}',
  '@media (max-width:520px){.isx-flow{gap:16px 10px;padding:14px}.isx-flow2{grid-template-columns:1fr}.isx-flow h4{font-size:13.5px}.isx-flow p{font-size:12.5px}.isx-stage{padding:14px 14px 46px}.isx-side{padding:16px}}',
  // on a phone the drawing shrinks: its numbers and labels grow back to a readable size (--isx-k, per drawing)
  '@container (max-width:520px){.isx .pin .bub,.isx .pin text{transform-box:fill-box;transform-origin:center;scale:var(--isx-k,1)}}',
].join('')

export function explainerCss(): string {
  return drawingCss() + MARKS_CSS + FIGURE_CSS + MOTION_CSS
}

/** Tiny isometric cube in a material's three tones (legend swatch). */
function cube(mat: string): string {
  if (mat === 'k') return `<svg class="isx-cube" viewBox="0 0 16 16" aria-hidden="true"><g class="isx"><path class="k" d="M2 3h12v10H2z"/></g></svg>`
  return `<svg class="isx-cube" viewBox="0 0 16 16" aria-hidden="true"><g class="isx"><path class="${mat}0" d="M8 1.5 14.5 5 8 8.5 1.5 5z"/><path class="${mat}1" d="M1.5 5 8 8.5V15L1.5 11.5z"/><path class="${mat}2" d="M14.5 5 8 8.5V15l6.5-3.5z"/></g></svg>`
}

function svgEl(d: Drawing, id: string, title: string, desc: string, cls = 'isx-svg'): string {
  const [x, y, w, h] = d.viewBox
  const k = Math.round(Math.min(2.2, Math.max(1, w / 420)) * 100) / 100
  return `<svg class="${cls}"${k > 1 ? ` style="--isx-k:${k}"` : ''} viewBox="${f1(x)} ${f1(y)} ${f1(w)} ${f1(h)}" role="img" aria-labelledby="${id}-t ${id}-d"><title id="${id}-t">${esc(title)}</title><desc id="${id}-d">${esc(desc)}</desc><defs>${d.defs}</defs><g class="isx">${d.body}</g></svg>`
}

/** A leading ✓ / ✗ of a property row in its own span, so the story can reveal it. */
const mark = (l: string) => l.replace(/^([✓✗])/, '<span class="isx-mk">$1</span>')

function sideHtml(s: Scene): string {
  const cards = s.cards.map((c) => `<div class="isx-card"><div class="isx-ct"><span>${c.n ? `#${c.n} ` : ''}${esc(c.title)}</span>${c.status ? `<span class="isx-st ${c.status.tone}">${esc(c.status.label)}</span>` : ''}</div>${c.lines.map((l) => (c.kind === 'rule' ? `<code>${mark(esc(l))}</code>` : `<span class="isx-d">${esc(l)}</span>`)).join('')}${c.thumb ?? ''}</div>`).join('')
  const notes = `<ol class="isx-notes">${s.notes.map((n) => `<li><span class="isx-n ${n.tone ?? ''}${n.n ? '' : ' blank'}">${n.n ?? ''}</span><span>${esc(n.text)}</span></li>`).join('')}</ol>`
  const legend = `<ul class="isx-legend">${s.legend.map((l) => `<li>${cube(l.mat)}${esc(l.label)}${l.count !== undefined ? ` <b>${l.count}</b>` : ''}</li>`).join('')}</ul>`
  return `<div class="isx-side"><div><p class="isx-k">${esc(s.kicker)}</p><p class="isx-t">${esc(s.title)}</p></div>${cards}${notes}${legend}</div>`
}

/** HTML <figure> for a static page. Include explainerCss() once per page. */
const figCache = new Map<string, string>()

export function explainerFigure(id: SceneId, lang = 'en'): string {
  const key = `${id}/${lang}`
  const hit = figCache.get(key)
  if (hit) return hit
  // the player script is guarded (window.__isx): several figures on a page bind once
  const out = figureOf(id, lang) + explainerScript()
  figCache.set(key, out)
  return out
}

const story = (s: Scene) => (s.story ? `<style>${storyCss(s.id, s.story)}</style>` : '')

function figureOf(id: SceneId, lang: string): string {
  const s = buildScene(id, lang)
  const fid = `isx-${id}-${lang}`
  if (s.steps) {
    const items = s.steps.map((st, i) => {
      const c = st.counts
      const tot = c ? c.pass + c.fail + c.untested || 1 : 1
      const bar = c ? `<div class="isx-bar" aria-hidden="true"><i style="width:${f1((c.pass / tot) * 100)}%;background:var(--lc-ok)"></i><i style="width:${f1((c.fail / tot) * 100)}%;background:var(--lc-danger)"></i></div>` : ''
      return `<li><div class="isx-mini">${svgEl(st.drawing, `${fid}-${i}`, st.title, st.body)}</div>${bar}<h4>${esc(st.title)}</h4><p>${esc(st.body)}</p></li>`
    }).join('')
    return `<figure class="isx-fig isx-fig-flow isx-s-${id}" data-isx aria-label="${esc(s.title)}">${story(s)}<div class="isx-flowhead"><div><p class="isx-t">${esc(s.title)}</p><p class="isx-d">${esc(s.desc)}</p></div>${controls(lang)}</div><ol class="isx-flow${s.cols === 2 ? ' isx-flow2' : s.cols === 4 ? ' isx-flow4' : ''}">${items}</ol>${s.notes.length || s.legend.length ? `<div class="isx-flowfoot">${s.legend.length ? `<ul class="isx-legend">${s.legend.map((l) => `<li>${cube(l.mat)}${esc(l.label)}${l.count !== undefined ? ` <b>${l.count}</b>` : ''}</li>`).join('')}</ul>` : ''}</div>` : ''}</figure>`
  }
  return `<figure class="isx-fig isx-fig-${id} isx-s-${id}" data-isx>${story(s)}<div class="isx-grid"><div class="isx-stage">${svgEl(s.drawing, fid, s.title, s.desc)}${controls(lang)}</div>${sideHtml(s)}</div></figure>`
}

// ── Blog fragment ────────────────────────────────────────────────────────────

/**
 * The landing roles (--lc-*) mapped onto the app's own theme tokens
 * (src/index.css), so the figure follows the blog's dark / .lp-light switch,
 * not the OS preference. No literal colour here.
 */
const HOST_CSS = [
  '.isx-host{--lc-canvas:var(--bg);--lc-panel:var(--surface);--lc-line:var(--border);--lc-text:var(--text);--lc-text-2:var(--text-secondary);--lc-text-3:var(--text-tertiary);--lc-accent:var(--accent);--lc-on-accent:var(--accent-contrast);--lc-accent-text:var(--accent);--lc-ok:var(--ok);--lc-warn:var(--warn);--lc-danger:var(--danger);--lc-shadow:var(--bg)}',
  '.lp-light .isx-host{--lc-shadow:var(--text)}',
  `.isx-host .isx.isx.isx{${NEUTRAL.dark}}.lp-light .isx-host .isx.isx.isx{${NEUTRAL.light}}`,
  '.isx-host .isx-fig{margin:0}',
].join('')

/** Self-contained HTML fragment (styles + figure) for a blog post. */
export function explainerFragment(id: SceneId, lang = 'en'): string {
  return `<style>${explainerCss()}${HOST_CSS}</style>${explainerFigure(id, lang)}`
}

// ── Standalone .svg ──────────────────────────────────────────────────────────

function wrap(text: string, max: number): string[] {
  const cjk = /[　-鿿฀-๿]/.test(text)
  if (cjk) { const out: string[] = []; for (let i = 0; i < text.length; i += Math.floor(max / 1.8)) out.push(text.slice(i, i + Math.floor(max / 1.8))); return out }
  const out: string[] = []
  let line = ''
  for (const w of text.split(/\s+/)) {
    if ((line + ' ' + w).trim().length > max) { if (line) out.push(line); line = w } else line = (line + ' ' + w).trim()
  }
  if (line) out.push(line)
  return out
}

/** One self-contained SVG (drawing + notes column). Theme follows prefers-color-scheme. */
export function explainerSvgFile(id: SceneId, lang = 'en'): string {
  const s = buildScene(id, lang)
  const css = explainerCss().replace(FIGURE_CSS, '').replace(MOTION_CSS, '')
  const bg = `${standaloneTokens()}.bgp{fill:var(--lc-panel)}.bgc{fill:var(--lc-canvas)}`
  const fid = `isxf-${id}`
  if (s.steps) {
    const W = 300, gap = 28, pad = 28
    const cells = s.steps.map((st, i) => {
      const [vx, vy, vw, vh] = st.drawing.viewBox
      const k = W / vw, h = vh * k
      const x = pad + i * (W + gap)
      const lines = wrap(st.body, 40)
      const arrow = i ? `<path class="ld" d="M${x - gap + 8} ${pad + 100}l8 8-8 8"/>` : ''
      return `${arrow}<g transform="translate(${x} ${pad + 44})"><rect class="bgc" width="${W}" height="${f1(h)}" rx="8"/><g transform="scale(${Math.round(k * 1000) / 1000}) translate(${f1(-vx)} ${f1(-vy)})">${unrole(st.drawing.body)}</g><text class="st" y="${f1(h + 28)}">${i + 1}. ${esc(st.title)}</text>${lines.map((l, j) => `<text class="sb" y="${f1(h + 50 + j * 18)}">${esc(l)}</text>`).join('')}</g>`
    })
    const H = 44 + Math.max(...s.steps.map((st) => (st.drawing.viewBox[3] * W) / st.drawing.viewBox[2])) + 130 + pad
    const Wt = pad * 2 + W * s.steps.length + gap * (s.steps.length - 1)
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Wt} ${H}" role="img" aria-labelledby="${fid}-t ${fid}-d"><title id="${fid}-t">${esc(s.title)}</title><desc id="${fid}-d">${esc(s.desc)}</desc><style>${css}${bg}</style><defs>${s.steps.map((st) => st.drawing.defs).join('')}</defs><rect class="bgp" width="100%" height="100%"/><g class="isx"><text class="st" x="${pad}" y="${pad + 14}">${esc(s.title)}</text>${cells.join('')}</g></svg>`
  }
  const [vx, vy, vw, vh] = s.drawing.viewBox
  const SIDE = 400
  const lines: string[] = []
  let y = 40
  const push = (cls: string, text: string, max = 44, lh = 20) => { for (const l of wrap(text, max)) { lines.push(`<text class="${cls}" x="${f1(vx + vw + 28)}" y="${f1(vy + y)}">${esc(l)}</text>`); y += lh } }
  push('sk', s.kicker, 60, 26)
  push('st', s.title, 38, 22); y += 8
  for (const c of s.cards) { push('st', (c.n ? `#${c.n} ` : '') + c.title + (c.status ? ` · ${c.status.label}` : ''), 40, 22); for (const l of c.lines) push('sb', l, 48, 19); y += 8 }
  for (const n of s.notes) push('sb', `${n.n ? n.n + '. ' : '• '}${n.text}`, 48, 19)
  y += 12
  s.legend.forEach((l) => { lines.push(`<g transform="translate(${f1(vx + vw + 28)} ${f1(vy + y - 12)})"><path class="${l.mat === 'k' ? 'k' : l.mat + '0'}" d="M0 0h14v14H0z"/></g><text class="sb" x="${f1(vx + vw + 50)}" y="${f1(vy + y)}">${esc(l.label)}${l.count !== undefined ? ` · ${l.count}` : ''}</text>`); y += 22 })
  const H = Math.max(vh, y + 20)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f1(vx)} ${f1(vy)} ${f1(vw + SIDE)} ${f1(H)}" role="img" aria-labelledby="${fid}-t ${fid}-d"><title id="${fid}-t">${esc(s.title)}</title><desc id="${fid}-d">${esc(s.desc)}</desc><style>${css}${bg}</style><defs>${s.drawing.defs}</defs><rect class="bgc" x="${f1(vx)}" y="${f1(vy)}" width="${f1(vw)}" height="${f1(H)}"/><rect class="bgp" x="${f1(vx + vw)}" y="${f1(vy)}" width="${SIDE}" height="${f1(H)}"/><g class="isx">${unrole(s.drawing.body)}${lines.join('')}</g></svg>`
}

export const MATERIAL_KEYS = Object.keys(MATERIALS)
export { tones }
