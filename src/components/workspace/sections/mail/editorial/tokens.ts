// Design tokens for project mail. Hex only (mail clients do not read OKLCH).
// Neutrals and the default accent follow docs/COLOR_SYSTEM.md; status colours
// only appear when something has that state. See docs/EMAIL_DESIGN.md.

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

/** Type pairings a studio can choose. Every stack ends in fonts every mail client has. */
/** System sans: renders the same in every client, no web font download. */
export const SYS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
export const MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"

/** Type choices a studio can make. Body text is always the system sans; only
 * the headline may change. Every stack ends in fonts every mail client has. */
export const PAIRINGS = {
  editorial: { label: 'Sans', display: SYS, body: SYS, lede: SYS, mono: MONO },
  tecnica: { label: 'Sans + mono', display: SYS, body: SYS, lede: SYS, mono: MONO },
  clasica: { label: 'Serif headline', display: "Georgia,'Times New Roman',Times,serif", body: SYS, lede: SYS, mono: MONO },
} as const
export type Pairing = keyof typeof PAIRINGS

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
export function palette(scheme: Scheme, accent = DEFAULT_ACCENT) {
  const n = NEUTRALS[scheme]
  // The button keeps the brand colour itself when white or near-black text reads on it.
  const brand = isHex(accent) ? accent : DEFAULT_ACCENT
  const fill = Math.max(contrast('#ffffff', brand), contrast('#111111', brand)) >= 4.5 ? brand : readableOn(brand, '#ffffff', 4.5)
  const link = scheme === 'light' ? readableOn(accent, n.paper) : readableOn(accent === DEFAULT_ACCENT ? '#55cac3' : accent, n.paper)
  return { ...n, accent: link, fill, onFill: textOn(fill) }
}
export type Palette = ReturnType<typeof palette>
