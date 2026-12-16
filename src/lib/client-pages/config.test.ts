// @vitest-environment node
import { describe, it, expect } from 'vitest'
import {
  normalizeHex, contrast, textOn, checkContrast, brandVars, patternSvg, patternUrl, PATTERN_IDS,
  slugify, slugProblem, uniqueSlug, logoProblem, isLogoDataUrl, newPage, sanitizePage, parsePages,
  loadPages, savePages, STORAGE_KEY, moveBlock, toggleBlock, previewPath, slugFromPreviewPath, MAX_LOGO_BYTES,
  type ClientPage, type KeyValueStore,
} from './config'

const page = (over: Partial<ClientPage> = {}): ClientPage => ({ ...newPage('Acme', [], '2026-12-10T00:00:00Z', 'cp_a'), ...over })
const memory = (): KeyValueStore & { data: Record<string, string> } => {
  const data: Record<string, string> = {}
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v } }
}

describe('colour', () => {
  it('normalises hex', () => {
    expect(normalizeHex('#ABC')).toBe('#aabbcc')
    expect(normalizeHex('1f5fbf')).toBe('#1f5fbf')
    expect(normalizeHex('red')).toBeNull()
    expect(normalizeHex('#12345')).toBeNull()
  })
  it('computes WCAG contrast', () => {
    expect(contrast('#000000', '#ffffff')).toBe(21)
    expect(contrast('#777777', '#777777')).toBe(1)
    expect(contrast('#767676', '#ffffff')).toBeGreaterThanOrEqual(4.5)
  })
  it('picks readable text on a fill', () => {
    expect(textOn('#ffff00')).toBe('#111111')
    expect(textOn('#1f2a44')).toBe('#ffffff')
  })
  it('flags unreadable brand colours against the page surface', () => {
    const light = checkContrast({ primary: '#ffeb3b', accent: '#1f5fbf', surface: 'light' })
    expect(light.find((c) => c.pair === 'primary-on-page')!.level).toBe('fail')
    expect(light.find((c) => c.pair === 'accent-on-page')!.level).toBe('ok')
    const dark = checkContrast({ primary: '#ffeb3b', accent: '#0a0a0a', surface: 'dark' })
    expect(dark.find((c) => c.pair === 'primary-on-page')!.level).toBe('ok')
    expect(dark.find((c) => c.pair === 'accent-on-page')!.level).toBe('fail')
  })
  it('only uses the primary for links when readable', () => {
    expect(brandVars({ primary: '#ffeb3b', accent: '#000000', surface: 'light' })['--cp-link']).toBe('#17171a')
    expect(brandVars({ primary: '#1f5fbf', accent: '#000000', surface: 'light' })['--cp-link']).toBe('#1f5fbf')
  })
})

describe('patterns', () => {
  it('every pattern but none is an SVG tile', () => {
    for (const id of PATTERN_IDS) {
      const svg = patternSvg(id, '#1f5fbf')
      if (id === 'none') expect(svg).toBe('')
      else expect(svg.startsWith('<svg')).toBe(true)
    }
    expect(patternUrl('none', '#000000')).toBe('none')
    expect(patternUrl('dots', '#000000')).toMatch(/^url\("data:image\/svg\+xml,/)
  })
  it('never injects a non-hex colour', () => {
    expect(patternSvg('dots', '"/><script>')).not.toContain('script')
  })
})

describe('slug', () => {
  it('slugifies', () => {
    expect(slugify('  Torre Àgora — Fase 2! ')).toBe('torre-agora-fase-2')
    expect(slugify('***')).toBe('')
  })
  it('reports problems', () => {
    const pages = [page({ id: 'a', slug: 'acme' })]
    expect(slugProblem('', pages)).toBe('empty')
    expect(slugProblem('Bad Slug', pages)).toBe('format')
    expect(slugProblem('a--b', pages)).toBe('format')
    expect(slugProblem('view', pages)).toBe('reserved')
    expect(slugProblem('acme', pages)).toBe('taken')
    expect(slugProblem('acme', pages, 'a')).toBeNull()
  })
  it('finds a free slug', () => {
    const pages = [page({ id: 'a', slug: 'acme' }), page({ id: 'b', slug: 'acme-2' })]
    expect(uniqueSlug('Acme', pages)).toBe('acme-3')
    expect(uniqueSlug('', [])).toBe('client')
    expect(uniqueSlug('view', [])).toBe('view-page')
  })
})

describe('logo', () => {
  it('accepts small images only', () => {
    expect(logoProblem('image/png', 1000)).toBeNull()
    expect(logoProblem('image/svg+xml', 1000)).toBeNull()
    expect(logoProblem('application/pdf', 1000)).toBe('type')
    expect(logoProblem('image/png', MAX_LOGO_BYTES + 1)).toBe('size')
    expect(isLogoDataUrl('data:image/png;base64,AAAA')).toBe(true)
    expect(isLogoDataUrl('javascript:alert(1)')).toBe(false)
  })
})

describe('sanitise and store', () => {
  it('cleans untrusted input', () => {
    const p = sanitizePage({ id: 'x1', slug: 'My Page', primary: 'nope', accent: '#FFF', surface: 'pink', pattern: 'evil', blocks: ['contact', 'models', 'bogus', 'contact'], logo: 'http://x/y.png', contactEmail: 'not-an-email' })!
    expect(p.slug).toBe('my-page')
    expect(p.primary).toBe('#1f5fbf')
    expect(p.accent).toBe('#ffffff')
    expect(p.surface).toBe('light')
    expect(p.pattern).toBe('none')
    expect(p.blocks).toEqual(['contact', 'models'])
    expect(p.logo).toBe('')
    expect(p.contactEmail).toBe('')
    expect(sanitizePage({ id: '<b>', slug: 'x' })).toBeNull()
    expect(sanitizePage(null)).toBeNull()
  })
  it('parses the stored list, dropping duplicates and junk', () => {
    expect(parsePages('not json')).toEqual([])
    expect(parsePages('{}')).toEqual([])
    const list = parsePages(JSON.stringify([page({ id: 'a', slug: 's' }), page({ id: 'b', slug: 's' }), 5]))
    expect(list.map((p) => p.id)).toEqual(['a'])
  })
  it('round-trips through storage', () => {
    const store = memory()
    const pages = [page({ id: 'a', slug: 'one' }), page({ id: 'b', slug: 'two', blocks: ['documents'] })]
    expect(savePages(pages, store)).toBe(true)
    expect(store.data[STORAGE_KEY]).toBeTruthy()
    expect(loadPages(store)).toEqual(pages)
  })
  it('reports a refused write', () => {
    expect(savePages([page()], { getItem: () => null, setItem: () => { throw new Error('quota') } })).toBe(false)
    expect(savePages([page()], null)).toBe(false)
  })
})

describe('blocks and paths', () => {
  it('moves and toggles blocks', () => {
    expect(moveBlock(['models', 'contact'], 'contact', -1)).toEqual(['contact', 'models'])
    expect(moveBlock(['models', 'contact'], 'models', -1)).toEqual(['models', 'contact'])
    expect(toggleBlock(['models'], 'documents')).toEqual(['models', 'documents'])
    expect(toggleBlock(['models', 'documents'], 'models')).toEqual(['documents'])
  })
  it('builds and reads the preview path', () => {
    expect(previewPath('acme')).toBe('/workspace/pages/view/acme')
    expect(slugFromPreviewPath('/workspace/pages/view/acme')).toBe('acme')
    expect(slugFromPreviewPath('/es/workspace/pages/view/acme/')).toBe('acme')
    expect(slugFromPreviewPath('/workspace/pages')).toBe('')
  })
})
