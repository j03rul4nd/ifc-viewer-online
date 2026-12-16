// Client logo on exported reports ("Your logo on reports", Pro promise).
// Fully in the browser: the logo is validated, rescaled to <= 600 px on a canvas,
// always re-encoded as a raster image (SVG included, so no SVG with scripts can
// reach a report) and kept in localStorage as a data URL. No server involved.

export const BRAND_LOGO_KEY = 'ifc-brand-logo-v1'
export const BRAND_LOGO_MAX_BYTES = 500 * 1024
export const BRAND_LOGO_MAX_PX = 600
/** Stored data URLs above this are re-encoded as JPEG to stay small. */
export const BRAND_LOGO_STORE_LIMIT = 200 * 1024

const ALLOWED = new Set(['image/png', 'image/jpeg', 'image/svg+xml'])

export type BrandLogoError = 'type' | 'size' | 'decode' | 'storage'

/** Single gating point: hook this to the plan once billing opens. */
export function canUseBrandLogo(): boolean {
  return true
}

export function validateLogoFile(file: { type: string; size: number }): BrandLogoError | null {
  if (!ALLOWED.has(file.type)) return 'type'
  if (file.size <= 0 || file.size > BRAND_LOGO_MAX_BYTES) return 'size'
  return null
}

export function scaleToFit(w: number, h: number, max = BRAND_LOGO_MAX_PX): { width: number; height: number } {
  if (w <= 0 || h <= 0) return { width: 0, height: 0 }
  const k = Math.min(1, max / Math.max(w, h))
  return { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) }
}

export interface LogoDeps {
  /** Decode the file into something with width/height that a canvas can draw. */
  decode: (file: Blob) => Promise<{ width: number; height: number; source: unknown }>
  /** Draw the decoded source at the given size and encode it (mime = output). */
  rasterize: (source: unknown, width: number, height: number, mime: 'image/png' | 'image/jpeg') => Promise<string>
}

async function defaultDecode(file: Blob): Promise<{ width: number; height: number; source: unknown }> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    // SVG without intrinsic size reports 0: fall back to a sane box.
    const width = img.naturalWidth || BRAND_LOGO_MAX_PX
    const height = img.naturalHeight || Math.round(BRAND_LOGO_MAX_PX / 3)
    return { width, height, source: img }
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }
}

async function defaultRasterize(source: unknown, width: number, height: number, mime: 'image/png' | 'image/jpeg'): Promise<string> {
  const c = document.createElement('canvas')
  c.width = width; c.height = height
  const ctx = c.getContext('2d')
  if (!ctx) throw new Error('no 2d context')
  if (mime === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, width, height) } // theme-allow-color: logo background on paper
  ctx.drawImage(source as CanvasImageSource, 0, 0, width, height)
  return c.toDataURL(mime, 0.9)
}

const defaultDeps: LogoDeps = { decode: defaultDecode, rasterize: defaultRasterize }

export type ProcessResult = { ok: true; dataUrl: string } | { ok: false; error: BrandLogoError }

/** Validate + rescale + rasterize. The result is always a PNG/JPEG data URL. */
export async function processLogoFile(file: Blob, deps: LogoDeps = defaultDeps): Promise<ProcessResult> {
  const bad = validateLogoFile(file)
  if (bad) return { ok: false, error: bad }
  let decoded: { width: number; height: number; source: unknown }
  try { decoded = await deps.decode(file) } catch { return { ok: false, error: 'decode' } }
  const { width, height } = scaleToFit(decoded.width, decoded.height)
  if (!width || !height) return { ok: false, error: 'decode' }
  try {
    let dataUrl = await deps.rasterize(decoded.source, width, height, 'image/png')
    if (dataUrl.length > BRAND_LOGO_STORE_LIMIT) dataUrl = await deps.rasterize(decoded.source, width, height, 'image/jpeg')
    if (!isSafeLogoDataUrl(dataUrl)) return { ok: false, error: 'decode' }
    return { ok: true, dataUrl }
  } catch {
    return { ok: false, error: 'decode' }
  }
}

/** Only raster data URLs are ever embedded in a report. */
export function isSafeLogoDataUrl(v: unknown): v is string {
  return typeof v === 'string' && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(v)
}

export function loadBrandLogo(): string | null {
  if (!canUseBrandLogo()) return null
  try {
    const v = localStorage.getItem(BRAND_LOGO_KEY)
    return isSafeLogoDataUrl(v) ? v : null
  } catch { return null }
}

export function saveBrandLogo(dataUrl: string): boolean {
  if (!isSafeLogoDataUrl(dataUrl)) return false
  try { localStorage.setItem(BRAND_LOGO_KEY, dataUrl); return true } catch { return false }
}

export function clearBrandLogo(): void {
  try { localStorage.removeItem(BRAND_LOGO_KEY) } catch { /* ignore */ }
}
