// ─── Branded client pages ─────────────────────────────────────────────────────
// The page a studio's client lands on: their logo, their colours, a pattern,
// a welcome text and the blocks they choose (models, certificates, delivery
// status, documents, contact). Pure: no DOM, no network. The config is kept in
// this browser (localStorage) while the paid backend is dark; nothing goes to
// a server. Brand colours are data chosen by the user, so they are applied only
// inside the client page through CSS variables (see `brandVars`), never to the
// workspace chrome.

export type BlockId = 'scene' | 'asks' | 'milestones' | 'models' | 'certificates' | 'delivery' | 'documents' | 'contact'
export const BLOCK_IDS: readonly BlockId[] = ['scene', 'asks', 'milestones', 'models', 'certificates', 'delivery', 'documents', 'contact']

/**
 * What the page is for. Each is its own composition (ClientPageView), not a
 * recolour: handing a delivery over, showing where the work stands, presenting
 * a design, filing a technical record, or just the links.
 */
export type TemplateId = 'handover' | 'progress' | 'presentation' | 'dossier' | 'simple'
export const TEMPLATE_IDS: readonly TemplateId[] = ['handover', 'progress', 'presentation', 'dossier', 'simple']
export const TEMPLATE_BLOCKS: Record<TemplateId, BlockId[]> = {
  handover: ['delivery', 'models', 'certificates', 'documents', 'contact'],
  progress: ['milestones', 'asks', 'scene', 'delivery', 'contact'],
  presentation: ['scene', 'models', 'contact'],
  dossier: ['scene', 'models', 'certificates', 'documents', 'contact'],
  simple: ['models', 'documents', 'contact'],
}

export interface Milestone { name: string; date: string; done: boolean }
/** Something the client has to do or decide. */
export interface Ask { text: string; due: string }
export const MAX_ROWS = 12

export type PatternId = 'none' | 'dots' | 'grid' | 'diagonal' | 'blueprint' | 'waves' | 'hex'
export const PATTERN_IDS: readonly PatternId[] = ['none', 'dots', 'grid', 'diagonal', 'blueprint', 'waves', 'hex']

export type Surface = 'light' | 'dark'

export interface ClientPage {
  id: string
  /** Internal name, shown only in the workspace. */
  name: string
  slug: string
  /** Logo as a data URL (image/png, jpeg, svg+xml, webp); '' for none. */
  logo: string
  /** #rrggbb */
  primary: string
  /** #rrggbb */
  accent: string
  surface: Surface
  pattern: PatternId
  welcomeTitle: string
  welcome: string
  blocks: BlockId[]
  template: TemplateId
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

// The page's own backgrounds and text: neutral, fixed, so contrast is predictable.
// theme-allow-color — page surfaces of the client page (content, not workspace chrome)
export const SURFACES: Record<Surface, { bg: string; card: string; text: string; dim: string; border: string }> = {
  light: { bg: '#f7f7f5', card: '#ffffff', text: '#17171a', dim: '#5b5b66', border: '#e3e3e0' }, // theme-allow-color
  dark: { bg: '#121316', card: '#1b1d22', text: '#f1f1f3', dim: '#a3a3ad', border: '#2c2f36' }, // theme-allow-color
}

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

export type ContrastLevel = 'ok' | 'large-only' | 'fail'
export interface ContrastCheck { pair: 'primary-on-page' | 'text-on-primary' | 'accent-on-page'; ratio: number; level: ContrastLevel }

const level = (r: number): ContrastLevel => (r >= 4.5 ? 'ok' : r >= 3 ? 'large-only' : 'fail')

/** The three pairs the client page draws with brand colours. */
export function checkContrast(p: Pick<ClientPage, 'primary' | 'accent' | 'surface'>): ContrastCheck[] {
  const s = SURFACES[p.surface]
  const onPage = contrast(p.primary, s.card)
  const onPrimary = contrast(p.primary, textOn(p.primary))
  const accent = contrast(p.accent, s.card)
  return [
    { pair: 'primary-on-page', ratio: onPage, level: level(onPage) },
    { pair: 'text-on-primary', ratio: onPrimary, level: level(onPrimary) },
    { pair: 'accent-on-page', ratio: accent, level: level(accent) },
  ]
}

/** CSS custom properties for the client page root. Only used inside the page. */
export function brandVars(p: Pick<ClientPage, 'primary' | 'accent' | 'surface'>): Record<string, string> {
  const s = SURFACES[p.surface]
  // Links and headings use the primary only when it is readable on the card.
  const link = contrast(p.primary, s.card) >= 4.5 ? p.primary : s.text
  return {
    '--cp-primary': p.primary,
    '--cp-on-primary': textOn(p.primary),
    '--cp-accent': p.accent,
    '--cp-link': link,
    '--cp-bg': s.bg,
    '--cp-card': s.card,
    '--cp-text': s.text,
    '--cp-dim': s.dim,
    '--cp-border': s.border,
  }
}

// ── Patterns ──────────────────────────────────────────────────────────────────

/** A tileable SVG for the pattern, drawn in `color` at low opacity. */
export function patternSvg(id: PatternId, color: string): string {
  const c = HEX.test(color) ? color : '#888888' // theme-allow-color
  const wrap = (w: number, h: number, body: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><g fill="none" stroke="${c}" stroke-opacity="0.16" fill-opacity="0.16">${body}</g></svg>`
  switch (id) {
    case 'none': return ''
    case 'dots': return wrap(20, 20, `<circle cx="10" cy="10" r="1.6" fill="${c}" stroke="none"/>`)
    case 'grid': return wrap(24, 24, '<path d="M24 0H0V24"/>')
    case 'diagonal': return wrap(16, 16, '<path d="M-4 4L4-4M0 16L16 0M12 20L20 12"/>')
    case 'blueprint': return wrap(80, 80, '<path d="M80 0H0V80"/><path d="M40 0V80M0 40H80M20 0V80M60 0V80M0 20H80M0 60H80" stroke-opacity="0.07"/>')
    case 'waves': return wrap(40, 20, '<path d="M0 10Q10 0 20 10T40 10"/>')
    case 'hex': return wrap(28, 48, '<path d="M14 0L28 8V24L14 32L0 24V8Z M14 32V48"/>')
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

export const isLogoDataUrl = (s: string): boolean => LOGO.test(s) && s.length <= Math.ceil(MAX_LOGO_BYTES * 1.4) + 40

// ── Create, sanitise, store ───────────────────────────────────────────────────

export const DEFAULT_BLOCKS: BlockId[] = ['models', 'certificates', 'delivery', 'contact']

export function newPage(name: string, pages: ClientPage[], now = new Date().toISOString(), id = `cp_${Math.random().toString(36).slice(2, 10)}`): ClientPage {
  return {
    id, name: name.trim() || 'Client page', slug: uniqueSlug(name, pages),
    logo: '', primary: '#1f5fbf', accent: '#c2410c', surface: 'light', pattern: 'grid', // theme-allow-color
    welcomeTitle: '', welcome: '', blocks: [...DEFAULT_BLOCKS], projectId: '',
    template: 'simple', sceneId: '', milestones: [], asks: [],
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
  return {
    id, slug,
    name: str(r.name, 80) || 'Client page',
    logo: isLogoDataUrl(logo) ? logo : '',
    primary: normalizeHex(str(r.primary, 9)) ?? '#1f5fbf', // theme-allow-color
    accent: normalizeHex(str(r.accent, 9)) ?? '#c2410c', // theme-allow-color
    surface: r.surface === 'dark' ? 'dark' : 'light',
    pattern: PATTERN_IDS.includes(r.pattern as PatternId) ? (r.pattern as PatternId) : 'none',
    welcomeTitle: str(r.welcomeTitle, 120),
    welcome: str(r.welcome, MAX_WELCOME),
    blocks: [...new Set(order)],
    // Pages saved before there were templates keep the plain one.
    template: TEMPLATE_IDS.includes(r.template as TemplateId) ? (r.template as TemplateId) : 'simple',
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
