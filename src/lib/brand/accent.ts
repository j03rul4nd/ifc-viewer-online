// ─── A brand's colour, made readable (docs/YOURS.md) ─────────────────────────
// From one colour, the few the workspace draws with, in light and in dark: text
// reaches 4.5 and controls 3 on every ground there is. The brand's own colour is
// kept wherever it can be read; where it was moved it is said, and both are shown.
// Pure. The states (danger, warning, ok) are never touched.

import { hexToOklch, oklchToHex } from '../client-pages/config'
import { contrastRatio, luminance, textOn } from './contrast'

export type Theme = 'light' | 'dark'
export const THEMES: readonly Theme[] = ['light', 'dark']

/** What the workspace is drawn on (kit/ground.css, index.css): accent.test.ts reads those files and compares. */
// theme-allow-color: a copy of the tokens, to measure against them
export const GROUNDS: Record<Theme, { bg: string; surface: string; raised: string; border: string; text: string; dim: string; faint: string; more: readonly string[] }> = {
  light: { bg: '#f4f4f4', surface: '#ffffff', raised: '#e9e9ea', border: '#dcdcde', text: '#1b1b1d', dim: '#4a4a4d', faint: '#5f5f63', more: ['#f1f0ed', '#f7f6f3', '#eeede9'] }, // theme-allow-color: see above
  dark: { bg: '#141415', surface: '#1f1f21', raised: '#2c2c2f', border: '#333336', text: '#ededef', dim: '#b0b0b5', faint: '#9d9da3', more: ['#100f0c', '#181714', '#21201d'] }, // theme-allow-color: see above
}

const channels = (h: string): number[] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
/** `a` over `b`, as much of it as `part`. */
export const mix = (a: string, b: string, part: number): string => { const y = channels(b); return `#${channels(a).map((c, i) => Math.round(c * part + y[i] * (1 - part)).toString(16).padStart(2, '0')).join('')}` }
const least = (c: string, grounds: readonly string[]): number => Math.min(...grounds.map((g) => contrastRatio(c, g)))
export const groundsOf = (t: Theme): string[] => { const g = GROUNDS[t]; return [g.bg, g.surface, g.raised, ...g.more] }

export const TEXT_MIN = 4.5, CONTROL_MIN = 3
/** With less than this of colour it is a grey: a brand of black letters. */
export const GREY = 0.02

export interface Accent {
  /** What is filled: the main button, a switch that is on. */
  fill: string
  /** The letters on it. */
  on: string
  /** The line round it, when it alone is not told apart from the ground (a yellow on white); the same colour when it is. */
  edge: string
  /** Lines, rings, ticks and bars. */
  accent: string
  /** Links and what is written in the colour. */
  text: string
  strong: string
}

/** The nearest lightness that is good enough, going one way; the hue stays. */
function move(from: string, way: 1 | -1, good: (c: string) => boolean): string {
  if (good(from)) return from
  const o = hexToOklch(from)
  for (let l = o.l; l >= 0 && l <= 1; l += way * 0.004) { const c = oklchToHex({ ...o, l }); if (good(c)) return c }
  return way > 0 ? '#ffffff' : '#000000' // theme-allow-color: the end of the scale
}

export function accentOf(brand: string, theme: Theme): Accent {
  const grounds = groundsOf(theme), g = GROUNDS[theme], letters = (c: string): boolean => contrastRatio(c, textOn(c)) >= TEXT_MIN, seen = (c: string): boolean => least(c, grounds) >= CONTROL_MIN
  const away = theme === 'light' ? -1 : 1, grey = hexToOklch(brand).c < GREY
  // A brand without colour: ink on paper, and paper on black.
  if (grey) return { fill: g.text, on: textOn(g.text), edge: g.text, accent: g.text, text: g.text, strong: g.text }
  // A light colour stays itself on white, with dark letters and a line round it: darker, a yellow is not a yellow. A dark one on black has to come up.
  const fill = move(brand, away, theme === 'light' ? letters : (c) => letters(c) && seen(c)), on = textOn(fill)
  const accent = move(fill, away, (c) => seen(c) && contrastRatio(c, on) >= TEXT_MIN)
  // It is also written on its own tint and on a chosen row.
  const under = [...grounds, ...[g.bg, g.surface].map((x) => mix(accent, x, 0.14)), mix(g.text, g.bg, 0.11), mix(g.text, g.surface, 0.11)]
  const text = move(accent, away, (c) => least(c, under) >= TEXT_MIN)
  const o = hexToOklch(text)
  return { fill, on, edge: seen(fill) ? fill : accent, accent, text, strong: theme === 'light' ? oklchToHex({ ...o, l: Math.max(0, o.l - 0.05) }) : text }
}

export interface Pair { what: string; a: string; b: string; ratio: number; min: number }
/** Everything that is drawn with it, against what it is drawn on. The truth of the contract: none under its limit. */
export function pairsOf(a: Accent, theme: Theme): Pair[] {
  const g = GROUNDS[theme], one = (what: string, x: string, y: string, min: number): Pair => ({ what, a: x, b: y, min, ratio: contrastRatio(x, y) })
  const tints = [g.bg, g.surface].flatMap((x) => [0.06, 0.1, 0.12, 0.14].map((p) => mix(a.accent, x, p))), rows = [mix(g.text, g.bg, 0.06), mix(g.text, g.bg, 0.09), mix(g.text, g.surface, 0.11)]
  return [
    one('letters on the button', a.on, a.fill, TEXT_MIN), one('letters on a line that is filled', a.on, a.accent, TEXT_MIN),
    ...groundsOf(theme).flatMap((x) => [one('edge of the button', a.edge, x, CONTROL_MIN), one('line or ring', a.accent, x, CONTROL_MIN), one('link', a.text, x, TEXT_MIN), one('strong', a.strong, x, TEXT_MIN)]),
    ...tints.flatMap((x) => [one('link on its tint', a.text, x, TEXT_MIN), one('text on its tint', g.text, x, TEXT_MIN)]), ...rows.map((x) => one('link on a chosen row', a.text, x, TEXT_MIN)),
  ]
}

/** What had to change so that it can be read: said, with both colours beside it. */
export interface Moved { theme: Theme; from: string; to: string; way: 'lighter' | 'darker'; /** Only what is written; the button keeps the colour. */ only?: 'text' }
export function movedOf(brand: string): Moved[] {
  if (hexToOklch(brand).c < GREY) return []
  return THEMES.flatMap((theme): Moved[] => {
    const a = accentOf(brand, theme), way = (to: string): Moved['way'] => (luminance(to) > luminance(brand) ? 'lighter' : 'darker')
    return a.fill !== brand ? [{ theme, from: brand, to: a.fill, way: way(a.fill) }] : a.text !== brand ? [{ theme, from: brand, to: a.text, way: way(a.text), only: 'text' }] : []
  })
}

/** A colour that is also the one of a state: then the state is told apart by its shape and its word (brand.css). */
export function nearState(brand: string): 'danger' | 'warn' | 'ok' | null {
  const { c, h } = hexToOklch(brand), off = (x: number): number => Math.abs(((h - x + 540) % 360) - 180)
  if (c < 0.07) return null
  return off(27) <= 22 ? 'danger' : off(75) <= 18 ? 'warn' : off(150) <= 18 ? 'ok' : null
}

/** How the workspace has to draw with it (brand.css): with dark letters, and what a colour alone does not tell apart. */
export function signsOf(brand: string, theme: Theme): { 'data-brand': 'dark' | 'light'; 'data-brand-near'?: 'danger'; 'data-brand-lines'?: '' } {
  const near = nearState(brand) === 'danger', grey = hexToOklch(brand).c < GREY
  return { 'data-brand': luminance(accentOf(brand, theme).on) < 0.2 ? 'dark' : 'light', ...(near ? { 'data-brand-near': 'danger' as const } : {}), ...(near || grey ? { 'data-brand-lines': '' as const } : {}) }
}

const NAMES = ['--accent', '--accent-text', '--accent-strong', '--accent-contrast', '--focus-ring', '--brand-fill', '--brand-edge'] as const
export const varsOf = (a: Accent): Record<(typeof NAMES)[number], string> => ({ '--accent': a.accent, '--accent-text': a.text, '--accent-strong': a.strong, '--accent-contrast': a.on, '--focus-ring': a.text, '--brand-fill': a.fill, '--brand-edge': a.edge })
const HEX = /^#[0-9a-f]{6}$/
/** The same as a sheet, for the whole document: what floats is out of the page. Only colours can be in it. The viewer writes its own accent on the document itself: this one has to win. */
export function sheetOf(brand: string): string {
  return THEMES.map((t) => `:root[data-theme="${t}"],[data-theme="${t}"]{${Object.entries(varsOf(accentOf(brand, t))).filter(([, v]) => HEX.test(v)).map(([k, v]) => `${k}:${v}!important`).join(';')}}`).join('')
}
