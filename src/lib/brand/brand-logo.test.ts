import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  validateLogoFile, scaleToFit, processLogoFile, isSafeLogoDataUrl, saveBrandLogo, loadBrandLogo, clearBrandLogo,
  canUseBrandLogo, BRAND_LOGO_MAX_BYTES, BRAND_LOGO_STORE_LIMIT, type LogoDeps,
} from './brand-logo'

const PNG_URL = 'data:image/png;base64,iVBORw0KGgo='
const fakeFile = (type: string, size: number) => ({ type, size }) as unknown as Blob

function deps(w: number, h: number, out = PNG_URL): LogoDeps & { calls: Array<[number, number, string]> } {
  const calls: Array<[number, number, string]> = []
  return {
    calls,
    decode: async () => ({ width: w, height: h, source: {} }),
    rasterize: async (_s, width, height, mime) => { calls.push([width, height, mime]); return mime === 'image/png' ? out : 'data:image/jpeg;base64,AAAA' },
  }
}

describe('validateLogoFile', () => {
  it('accepts PNG, JPG and SVG up to 500 KB', () => {
    expect(validateLogoFile({ type: 'image/png', size: 1000 })).toBeNull()
    expect(validateLogoFile({ type: 'image/jpeg', size: BRAND_LOGO_MAX_BYTES })).toBeNull()
    expect(validateLogoFile({ type: 'image/svg+xml', size: 10 })).toBeNull()
  })
  it('rejects other types and oversize/empty files', () => {
    expect(validateLogoFile({ type: 'image/gif', size: 10 })).toBe('type')
    expect(validateLogoFile({ type: 'text/html', size: 10 })).toBe('type')
    expect(validateLogoFile({ type: 'image/png', size: BRAND_LOGO_MAX_BYTES + 1 })).toBe('size')
    expect(validateLogoFile({ type: 'image/png', size: 0 })).toBe('size')
  })
})

describe('scaleToFit', () => {
  it('caps the longest side at 600 px, keeping aspect', () => {
    expect(scaleToFit(1200, 300)).toEqual({ width: 600, height: 150 })
    expect(scaleToFit(300, 1200)).toEqual({ width: 150, height: 600 })
  })
  it('never upscales', () => {
    expect(scaleToFit(200, 100)).toEqual({ width: 200, height: 100 })
  })
})

describe('processLogoFile', () => {
  it('rescales and returns a PNG data URL', async () => {
    const d = deps(2400, 800)
    const r = await processLogoFile(fakeFile('image/png', 1000), d)
    expect(r).toEqual({ ok: true, dataUrl: PNG_URL })
    expect(d.calls).toEqual([[600, 200, 'image/png']])
  })
  it('rasterizes SVG to PNG (never stores SVG)', async () => {
    const d = deps(100, 50)
    const r = await processLogoFile(fakeFile('image/svg+xml', 500), d)
    expect(r.ok && r.dataUrl.startsWith('data:image/png;base64,')).toBe(true)
    expect(d.calls[0][2]).toBe('image/png')
  })
  it('falls back to JPEG when the PNG is too heavy to store', async () => {
    const big = 'data:image/png;base64,' + 'A'.repeat(BRAND_LOGO_STORE_LIMIT)
    const d = deps(600, 600, big)
    const r = await processLogoFile(fakeFile('image/png', 1000), d)
    expect(r.ok && r.dataUrl.startsWith('data:image/jpeg')).toBe(true)
  })
  it('reports validation and decode errors without rasterizing', async () => {
    const d = deps(10, 10)
    expect(await processLogoFile(fakeFile('image/gif', 10), d)).toEqual({ ok: false, error: 'type' })
    expect(await processLogoFile(fakeFile('image/png', BRAND_LOGO_MAX_BYTES + 1), d)).toEqual({ ok: false, error: 'size' })
    const broken: LogoDeps = { decode: async () => { throw new Error('x') }, rasterize: vi.fn() }
    expect(await processLogoFile(fakeFile('image/png', 10), broken)).toEqual({ ok: false, error: 'decode' })
    expect(d.calls.length).toBe(0)
  })
})

describe('storage', () => {
  beforeEach(() => clearBrandLogo())
  it('round-trips a raster data URL and clears it', () => {
    expect(canUseBrandLogo()).toBe(true)
    expect(loadBrandLogo()).toBeNull()
    expect(saveBrandLogo(PNG_URL)).toBe(true)
    expect(loadBrandLogo()).toBe(PNG_URL)
    clearBrandLogo()
    expect(loadBrandLogo()).toBeNull()
  })
  it('refuses SVG or arbitrary strings', () => {
    expect(isSafeLogoDataUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false)
    expect(saveBrandLogo('javascript:alert(1)')).toBe(false)
    expect(loadBrandLogo()).toBeNull()
  })
})
