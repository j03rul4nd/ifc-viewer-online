// ─── Company brand (W7 "Your brand on viewer and report") ────────────────────
// One place for the company's logo, name, accent colour and footer text. Set
// once in the workspace; read by the validation report and certificate, the
// gate report, the compliance matrix, the BCF author default and the "Shared
// by" bar of a viewer link. Pure apart from the optional KvStore.
//
// The brand applies only when the plan includes W7 (`featureAccess`). Every
// caller asks `effectiveBrand(plan, stored)`: null means "print exactly what
// the free tool prints today". User colours are data, never theme tokens.

import { featureAccess } from '../plans/entitlements'
import type { PlanKey } from '../plans/types'
import { isSafeLogoDataUrl } from './brand-logo'
import { isPaletteId, isTypeId, type PaletteId, type TypeId } from '../client-pages/type'

export const COMPANY_BRAND_FEATURE = 'white_label'
export const COMPANY_BRAND_KEY = 'ifc-company-brand-v1'
export const COMPANY_BRAND_EVENT = 'ifc-company-brand'
export const MAX_NAME = 80
export const MAX_FOOTER = 200
/** A logo travels inside a viewer link only below this size (URLs past ~8 KB get mangled). */
export const MAX_LINK_LOGO = 4000

export interface CompanyBrand {
  name: string
  /** Raster data URL (PNG/JPEG), already rescaled by brand-logo. */
  logo?: string
  /** #rrggbb */
  accent?: string
  footer?: string
  /** Type direction for client pages and project mail; absent = the default. */
  type?: TypeId
  /** Paper-and-ink palette for client pages and project mail; absent = the default. */
  palette?: PaletteId
}

export interface KvStore { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

const HEX = /^#[0-9a-f]{6}$/i

/** Cleans untrusted input (storage, a link, the API). Returns null when nothing usable is left. */
export function normalizeBrand(v: unknown): CompanyBrand | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const name = typeof o.name === 'string' ? o.name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME) : ''
  const logo = isSafeLogoDataUrl(o.logo) ? o.logo : undefined
  const accent = typeof o.accent === 'string' && HEX.test(o.accent) ? o.accent.toLowerCase() : undefined
  const footer = typeof o.footer === 'string' ? o.footer.replace(/\s+/g, ' ').trim().slice(0, MAX_FOOTER) : ''
  if (!name && !logo) return null
  return { name, ...(logo ? { logo } : {}), ...(accent ? { accent } : {}), ...(footer ? { footer } : {}), ...(isTypeId(o.type) ? { type: o.type } : {}), ...(isPaletteId(o.palette) ? { palette: o.palette } : {}) }
}

function kv(s?: KvStore): KvStore | null {
  if (s) return s
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }
}

export function loadCompanyBrand(s?: KvStore): CompanyBrand | null {
  try { return normalizeBrand(JSON.parse(kv(s)?.getItem(COMPANY_BRAND_KEY) ?? 'null')) } catch { return null }
}

/** Stores the cleaned brand (or clears it) and tells open screens. Returns what was stored. */
export function saveCompanyBrand(b: Partial<CompanyBrand> | null, s?: KvStore): CompanyBrand | null {
  const clean = normalizeBrand(b)
  try {
    const store = kv(s)
    if (clean) store?.setItem(COMPANY_BRAND_KEY, JSON.stringify(clean))
    else store?.removeItem(COMPANY_BRAND_KEY)
  } catch { /* private mode or quota */ }
  if (!s && typeof window !== 'undefined') window.dispatchEvent(new Event(COMPANY_BRAND_EVENT))
  return clean
}

export function brandAllowed(plan: PlanKey): boolean {
  return featureAccess(plan, COMPANY_BRAND_FEATURE).state === 'available'
}

/** The brand to print, or null: the plan does not include W7, or nothing is set. */
export function effectiveBrand(plan: PlanKey, stored: CompanyBrand | null): CompanyBrand | null {
  return stored && brandAllowed(plan) ? stored : null
}

// ── Contrast (WCAG 2.x) ──────────────────────────────────────────────────────

function channel(c: number): number { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16)
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
}
export function contrastRatio(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

const INK = '#111111' // theme-allow-color: text on a user accent, printed
const PAPER = '#ffffff' // theme-allow-color: text on a user accent, printed

/** Text colour for a label on the accent: whichever of near-black / white reads better. */
export function textOn(accent: string): string {
  return contrastRatio(accent, INK) >= contrastRatio(accent, PAPER) ? INK : PAPER
}

/** Whether text on this accent reaches WCAG AA for normal text (4.5:1). */
export function accentReadable(accent: string): boolean {
  return contrastRatio(accent, textOn(accent)) >= 4.5
}

// ── Printed pieces (escaped; the caller's HTML stays untouched when brand is null) ──

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

/** A thin bar at the top of a printed page: logo, name, accent strip. */
export function brandHeaderHtml(b: CompanyBrand): string {
  const bg = b.accent ?? PAPER
  const fg = b.accent ? textOn(b.accent) : INK
  const logo = b.logo ? `<img src="${b.logo}" alt="" style="max-height:36px;max-width:160px;background:#fff;padding:3px;border-radius:4px">` : '' // theme-allow-color: logo on paper
  const name = b.name ? `<strong style="font-size:14px">${esc(b.name)}</strong>` : ''
  return `<div class="company-brand" style="display:flex;align-items:center;gap:12px;padding:8px 12px;margin:0 0 16px;border-radius:6px;background:${bg};color:${fg};-webkit-print-color-adjust:exact;print-color-adjust:exact">${logo}${name}</div>` // theme-allow-color: user accent is data
}

export function brandFooterHtml(b: CompanyBrand): string {
  return b.footer ? `<div class="company-footer" style="margin-top:12px;font-size:11px">${esc(b.footer)}</div>` : ''
}

/** Puts the header right after <body> and the footer before </body>. */
export function brandHtml(html: string, b: CompanyBrand | null): string {
  if (!b) return html
  return html.replace(/<body([^>]*)>/, (m) => `${m}\n${brandHeaderHtml(b)}`).replace(/<\/body>/, `${brandFooterHtml(b)}</body>`)
}

// ── Viewer link: "Shared by <company>" ───────────────────────────────────────

interface Wire { n: string; a?: string; l?: string }

function b64url(s: string): string {
  const bytes = new TextEncoder().encode(s)
  let bin = ''
  bytes.forEach((x) => { bin += String.fromCharCode(x) })
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function unb64url(s: string): string {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'))
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
}

/** Value for `?by=`: name and accent, plus the logo when it is small enough for a URL. */
export function encodeSharedBy(b: CompanyBrand): string {
  const w: Wire = { n: b.name, ...(b.accent ? { a: b.accent } : {}), ...(b.logo && b.logo.length <= MAX_LINK_LOGO ? { l: b.logo } : {}) }
  return b64url(JSON.stringify(w))
}

/** A link is untrusted: anything malformed is dropped. */
export function decodeSharedBy(raw: string | null | undefined): CompanyBrand | null {
  if (!raw || raw.length > MAX_LINK_LOGO * 2) return null
  try {
    const w = JSON.parse(unb64url(raw)) as Wire
    const b = normalizeBrand({ name: w.n, accent: w.a, logo: typeof w.l === 'string' && w.l.length <= MAX_LINK_LOGO ? w.l : undefined })
    return b && b.name ? b : null
  } catch { return null }
}

/** Adds `by=` to a share link (before any #fragment). Unchanged when brand is null. */
export function withSharedBy(link: string, b: CompanyBrand | null): string {
  if (!b || !b.name) return link
  const hashAt = link.indexOf('#')
  const head = hashAt < 0 ? link : link.slice(0, hashAt)
  const tail = hashAt < 0 ? '' : link.slice(hashAt)
  return `${head}${head.includes('?') ? '&' : '?'}by=${encodeSharedBy(b)}${tail}`
}

/** BCF author default: what the user typed wins; else the company; else the old default. */
export function bcfAuthorDefault(typed: string | null | undefined, b: CompanyBrand | null, fallback: string): string {
  if (!b) return typed ?? fallback // exactly the free tool's old behaviour
  const t = typed?.trim()
  if (t) return t
  return b?.name || fallback
}
