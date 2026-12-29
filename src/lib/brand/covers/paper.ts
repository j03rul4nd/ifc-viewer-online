// What every cover is made with: millimetres of an A4 with its margins (nothing
// goes to the edge: an office printer cannot), letters that fit their place, the
// logo as it can be seen on its ground, and only facts that somebody gave.

import { accentOf, mix, type Accent } from '../accent'
import { logoCss, logoOn } from '../logo-on'
import type { Look } from '../look'

/** What is inside the margins of 14 mm. */
export const W = 182, H = 266
export interface CoverFacts {
  /** What paper it is: "Minutes". */
  title: string
  project: string; client: string; version: string; date: string; who: string; company: string
  /** The day of the paper, for a cover that is led by it. */
  day?: string
  /** A picture of the model or a photo of the site, inside the paper itself. */
  picture: string
}
/** The names of the facts, in the language of the paper. */
export interface CoverWords { project: string; client: string; version: string; date: string; who: string; document: string }
export interface Kit {
  f: CoverFacts; w: CoverWords; lang: string; a: Accent
  /** The colour of the company in its palest, for a ground that is not white. */
  pale: string
  /** Its logo, as high and as wide as there is room, on that ground. Its name when there is no logo. */
  logo: (h: number, w: number, on?: string, end?: boolean) => string
  /** The picture in its frame, or the pale ground with the logo. */
  picture: (w: number, h: number) => string
  /** The facts that there are, with their names. */
  facts: (...l: Array<keyof CoverWords>) => Array<[string, string]>
}

export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
const WIDE = /[\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef\u3040-\u30ff]/
/** Between two signs that are not parted: 27日. */
const JOIN = '\u2060'
const oneDay = (d: string): string => d.replace(/(\d)(?=[年月日])|[年月](?=\d)/g, `$&${JOIN}`)
/** How wide a word is in bold, in letters of its own size. A guess on the safe side: the computer that prints has its own letters. */
const wide = (s: string): number => { let n = 0; for (const c of s) n += c === JOIN ? 0 : WIDE.test(c) ? 1.02 : /[\p{Lu}MWm@%&]/u.test(c) ? 0.78 : /[iljt.,:;' ]/.test(c) ? 0.36 : 0.63; return n }
/** The biggest size, in millimetres, at which a text goes in its place. Words are not cut, except the ones of a language that has no spaces. */
export function fit(text: string, w: number, h: number, most: number, line = 1.12): number {
  const words = text.split(/\s+/).filter(Boolean)
  for (let s = most; s > 2.4; s -= 0.2) {
    let lines = 1, at = 0, ok = true
    for (const x of words) {
      const n = wide(x) * s
      if (n > w) { if (!WIDE.test(x) || x.includes(JOIN)) { ok = false; break } lines += Math.floor((at + n) / w); at = (at + n) % w; continue }
      const next = at ? at + 0.33 * s + n : n
      if (next > w) { lines++; at = n } else at = next
    }
    if (ok && lines * s * line <= h) return s
  }
  return 2.4
}
const u = (n: number): string => `calc(var(--u)*${Math.round(n * 100) / 100})`
export { u }
/** Letters of a size in millimetres. */
export const at = (mm: number, more = ''): string => `font-size:${u(mm)};${more}`
/** A box in its place. */
export const box = (x: number, y: number, w: number, h: number, more: string, inside: string): string => `<div style="position:absolute;left:${u(x)};top:${u(y)};width:${u(w)};height:${u(h)};box-sizing:border-box;${more}">${inside}</div>`
export const name = (f: CoverFacts, w: number, h: number, most: number, more = ''): string => `<div style="${at(fit(f.project || f.title, w, h, most), `line-height:1.12;text-wrap:balance;${more}`)}">${esc(f.project || f.title)}</div>`
export const rows = (l: Array<[string, string]>, size: number, how: { gap?: number; line?: string; label?: number } = {}): string => l.map(([k, v], i) => `<div style="display:grid;grid-template-columns:${u(how.label ?? 34)} minmax(0,1fr);gap:${u(4)};padding:${u(how.gap ?? 2)} 0;${how.line && i ? `border-top:${u(0.2)} solid ${how.line};` : ''}${at(size)}"><span style="color:#5f5f63">${esc(k)}</span><span style="font-weight:600;overflow-wrap:anywhere">${esc(v)}</span></div>`).join('') // theme-allow-color: printed on white paper
/** `w`: how wide it is. A long word is written smaller and never leaves one letter below. */
export const column = (l: Array<[string, string]>, most: number, w: number, soft = '#5f5f63', gap = 5): string => l.map(([k, v], i) => { const size = Math.max(2.7, Math.min(most, ...v.split(/\s+/).filter((x) => x && !WIDE.test(x)).map((x) => w / wide(x)))); return `<div style="${i ? `margin-top:${u(gap)};` : ''}"><div style="${at(most * 0.86)}color:${soft}">${esc(k)}</div><div style="${at(size, 'font-weight:600;line-height:1.3;overflow-wrap:anywhere;text-wrap:balance;')}">${esc(v)}</div></div>` }).join('') // theme-allow-color: printed on white paper

export function kitOf(given: CoverFacts, w: CoverWords, lang: string, brand: { name: string; logo?: string; accent?: string; look?: Look }): Kit {
  const f = { ...given, date: oneDay(given.date) }
  const a = accentOf(brand.accent ?? '#1b1b1d', 'light'), pale = mix(a.fill, '#ffffff', 0.09) // theme-allow-color: paper
  const logo: Kit['logo'] = (h, most, on = '#ffffff', end) => (brand.logo // theme-allow-color: paper
    ? `<img src="${esc(brand.logo)}" alt="${esc(brand.name)}" style="display:block;max-height:${u(h)};max-width:${u(most)};box-sizing:border-box;${end ? 'margin-left:auto;' : ''}${logoCss(brand.look, on)}">`
    : `<div style="${at(fit(brand.name, most, h, h * 0.7), `font-weight:700;line-height:1.1;${end ? 'text-align:right;' : ''}`)}">${esc(brand.name)}</div>`)
  return {
    f, w, lang, a, pale, logo,
    picture: (x, y) => (f.picture ? `<img src="${esc(f.picture)}" alt="" style="display:block;width:${u(x)};height:${u(y)};object-fit:cover">`
      // Nothing to show is not said with the same logo twice: it is only the ground, with a piece of it, very big and very quiet.
      : `<div style="position:relative;overflow:hidden;width:${u(x)};height:${u(y)};background:${pale}">${brand.logo ? `<img src="${esc(brand.logo)}" alt="" style="position:absolute;left:${u(x * 0.12)};top:${u(y * 0.2)};height:${u(y * 1.1)};max-width:none;opacity:.09;${logoOn(brand.look, pale) === 'ink' ? 'filter:brightness(0)' : ''}">` : ''}</div>`),
    facts: (...l) => l.flatMap((k): Array<[string, string]> => { const v = k === 'document' ? f.title : f[k]; return v ? [[w[k], v]] : [] }),
  }
}
