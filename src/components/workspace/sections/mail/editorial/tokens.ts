// Design tokens for project mail. Hex only (mail clients do not read OKLCH).
// Neutrals and the default accent follow docs/COLOR_SYSTEM.md; status colours
// only appear when something has that state. See docs/EMAIL_DESIGN.md.

import { PALETTES, DEFAULT_PALETTE, TYPE_DIRECTIONS, isPaletteId, mixHex, type PaletteId, type TypeId } from '../../../../../lib/client-pages/type'

export type Scheme = 'light' | 'dark'

export const NEUTRALS = {
  light: { canvas: '#f6f6f6', paper: '#ffffff', band: '#f6f6f6', ink: '#1a1a1a', dim: '#555555', faint: '#666666', rule: '#d9d9d9', hair: '#e5e5e5', ok: '#206b38', warn: '#915c08', danger: '#af2b25' },
  dark: { canvas: '#0c0b09', paper: '#171612', band: '#1f1e1a', ink: '#ecebe7', dim: '#b2b1ab', faint: '#a2a09a', rule: '#45443f', hair: '#34332e', ok: '#6fc884', warn: '#f2af48', danger: '#f66e60' },
} as const
export type Role = keyof typeof NEUTRALS.light | 'accent'

export const DEFAULT_ACCENT = '#00696a'

/** Discipline codes as used in ISO 19650 container names, with a label colour each. */
export const DISCIPLINES = {
  ARQ: { light: '#7d621a', dark: '#d8b45a' },
  EST: { light: '#4f5694', dark: '#a4aae4' },
  MEP: { light: '#1f7a62', dark: '#62c7a8' },
  FAC: { light: '#8a4b2e', dark: '#e09a78' },
  URB: { light: '#56632a', dark: '#b3c270' },
  CIV: { light: '#545350', dark: '#c4c2bc' },
} as const
export type Disc = keyof typeof DISCIPLINES

/** Monospace for codes and figures; every stack ends in fonts every mail client has. */
export const MONO = "'IBM Plex Mono',Consolas,'Courier New',monospace"

/**
 * The three type directions of the client page, in mail form: the web font
 * first (Apple Mail, Outlook.com, iOS), then the closest system face (Gmail web
 * and classic Outlook fall back to it). Keys are kept from the earlier names so
 * saved publications keep their choice; 'editorial' is the default, as on the
 * client page.
 */
export const PAIRINGS = {
  editorial: { label: 'Schibsted Grotesk', type: 'precise', ...mailStacks('precise') },
  clasica: { label: 'Newsreader + Literata', type: 'editorial', ...mailStacks('editorial') },
  tecnica: { label: 'IBM Plex', type: 'technical', ...mailStacks('technical') },
} as const
export type Pairing = keyof typeof PAIRINGS
function mailStacks(t: TypeId) { const m = TYPE_DIRECTIONS[t].mail; return { display: m.display, body: m.body, lede: m.body, mono: m.mono, mso: m.mso } }
/** The direction a publication renders in; unknown keys read as the default. */
export const pairingOf = (k: string | undefined) => PAIRINGS[(k ?? '') as Pairing] ?? PAIRINGS.editorial

/** Five sizes on one ratio (1.25) plus a small one, each with a line height in px (Outlook ignores unitless). */
export const TYPE = { small: '13px/20px', body: '16px/24px', sub: '20px/28px', head: '25px/32px', big: '31px/38px', huge: '39px/44px' } as const

export const SPACE = { gutter: 32, gutterM: 20, section: 32, block: 16, width: 600 } as const

// ── Colour maths (WCAG 2.x) ───────────────────────────────────────────────────

const hex = (h: string) => { const s = h.replace('#', ''); const f = s.length === 3 ? s.split('').map((c) => c + c).join('') : s; return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16)) }
const toHex = (rgb: number[]) => '#' + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
const lin = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
export const luminance = (h: string) => { const [r, g, b] = hex(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
export const contrast = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }
export const isHex = (s: string) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s)

/** Mix towards black or white until the colour reads at `min` against `bg`. Brands pick any colour; text must still pass AA. */
export function readableOn(color: string, bg: string, min = 4.5): string {
  if (!isHex(color)) color = DEFAULT_ACCENT
  if (contrast(color, bg) >= min) return color
  const target = luminance(bg) > 0.4 ? [0, 0, 0] : [255, 255, 255]
  const c = hex(color)
  for (let t = 0.05; t <= 1; t += 0.05) {
    const m = toHex(c.map((v, i) => v + (target[i] - v) * t))
    if (contrast(m, bg) >= min) return m
  }
  return toHex(target)
}

/** Text on a filled accent button: white or ink, whichever reads. */
export const textOn = (fill: string) => (contrast('#ffffff', fill) >= contrast('#111111', fill) ? '#ffffff' : '#111111')

/** The full palette for one scheme with the brand accent made readable on it. */
/**
 * The neutrals for one scheme. A light scheme takes the preset's paper and ink;
 * Noche is dark in both schemes; the other presets use the shared dark neutrals
 * when the reader's client is dark.
 */
export function neutrals(scheme: Scheme, preset: PaletteId = DEFAULT_PALETTE) {
  const pal = PALETTES[isPaletteId(preset) ? preset : DEFAULT_PALETTE]
  if (scheme === 'dark' && !pal.dark) return NEUTRALS.dark
  const st = pal.dark ? NEUTRALS.dark : NEUTRALS.light
  return { canvas: pal.bg, paper: pal.card, band: pal.bg, ink: pal.ink, dim: pal.dim, faint: pal.dim, rule: mixHex(pal.ink, pal.card, 0.2), hair: mixHex(pal.ink, pal.card, 0.12), ok: st.ok, warn: st.warn, danger: st.danger }
}

/** The full palette for one scheme. The brand accent, when set, replaces the preset's; either way it is made readable. */
export function palette(scheme: Scheme, accent = DEFAULT_ACCENT, preset: PaletteId = DEFAULT_PALETTE) {
  const n = neutrals(scheme, preset)
  const pal = PALETTES[isPaletteId(preset) ? preset : DEFAULT_PALETTE]
  // No brand colour (or the old default): the preset's own accent.
  if (!isHex(accent) || accent.toLowerCase() === DEFAULT_ACCENT) accent = pal.dark || scheme === 'light' ? pal.accent : DEFAULT_ACCENT
  // The button keeps the brand colour itself when white or near-black text reads on it.
  const brand = accent
  const fill = Math.max(contrast('#ffffff', brand), contrast('#111111', brand)) >= 4.5 ? brand : readableOn(brand, '#ffffff', 4.5) // theme-allow-color — mail content, not workspace chrome
  const link = scheme === 'light' || pal.dark ? readableOn(accent, n.paper) : readableOn(accent === DEFAULT_ACCENT ? '#55cac3' : accent, n.paper)
  return { ...n, accent: link, fill, onFill: textOn(fill) }
}
export type Palette = ReturnType<typeof palette>
