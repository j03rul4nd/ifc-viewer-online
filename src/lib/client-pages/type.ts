// ─── Type and palette for client pages and project mail ──────────────────────
// Three type directions (all Google Fonts, OFL, self-hosted as woff2 subsets in
// /fonts/cp/, latin + latin-ext only, so no request leaves our origin) and six
// paper-and-ink palettes. Pure data and string builders: no DOM, no network.
// See .orchestra/tasks/T-405-type-palette-presentation.md.

export type TypeId = 'precise' | 'editorial' | 'technical'
export const TYPE_IDS: readonly TypeId[] = ['precise', 'editorial', 'technical']
export const DEFAULT_TYPE: TypeId = 'precise'

export type PaletteId = 'hormigon' | 'acero' | 'madera' | 'terracota' | 'bosque' | 'noche'
export const PALETTE_IDS: readonly PaletteId[] = ['hormigon', 'acero', 'madera', 'terracota', 'bosque', 'noche']
export const DEFAULT_PALETTE: PaletteId = 'hormigon'

// System fallbacks for scripts we do not download: ja, zh, th.
const CJK_SANS = '"Hiragino Sans","Yu Gothic","PingFang SC","Microsoft YaHei","Noto Sans JP","Noto Sans SC","Noto Sans Thai","Leelawadee UI",Thonburi'
const CJK_SERIF = '"Hiragino Mincho ProN","Songti SC","Noto Serif JP","Noto Serif SC","Noto Sans Thai","Leelawadee UI",Thonburi'
const MONO_STACK = '"IBM Plex Mono",ui-monospace,SFMono-Regular,Consolas,monospace'

export interface TypeDirection {
  label: string
  /** Headlines. */
  display: string
  /** Running text. */
  body: string
  mono: string
  /** Headline weight. */
  headWeight: number
  /** Letter-spacing for scale steps 1–5 (em). Tightens with size; never past -0.04em. */
  tracking: readonly [number, number, number, number, number]
  /** Mail: the stacks with only fonts every client has after the web font. */
  mail: { display: string; body: string; mono: string; mso: string }
  /** Families this direction loads. */
  families: readonly string[]
}

export const TYPE_DIRECTIONS: Record<TypeId, TypeDirection> = {
  precise: {
    label: 'Schibsted Grotesk',
    display: `"Schibsted Grotesk","Helvetica Neue",Arial,${CJK_SANS},sans-serif`,
    body: `"Schibsted Grotesk","Helvetica Neue",Arial,${CJK_SANS},sans-serif`,
    mono: MONO_STACK,
    headWeight: 700,
    tracking: [0, -0.005, -0.01, -0.015, -0.02],
    mail: {
      display: "'Schibsted Grotesk','Helvetica Neue',Helvetica,Arial,sans-serif",
      body: "'Schibsted Grotesk','Helvetica Neue',Helvetica,Arial,sans-serif",
      mono: "'IBM Plex Mono',Consolas,'Courier New',monospace",
      mso: 'Arial,sans-serif',
    },
    families: ['Schibsted Grotesk', 'IBM Plex Mono'],
  },
  editorial: {
    label: 'Newsreader + Literata',
    display: `Newsreader,Georgia,"Times New Roman",${CJK_SERIF},serif`,
    body: `Literata,Georgia,${CJK_SERIF},serif`,
    mono: MONO_STACK,
    headWeight: 500,
    tracking: [0, -0.005, -0.01, -0.02, -0.025],
    mail: {
      display: 'Newsreader,Charter,Georgia,serif',
      body: 'Literata,Charter,Georgia,serif',
      mono: "'IBM Plex Mono',Consolas,'Courier New',monospace",
      mso: 'Georgia,serif',
    },
    families: ['Newsreader', 'Literata', 'IBM Plex Mono'],
  },
  technical: {
    label: 'IBM Plex',
    display: `"IBM Plex Sans","IBM Plex Sans JP","IBM Plex Sans Thai","Helvetica Neue",Arial,${CJK_SANS},sans-serif`,
    body: `"IBM Plex Sans","IBM Plex Sans JP","IBM Plex Sans Thai","Helvetica Neue",Arial,${CJK_SANS},sans-serif`,
    mono: MONO_STACK,
    headWeight: 600,
    tracking: [0, -0.005, -0.01, -0.015, -0.02],
    mail: {
      display: "'IBM Plex Sans','Segoe UI','Helvetica Neue',Arial,sans-serif",
      body: "'IBM Plex Sans','Segoe UI','Helvetica Neue',Arial,sans-serif",
      mono: "'IBM Plex Mono',Consolas,'Courier New',monospace",
      mso: 'Arial,sans-serif',
    },
    families: ['IBM Plex Sans', 'IBM Plex Mono'],
  },
}

/** One ratio (1.333), five steps from a 17px body, plus a small size for captions (never below 14px). */
export const TYPE_SCALE = { ratio: 1.333, steps: ['1.0625rem', '1.4167rem', '1.888rem', '2.517rem', '3.355rem'], small: '0.875rem', lineBody: 1.5, lineHead: 1.1, measure: '65ch' } as const

// ── Self-hosted faces ─────────────────────────────────────────────────────────

const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
const LATIN_EXT = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF'

interface Face { family: string; slug: string; style: 'normal' | 'italic'; weight: string }
const FACES: readonly Face[] = [
  { family: 'Schibsted Grotesk', slug: 'schibsted-n400-700', style: 'normal', weight: '400 700' },
  { family: 'Schibsted Grotesk', slug: 'schibsted-i400-700', style: 'italic', weight: '400 700' },
  { family: 'IBM Plex Mono', slug: 'plex-mono-n400', style: 'normal', weight: '400' },
  { family: 'Newsreader', slug: 'newsreader-n500', style: 'normal', weight: '500' },
  { family: 'Literata', slug: 'literata-n400-700', style: 'normal', weight: '400 700' },
  { family: 'Literata', slug: 'literata-i400', style: 'italic', weight: '400' },
  { family: 'IBM Plex Sans', slug: 'plex-sans-n400-700', style: 'normal', weight: '400 700' },
  { family: 'IBM Plex Sans', slug: 'plex-sans-i400', style: 'italic', weight: '400' },
]
export const FONT_PATH = '/fonts/cp/'

/**
 * @font-face rules for a direction. `base` is '' on our own pages and the full
 * origin in mail. `upright` leaves the italics out (mail sets no italics).
 */
export function fontFaceCss(id: TypeId, base = '', opts: { upright?: boolean; mono?: boolean } = {}): string {
  const fams = TYPE_DIRECTIONS[id].families.filter((f) => opts.mono !== false || f !== 'IBM Plex Mono')
  return FACES.filter((f) => fams.includes(f.family) && !(opts.upright && f.style === 'italic'))
    .flatMap((f) => ([['latin', LATIN], ['latin-ext', LATIN_EXT]] as const).map(([sub, range]) =>
      `@font-face{font-family:'${f.family}';font-style:${f.style};font-weight:${f.weight};font-display:swap;src:url('${base}${FONT_PATH}${f.slug}-${sub}.woff2') format('woff2');unicode-range:${range}}`))
    .join('')
}

/** The woff2 files a direction can load. */
export function fontFiles(id: TypeId): string[] {
  const fams = TYPE_DIRECTIONS[id].families
  return FACES.filter((f) => fams.includes(f.family)).flatMap((f) => [`${f.slug}-latin.woff2`, `${f.slug}-latin-ext.woff2`])
}

// ── Palettes ──────────────────────────────────────────────────────────────────

export interface PalettePreset {
  label: string
  dark: boolean
  /** Page ground (paper). */
  bg: string
  /** Cards and the mail column; pure white only on the light presets. */
  card: string
  ink: string
  /** Secondary text: never light grey, ≥ 6:1. */
  dim: string
  accent: string
  /** Text on an accent fill. */
  onAccent: string
}

// theme-allow-color — client page / mail palettes (content, not workspace chrome)
export const PALETTES: Record<PaletteId, PalettePreset> = {
  hormigon: { label: 'Hormigón', dark: false, bg: '#f4f2ee', card: '#ffffff', ink: '#1f1e1c', dim: '#5c5852', accent: '#3d5a6c', onAccent: '#ffffff' }, // theme-allow-color
  acero: { label: 'Acero', dark: false, bg: '#f2f4f5', card: '#ffffff', ink: '#16191c', dim: '#4e565e', accent: '#1f4e79', onAccent: '#ffffff' }, // theme-allow-color
  madera: { label: 'Madera', dark: false, bg: '#f6f1e8', card: '#ffffff', ink: '#231d16', dim: '#5e5244', accent: '#7a4a22', onAccent: '#ffffff' }, // theme-allow-color
  terracota: { label: 'Terracota', dark: false, bg: '#f7f0ea', card: '#ffffff', ink: '#241a15', dim: '#62534b', accent: '#a3462b', onAccent: '#ffffff' }, // theme-allow-color
  bosque: { label: 'Bosque', dark: false, bg: '#f1f3ef', card: '#ffffff', ink: '#18201b', dim: '#4f5a52', accent: '#2f5d45', onAccent: '#ffffff' }, // theme-allow-color
  noche: { label: 'Noche', dark: true, bg: '#14171a', card: '#1b1f23', ink: '#eceae6', dim: '#a7a39c', accent: '#d9a55b', onAccent: '#14171a' }, // theme-allow-color
}

/** A colour mixed into another: `t` of `a` over `b` (hex, sRGB). */
export function mixHex(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const [x, y] = [p(a), p(b)]
  return '#' + x.map((v, i) => Math.round(v * t + y[i] * (1 - t)).toString(16).padStart(2, '0')).join('')
}

/** Rules and borders: the ink at 12 % on the ground. */
export const ruleOf = (pal: PalettePreset): string => mixHex(pal.ink, pal.bg, 0.12)

export const isTypeId = (v: unknown): v is TypeId => TYPE_IDS.includes(v as TypeId)
export const isPaletteId = (v: unknown): v is PaletteId => PALETTE_IDS.includes(v as PaletteId)
