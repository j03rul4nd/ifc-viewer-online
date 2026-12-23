// ─── Branded client pages ─────────────────────────────────────────────────────
// The page a studio's client lands on: their logo, their colours, a pattern,
// a welcome text and the blocks they choose (verdict, what changed, what we
// need, then the evidence: models, certificates, delivery, documents, contact).
// Pure: no DOM, no network. The config is kept in this browser (localStorage)
// while the paid backend is dark; nothing goes to a server. One brand colour
// per page; its 12-step scale is derived in OKLCH (`brandScale`) and only the
// accent steps are drawn. Brand colours are data chosen by the user, so they are applied only
// inside the client page through CSS variables (see `brandVars`), never to the
// workspace chrome.

import { PALETTES, DEFAULT_PALETTE, DEFAULT_TYPE, TYPE_DIRECTIONS, TYPE_SCALE, fontFaceCss, isPaletteId, isTypeId, ruleOf, type PaletteId, type TypeId } from './type'
export { PALETTES, PALETTE_IDS, TYPE_IDS, TYPE_DIRECTIONS, type PaletteId, type TypeId } from './type'

export type BlockId = 'verdict' | 'changes' | 'scene' | 'asks' | 'milestones' | 'models' | 'certificates' | 'delivery' | 'documents' | 'contact'
export const BLOCK_IDS: readonly BlockId[] = ['verdict', 'changes', 'scene', 'asks', 'milestones', 'models', 'certificates', 'delivery', 'documents', 'contact']

/**
 * The story runs in this order whatever the saved order: the verdict, what
 * changed, what we need from the client, then the evidence (in the order the
 * studio chose).
 */
export const LEAD_BLOCKS: readonly BlockId[] = ['verdict', 'changes', 'asks']
export function storyOrder(blocks: BlockId[]): BlockId[] {
  return [...LEAD_BLOCKS.filter((b) => blocks.includes(b)), ...blocks.filter((b) => !LEAD_BLOCKS.includes(b))]
}

/**
 * What the page is for. Each is its own composition (ClientPageView), not a
 * recolour: handing a delivery over, showing where the work stands, presenting
 * a design, filing a technical record, or just the links.
 */
export type TemplateId = 'handover' | 'progress' | 'presentation' | 'dossier' | 'simple'
export const TEMPLATE_IDS: readonly TemplateId[] = ['handover', 'progress', 'presentation', 'dossier', 'simple']
export const TEMPLATE_BLOCKS: Record<TemplateId, BlockId[]> = {
  handover: ['verdict', 'changes', 'delivery', 'models', 'certificates', 'documents', 'contact'],
  progress: ['verdict', 'changes', 'asks', 'milestones', 'delivery', 'scene', 'contact'],
  presentation: ['scene', 'models', 'contact'],
  dossier: ['verdict', 'scene', 'models', 'certificates', 'documents', 'contact'],
  simple: ['verdict', 'changes', 'models', 'documents', 'contact'],
}

export interface Milestone { name: string; date: string; done: boolean }
/** Something the client has to do or decide. */
export interface Ask { text: string; due: string }
export const MAX_ROWS = 12

/** Quiet, technical grounds only. Pages saved with the retired decorative ones read as 'none'. */
export type PatternId = 'none' | 'grid' | 'blueprint'
export const PATTERN_IDS: readonly PatternId[] = ['none', 'grid', 'blueprint']

/** Where the project stands, in the studio's words (the Linear project-update pattern). */
export type ProjectStatus = 'on-track' | 'at-risk' | 'off-track' | 'none'
export const STATUS_IDS: readonly ProjectStatus[] = ['on-track', 'at-risk', 'off-track', 'none']
export const MAX_STATUS_NOTE = 280

export type Surface = 'light' | 'dark'

export interface ClientPage {
  id: string
  /** Internal name, shown only in the workspace. */
  name: string
  slug: string
  /** Logo as a data URL (image/png, jpeg, svg+xml, webp); '' for none. */
  logo: string
  /** The one brand colour, #rrggbb, or '' for the palette's own accent. Pages saved with primary + accent migrate on load. */
  brand: string
  /** Type direction; pages saved before there was a choice read as the default. */
  type: TypeId
  /** Paper-and-ink palette; the brand colour, when set, replaces its accent. */
  palette: PaletteId
  status: ProjectStatus
  /** One or two sentences: the state, the cause, the next date. */
  statusNote: string
  /** When the status was last published (ISO); '' for never. */
  statusAt: string
  surface: Surface
  pattern: PatternId
  welcomeTitle: string
  welcome: string
  blocks: BlockId[]
  template: TemplateId
  /** Large model image under the title: an uploaded data URL or a same-site path; '' uses the scene's first saved view, if any. */
  hero: string
  /** Caption under it: model, revision, date. */
  heroCaption: string
  /** Scene shown by the scene block; '' for the project's latest. */
  sceneId: string
  milestones: Milestone[]
  asks: Ask[]
  /** The workspace project the page shows; '' for all. */
  projectId: string
  contactName: string
  contactEmail: string
  updatedAt: string
}

export const STORAGE_KEY = 'ifc:client-pages:v1'
export const MAX_PAGES = 20
export const MAX_LOGO_BYTES = 256 * 1024
export const MAX_WELCOME = 600
export const MAX_HERO_BYTES = 1024 * 1024
export const MAX_HERO_CAPTION = 160

// The page's own backgrounds and text: neutral, fixed, so contrast is predictable.
// theme-allow-color — page surfaces of the client page (content, not workspace chrome)
export const SURFACES: Record<Surface, { bg: string; card: string; text: string; dim: string; border: string }> = {
  light: { bg: '#f7f7f5', card: '#ffffff', text: '#17171a', dim: '#5b5b66', border: '#e3e3e0' }, // theme-allow-color
  dark: { bg: '#121316', card: '#1b1d22', text: '#f1f1f3', dim: '#a3a3ad', border: '#2c2f36' }, // theme-allow-color
}

/** The page's grounds and text: the palette's when there is one, else the fixed surface. */
export function surfaceOf(surface: Surface, palette?: PaletteId): { bg: string; card: string; text: string; dim: string; border: string } {
  if (!palette) return SURFACES[surface]
  const pal = PALETTES[palette]
  return { bg: pal.bg, card: pal.card, text: pal.ink, dim: pal.dim, border: ruleOf(pal) }
}

/** The surface a palette implies. */
export const surfaceFor = (palette: PaletteId): Surface => (PALETTES[palette].dark ? 'dark' : 'light')

// ── Colour ────────────────────────────────────────────────────────────────────

const HEX = /^#([0-9a-f]{6})$/i

export function normalizeHex(input: string): string | null {
  const s = input.trim().toLowerCase()
  const short = /^#?([0-9a-f]{3})$/.exec(s)
  if (short) return '#' + short[1].split('').map((c) => c + c).join('')
  const long = /^#?([0-9a-f]{6})$/.exec(s)
  return long ? '#' + long[1] : null
}

function channels(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** WCAG 2.x relative luminance. */
export function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((c) => {
    const v = c / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio, 1–21. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100
}

// theme-allow-color — black/white text chosen on top of a brand colour
const INK = { light: '#ffffff', dark: '#111111' } // theme-allow-color

/** The readable text colour on a brand fill (white or near-black). */
export function textOn(fill: string): string {
  return contrast(fill, INK.light) >= contrast(fill, INK.dark) ? INK.light : INK.dark
}

// ── OKLCH brand scale ─────────────────────────────────────────────────────────

const toLin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const fromLin = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

export interface Oklch { l: number; c: number; h: number }

export function hexToOklch(hex: string): Oklch {
  const [r, g, b] = channels(hex).map((v) => toLin(v / 255))
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  const h = (Math.atan2(B, A) * 180) / Math.PI
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(A, B), h: h < 0 ? h + 360 : h }
}

function oklchToRgb({ l: L, c, h }: Oklch): [number, number, number] {
  const A = c * Math.cos((h * Math.PI) / 180), B = c * Math.sin((h * Math.PI) / 180)
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

/** OKLCH to #rrggbb; an out-of-gamut colour loses chroma, keeping hue and lightness. */
export function oklchToHex(o: Oklch): string {
  let c = o.c
  let rgb = oklchToRgb(o)
  for (let i = 0; i < 60 && rgb.some((v) => v < -0.0005 || v > 1.0005); i++) { c *= 0.92; rgb = oklchToRgb({ ...o, c }) }
  return '#' + rgb.map((v) => Math.round(fromLin(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, '0')).join('')
}

export const DEFAULT_BRAND = '#1f5fbf' // theme-allow-color

// Lightness per step is fixed; chroma is the brand's, capped per step. Radix roles:
// 1-2 backgrounds, 3-5 component fills, 6-8 borders, 9-10 solid, 11-12 text.
const STEP_L = [0.985, 0.97, 0.94, 0.91, 0.87, 0.82, 0.75, 0.66]
const STEP_C = [0.01, 0.02, 0.04, 0.06, 0.08, 0.10, 0.12, 0.14]

/** The 12-step scale of a brand colour; index 0 is step 1, index 8 (step 9) is the colour itself. */
export function brandScale(hex: string): string[] {
  const b = normalizeHex(hex) ?? DEFAULT_BRAND
  const o = hexToOklch(b)
  const at = (l: number, cap: number) => oklchToHex({ l, c: Math.min(o.c, cap), h: o.h })
  return [...STEP_L.map((l, i) => at(l, STEP_C[i])), b, at(Math.max(0, o.l - 0.04), o.c), at(0.48, 0.12), at(0.28, 0.06)]
}

export interface BrandRoles {
  /** Solid fill of the primary button (UI: 3:1 against the card). */
  fill: string
  /** Text on that fill (4.5:1). */
  onFill: string
  /** Links, the focus ring, the highlighted point of a chart (4.5:1). */
  text: string
  /** The 3 px rule under the header (3:1). */
  rule: string
}

/**
 * Which scale steps the page draws with. The brand colour itself (step 9)
 * wherever it is readable; where it is not (a light yellow on white), a darker
 * step of the same hue (11, then 12), so it stays the brand and can be read.
 * On the dark surface the lighter steps take its place. Never a large fill.
 */
export function brandRoles(brand: string, surface: Surface, palette?: PaletteId): BrandRoles {
  const s = surfaceOf(surface, palette)
  if (!normalizeHex(brand) && palette) {
    // No brand colour: the palette's accent, chosen to read on its card and ground.
    const pal = PALETTES[palette]
    return { fill: pal.accent, onFill: pal.onAccent, text: pal.accent, rule: pal.accent }
  }
  const sc = brandScale(brand)
  const cands = [sc[8], ...(surface === 'light' ? [sc[10], sc[11]] : [sc[5], sc[3], sc[1]])]
  const pick = (min: number) => cands.find((c) => contrast(c, s.card) >= min) ?? s.text
  const fill = pick(3)
  return { fill, onFill: textOn(fill), text: pick(4.5), rule: fill }
}

export type ContrastLevel = 'ok' | 'large-only' | 'fail'
export type ContrastPair = 'brand-on-page' | 'button-on-page' | 'text-on-button' | 'link-on-page'
export interface ContrastCheck { pair: ContrastPair; ratio: number; level: ContrastLevel; /** Scale step the page draws it with. */ step: number }

const level = (r: number): ContrastLevel => (r >= 4.5 ? 'ok' : r >= 3 ? 'large-only' : 'fail')

/**
 * 'brand-on-page' is the raw colour, to tell the studio when a darker step is
 * used; the others are what the page really paints: text 4.5:1, UI 3:1.
 */
export function checkContrast(p: Pick<ClientPage, 'brand' | 'surface'> & { palette?: PaletteId }): ContrastCheck[] {
  const s = surfaceOf(p.surface, p.palette)
  const r = brandRoles(p.brand, p.surface, p.palette)
  const sc = normalizeHex(p.brand) ? brandScale(p.brand) : [...Array(8).fill(''), r.text]
  const step = (c: string) => sc.indexOf(c) + 1
  const raw = contrast(sc[8] || r.text, s.card), btn = contrast(r.fill, s.card), onFill = contrast(r.fill, r.onFill), link = contrast(r.text, s.card)
  return [
    { pair: 'brand-on-page', ratio: raw, level: level(raw), step: 9 },
    { pair: 'button-on-page', ratio: btn, level: btn >= 3 ? 'ok' : 'fail', step: step(r.fill) },
    { pair: 'text-on-button', ratio: onFill, level: level(onFill), step: step(r.fill) },
    { pair: 'link-on-page', ratio: link, level: level(link), step: step(r.text) },
  ]
}

/** CSS custom properties for the client page root. Only used inside the page. */
export function brandVars(p: Pick<ClientPage, 'brand' | 'surface'> & { palette?: PaletteId }): Record<string, string> {
  const s = surfaceOf(p.surface, p.palette)
  const r = brandRoles(p.brand, p.surface, p.palette)
  return {
    '--cp-brand': r.fill,
    '--cp-on-brand': r.onFill,
    '--cp-link': r.text,
    '--cp-rule': r.rule,
    '--cp-bg': s.bg,
    '--cp-card': s.card,
    '--cp-text': s.text,
    '--cp-dim': s.dim,
    '--cp-border': s.border,
  }
}

// ── Status ────────────────────────────────────────────────────────────────────

// Fixed status hues (Radix green/amber/red, steps 11 on 3), never the brand.
export const STATUS_COLORS: Record<Exclude<ProjectStatus, 'none'>, Record<Surface, { fg: string; bg: string }>> = {
  'on-track': { light: { fg: '#18794e', bg: '#e9f9ee' }, dark: { fg: '#4cc38a', bg: '#132d21' } }, // theme-allow-color
  'at-risk': { light: { fg: '#915930', bg: '#fff4d5' }, dark: { fg: '#ffca16', bg: '#2a2000' } }, // theme-allow-color
  'off-track': { light: { fg: '#cd2b31', bg: '#fff0f0' }, dark: { fg: '#ff6369', bg: '#3c181a' } }, // theme-allow-color
}

// ── What changed ──────────────────────────────────────────────────────────────

export interface VersionLike { label: string; date: string; score: number; issues: number; fixedIssues: number }
export type ChangeKind = 'version' | 'score' | 'fixed'
export interface ChangeItem { kind: ChangeKind; project: string; version: string; date: string; value: number }
export const MAX_CHANGES = 7

/**
 * The change feed: each new version, its quality delta and the points solved.
 * `since` (ISO date) keeps what came after the client's last visit; without
 * it, the latest version of each project. Newest first, at most 7.
 */
export function changeFeed(projects: Array<{ name: string; versions: VersionLike[] }>, since = ''): ChangeItem[] {
  const out: ChangeItem[] = []
  for (const p of projects) {
    const vs = p.versions
    const picked = since ? vs.filter((v) => v.date > since) : vs.slice(-1)
    for (const v of picked) {
      const prev = vs[vs.indexOf(v) - 1]
      out.push({ kind: 'version', project: p.name, version: v.label, date: v.date, value: 0 })
      if (prev && v.score !== prev.score) out.push({ kind: 'score', project: p.name, version: v.label, date: v.date, value: v.score - prev.score })
      if (v.fixedIssues > 0) out.push({ kind: 'fixed', project: p.name, version: v.label, date: v.date, value: v.fixedIssues })
    }
  }
  return out.sort((a, b) => b.date.localeCompare(a.date)).slice(0, MAX_CHANGES)
}

// ── Patterns ──────────────────────────────────────────────────────────────────

/** A tileable SVG for the pattern, drawn in `color` (the page text, not the brand) at low opacity. */
export function patternSvg(id: PatternId, color: string): string {
  const c = HEX.test(color) ? color : '#888888' // theme-allow-color
  const wrap = (w: number, h: number, body: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><g fill="none" stroke="${c}" stroke-opacity="0.16" fill-opacity="0.16">${body}</g></svg>`
  switch (id) {
    case 'none': return ''
    case 'grid': return wrap(24, 24, '<path d="M24 0H0V24"/>')
    case 'blueprint': return wrap(80, 80, '<path d="M80 0H0V80"/><path d="M40 0V80M0 40H80M20 0V80M60 0V80M0 20H80M0 60H80" stroke-opacity="0.07"/>')
    default: return ''
  }
}

export function patternUrl(id: PatternId, color: string): string {
  const svg = patternSvg(id, color)
  return svg ? `url("data:image/svg+xml,${encodeURIComponent(svg)}")` : 'none'
}

// ── Slug ──────────────────────────────────────────────────────────────────────

export function slugify(input: string): string {
  return input
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48).replace(/-+$/, '')
}

export type SlugProblem = 'empty' | 'format' | 'taken' | 'reserved'
const RESERVED = new Set(['new', 'edit', 'view', 'admin', 'api', 'workspace', 'preview'])

export function slugProblem(slug: string, pages: ClientPage[], selfId?: string): SlugProblem | null {
  if (!slug) return 'empty'
  if (!/^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$/.test(slug) || slug.includes('--')) return 'format'
  if (RESERVED.has(slug)) return 'reserved'
  if (pages.some((p) => p.slug === slug && p.id !== selfId)) return 'taken'
  return null
}

/** `base`, or `base-2`, `base-3`… — the first one free. */
export function uniqueSlug(base: string, pages: ClientPage[], selfId?: string): string {
  const root = slugify(base) || 'client'
  let s = RESERVED.has(root) ? `${root}-page` : root
  for (let n = 2; slugProblem(s, pages, selfId) === 'taken'; n++) s = `${root.slice(0, 44)}-${n}`
  return s
}

// ── Logo ──────────────────────────────────────────────────────────────────────

const LOGO = /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/

export type LogoProblem = 'type' | 'size'
export function logoProblem(type: string, bytes: number): LogoProblem | null {
  if (!/^image\/(png|jpeg|webp|gif|svg\+xml)$/.test(type)) return 'type'
  if (bytes > MAX_LOGO_BYTES) return 'size'
  return null
}

const HERO = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/
/** An uploaded raster image (≤ 1 MB) or a path on this site (`/images/…`). */
export const isHeroSrc = (s: string): boolean =>
  (HERO.test(s) && s.length <= Math.ceil(MAX_HERO_BYTES * 1.4) + 40) || /^\/(?!\/)[A-Za-z0-9/_.-]{1,200}\.(jpg|jpeg|png|webp)$/.test(s)

export const isLogoDataUrl = (s: string): boolean => LOGO.test(s) && s.length <= Math.ceil(MAX_LOGO_BYTES * 1.4) + 40

// ── Create, sanitise, store ───────────────────────────────────────────────────

export const DEFAULT_BLOCKS: BlockId[] = ['models', 'certificates', 'delivery', 'contact']

export function newPage(name: string, pages: ClientPage[], now = new Date().toISOString(), id = `cp_${Math.random().toString(36).slice(2, 10)}`, brand = ''): ClientPage {
  return {
    id, name: name.trim() || 'Client page', slug: uniqueSlug(name, pages),
    logo: '', brand: normalizeHex(brand) ?? '', type: DEFAULT_TYPE, palette: DEFAULT_PALETTE, surface: 'light', pattern: 'grid',
    status: 'none', statusNote: '', statusAt: '',
    welcomeTitle: '', welcome: '', blocks: [...DEFAULT_BLOCKS], projectId: '',
    template: 'simple', hero: '', heroCaption: '', sceneId: '', milestones: [], asks: [],
    contactName: '', contactEmail: '', updatedAt: now,
  }
}

const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '')

const rows = (v: unknown): Array<Record<string, unknown>> => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object').slice(0, MAX_ROWS) : [])
const day = (v: unknown): string => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '')

/** Accepts anything (stored JSON, an import) and returns a valid page or null. */
export function sanitizePage(raw: unknown): ClientPage | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const id = str(r.id, 40)
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) return null
  const slug = slugify(str(r.slug, 80))
  if (!slug) return null
  const blocks = Array.isArray(r.blocks) ? BLOCK_IDS.filter((b) => (r.blocks as unknown[]).includes(b)) : [...DEFAULT_BLOCKS]
  const order = Array.isArray(r.blocks) ? (r.blocks as unknown[]).filter((b): b is BlockId => BLOCK_IDS.includes(b as BlockId)) : blocks
  const logo = str(r.logo, MAX_LOGO_BYTES * 2)
  const email = str(r.contactEmail, 120).trim()
  // Pages saved before the palette choice: a dark page reads as Noche, the rest as the default.
  const palette: PaletteId = isPaletteId(r.palette) ? r.palette : r.surface === 'dark' ? 'noche' : DEFAULT_PALETTE
  return {
    id, slug,
    name: str(r.name, 80) || 'Client page',
    logo: isLogoDataUrl(logo) ? logo : '',
    // Pages saved with two colours keep the accent as their brand (it marked the
    // important), then the primary; `brand` wins once saved.
    brand: normalizeHex(str(r.brand, 9)) ?? normalizeHex(str(r.accent, 9)) ?? normalizeHex(str(r.primary, 9)) ?? '',
    type: isTypeId(r.type) ? r.type : DEFAULT_TYPE,
    palette,
    surface: surfaceFor(palette),
    // dots, diagonal, waves and hex are retired.
    pattern: PATTERN_IDS.includes(r.pattern as PatternId) ? (r.pattern as PatternId) : 'none',
    status: STATUS_IDS.includes(r.status as ProjectStatus) ? (r.status as ProjectStatus) : 'none',
    statusNote: str(r.statusNote, MAX_STATUS_NOTE),
    statusAt: str(r.statusAt, 40),
    welcomeTitle: str(r.welcomeTitle, 120),
    welcome: str(r.welcome, MAX_WELCOME),
    blocks: [...new Set(order)],
    // Pages saved before there were templates keep the plain one.
    template: TEMPLATE_IDS.includes(r.template as TemplateId) ? (r.template as TemplateId) : 'simple',
    hero: isHeroSrc(str(r.hero, MAX_HERO_BYTES * 2)) ? str(r.hero, MAX_HERO_BYTES * 2) : '',
    heroCaption: str(r.heroCaption, MAX_HERO_CAPTION),
    sceneId: /^[A-Za-z0-9_-]{1,60}$/.test(str(r.sceneId, 60)) ? str(r.sceneId, 60) : '',
    milestones: rows(r.milestones).map((m) => ({ name: str(m.name, 80), date: day(m.date), done: m.done === true })).filter((m) => m.name),
    asks: rows(r.asks).map((a) => ({ text: str(a.text, 160), due: day(a.due) })).filter((a) => a.text),
    projectId: str(r.projectId, 40),
    contactName: str(r.contactName, 80),
    contactEmail: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '',
    updatedAt: str(r.updatedAt, 40),
  }
}

/** Parses the stored list; drops broken entries and duplicate slugs. */
export function parsePages(json: string | null): ClientPage[] {
  if (!json) return []
  let raw: unknown
  try { raw = JSON.parse(json) } catch { return [] }
  if (!Array.isArray(raw)) return []
  const out: ClientPage[] = []
  for (const r of raw.slice(0, MAX_PAGES)) {
    const p = sanitizePage(r)
    if (p && !out.some((o) => o.slug === p.slug || o.id === p.id)) out.push(p)
  }
  return out
}

export interface KeyValueStore { getItem(k: string): string | null; setItem(k: string, v: string): void }
const local = (): KeyValueStore | null => { try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null } }

export const PAGES_EVENT = 'client-pages:changed'

export function loadPages(store: KeyValueStore | null = local()): ClientPage[] {
  try { return parsePages(store?.getItem(STORAGE_KEY) ?? null) } catch { return [] }
}

/** Returns false when the browser refuses (quota full, private mode). */
export function savePages(pages: ClientPage[], store: KeyValueStore | null = local()): boolean {
  if (!store) return false
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(pages.slice(0, MAX_PAGES)))
    if (typeof dispatchEvent === 'function' && typeof Event === 'function') dispatchEvent(new Event(PAGES_EVENT))
    return true
  } catch { return false }
}

export const findBySlug = (pages: ClientPage[], slug: string): ClientPage | undefined => pages.find((p) => p.slug === slug)

/** Moves a block up (-1) or down (+1) in the shown order. */
export function moveBlock(blocks: BlockId[], id: BlockId, dir: -1 | 1): BlockId[] {
  const i = blocks.indexOf(id), j = i + dir
  if (i < 0 || j < 0 || j >= blocks.length) return blocks
  const out = [...blocks]; [out[i], out[j]] = [out[j], out[i]]
  return out
}

export const toggleBlock = (blocks: BlockId[], id: BlockId): BlockId[] =>
  blocks.includes(id) ? blocks.filter((b) => b !== id) : [...blocks, id]

/** The public preview path of a page. */
export const previewPath = (slug: string): string => `/workspace/pages/view/${slug}`
export function slugFromPreviewPath(pathname: string): string {
  const m = /\/workspace\/pages\/view\/([a-z0-9-]{1,48})\/?$/.exec(pathname)
  return m ? m[1] : ''
}

// ── Type ──────────────────────────────────────────────────────────────────────

/**
 * The page's own stylesheet: the direction's self-hosted faces, the five-step
 * scale, body measure, tracking that tightens with size, real italics only,
 * tabular figures and balanced headings. Scoped to `.cp-root`.
 */
export function typeCss(type: TypeId): string {
  const d = TYPE_DIRECTIONS[type], S = TYPE_SCALE, tr = d.tracking
  const R = '.cp-root'
  return fontFaceCss(type)
    + `${R}{--cp-fs-1:${S.steps[0]};--cp-fs-2:${S.steps[1]};--cp-fs-3:${S.steps[2]};--cp-fs-4:${S.steps[3]};--cp-fs-5:${S.steps[4]};--cp-fs-small:${S.small};`
    + `--cp-font-display:${d.display};--cp-font-body:${d.body};--cp-font-mono:${d.mono};`
    + `font-family:var(--cp-font-body);font-size:var(--cp-fs-1);line-height:${S.lineBody};font-synthesis:none;font-kerning:normal;font-optical-sizing:auto;font-variant-numeric:lining-nums}`
    + `${R} p{max-width:${S.measure};text-wrap:pretty}`
    + `${R} h1,${R} h2,${R} h3{font-family:var(--cp-font-display);font-weight:${d.headWeight};line-height:${S.lineHead};text-wrap:balance}`
    + `${R} h1{letter-spacing:${tr[4]}em}${R} h2{letter-spacing:${tr[1]}em}${R} h3{letter-spacing:${tr[2]}em}`
    + `${R} table,${R} time,${R} .tabular-nums,${R} dd{font-variant-numeric:tabular-nums lining-nums}`
    + `${R} code,${R} .cp-mono{font-family:var(--cp-font-mono)}`
    + `${R}:lang(ja),${R}:lang(zh){line-height:1.7}${R}:lang(ja) *,${R}:lang(zh) *{letter-spacing:0!important;font-style:normal}`
    + `${R}:lang(th){line-height:1.6}`
}

// ── Key figures ───────────────────────────────────────────────────────────────

export interface KeyFigures { open: number; score: number | null; delta: number | null; next: Milestone | null }

/** Open points across the page's projects, quality of the newest version and its change, the next date. */
export function keyFigures(projects: Array<{ versions: VersionLike[] }>, milestones: Milestone[]): KeyFigures {
  const lasts = projects.map((p) => ({ v: p.versions[p.versions.length - 1], prev: p.versions[p.versions.length - 2] })).filter((x) => x.v)
  const newest = [...lasts].sort((a, b) => b.v.date.localeCompare(a.v.date))[0]
  const next = milestones.filter((m) => !m.done && m.date).sort((a, b) => a.date.localeCompare(b.date))[0] ?? null
  return {
    open: lasts.reduce((n, x) => n + x.v.issues, 0),
    score: newest ? newest.v.score : null,
    delta: newest?.prev ? newest.v.score - newest.prev.score : null,
    next,
  }
}
