// @vitest-environment node
import { describe, it, expect } from 'vitest'
import {
  normalizeHex, contrast, textOn, checkContrast, brandVars, brandScale, brandRoles, hexToOklch, oklchToHex, keyFigures, storyOrder, changeFeed, STATUS_IDS, TEMPLATE_BLOCKS, patternSvg, patternUrl, PATTERN_IDS,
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
})

describe('patterns', () => {
  it('every pattern but none is an SVG tile', () => {
    for (const id of PATTERN_IDS) {
      const svg = patternSvg(id, '#1f5fbf')
      if (id === 'none') expect(svg).toBe('')
      else expect(svg.startsWith('<svg')).toBe(true)
    }
    expect(patternUrl('none', '#000000')).toBe('none')
    expect(patternUrl('grid', '#000000')).toMatch(/^url\("data:image\/svg\+xml,/)
  })
  it('never injects a non-hex colour', () => {
    expect(patternSvg('grid', '"/><script>')).not.toContain('script')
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
    expect(p.brand).toBe('#ffffff')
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

// Light yellow, mid blue, dark green: one brand colour each, as the client page paints it.
const BRANDS = { yellow: '#f5c400', blue: '#1f6fd1', green: '#0f4d2a' }

describe('one brand colour, OKLCH scale', () => {
  it('round-trips through OKLCH', () => {
    for (const hex of Object.values(BRANDS)) expect(oklchToHex(hexToOklch(hex))).toBe(hex)
  })
  it('builds 12 steps, light to dark, with the brand at step 9', () => {
    for (const hex of Object.values(BRANDS)) {
      const sc = brandScale(hex)
      expect(sc).toHaveLength(12)
      expect(sc[8]).toBe(hex)
      for (const c of sc) expect(c).toMatch(/^#[0-9a-f]{6}$/)
      const L = sc.map((c) => hexToOklch(c).l)
      for (let i = 1; i < 8; i++) expect(L[i]).toBeLessThan(L[i - 1])
      expect(L[11]).toBeLessThan(L[10])
      // Same hue family where there is chroma to carry it.
      if (hexToOklch(hex).c > 0.05) expect(Math.abs(hexToOklch(sc[10]).h - hexToOklch(hex).h)).toBeLessThan(12)
    }
  })
  for (const surface of ['light', 'dark'] as const) {
    for (const [name, hex] of Object.entries(BRANDS)) {
      it(`${name} on the ${surface} page: text 4.5:1, UI 3:1`, () => {
        const checks = checkContrast({ brand: hex, surface })
        const get = (pair: string) => checks.find((c) => c.pair === pair)!
        expect(get('link-on-page').ratio).toBeGreaterThanOrEqual(4.5)
        expect(get('text-on-button').ratio).toBeGreaterThanOrEqual(4.5)
        expect(get('button-on-page').ratio).toBeGreaterThanOrEqual(3)
        const v = brandVars({ brand: hex, surface })
        expect(contrast(v['--cp-link'], v['--cp-card'])).toBeGreaterThanOrEqual(4.5)
        expect(contrast(v['--cp-brand'], v['--cp-on-brand'])).toBeGreaterThanOrEqual(4.5)
        expect(contrast(v['--cp-text'], v['--cp-card'])).toBeGreaterThanOrEqual(4.5)
        expect(contrast(v['--cp-dim'], v['--cp-card'])).toBeGreaterThanOrEqual(4.5)
      })
    }
  }
  it('keeps a readable brand as is and darkens a light one within its hue', () => {
    expect(brandRoles(BRANDS.blue, 'light').text).toBe(BRANDS.blue)
    const y = brandRoles(BRANDS.yellow, 'light')
    expect(y.text).not.toBe(BRANDS.yellow)
    expect(brandScale(BRANDS.yellow)).toContain(y.text)
    expect(checkContrast({ brand: BRANDS.yellow, surface: 'light' }).find((c) => c.pair === 'brand-on-page')!.level).toBe('fail')
    expect(checkContrast({ brand: BRANDS.yellow, surface: 'light' }).find((c) => c.pair === 'link-on-page')!.step).toBeGreaterThan(9)
  })
  it('picks readable text on a fill', () => {
    expect(textOn('#ffff00')).toBe('#111111')
    expect(textOn('#1f2a44')).toBe('#ffffff')
  })
})

describe('migration of pages saved with two colours', () => {
  it('takes the accent as the brand, then the primary, then the palette accent', () => {
    expect(sanitizePage({ id: 'a', slug: 'a', primary: '#112233', accent: '#c2410c' })!.brand).toBe('#c2410c')
    expect(sanitizePage({ id: 'a', slug: 'a', primary: '#112233' })!.brand).toBe('#112233')
    // No colour saved: the palette's own accent.
    expect(sanitizePage({ id: 'a', slug: 'a' })!.brand).toBe('')
    expect(sanitizePage({ id: 'a', slug: 'a', brand: '#0f4d2a', accent: '#c2410c' })!.brand).toBe('#0f4d2a')
    expect('primary' in sanitizePage({ id: 'a', slug: 'a', primary: '#112233', accent: '#c2410c' })!).toBe(false)
  })
  it('loads an old stored list unchanged otherwise', () => {
    const old = [{ id: 'cp_old', name: 'Old', slug: 'old', logo: '', primary: '#1f5fbf', accent: '#c2410c', surface: 'light', pattern: 'waves', welcomeTitle: 'Hi', welcome: '', blocks: ['models', 'contact'], template: 'handover', sceneId: '', milestones: [], asks: [], projectId: '', contactName: '', contactEmail: '', updatedAt: '2026-11-01' }]
    const [p] = parsePages(JSON.stringify(old))
    expect(p).toMatchObject({ id: 'cp_old', brand: '#c2410c', pattern: 'none', status: 'none', statusNote: '', blocks: ['models', 'contact'], template: 'handover', welcomeTitle: 'Hi' })
  })
  it('retires the decorative patterns', () => {
    for (const old of ['waves', 'hex', 'dots', 'diagonal']) expect(sanitizePage({ id: 'a', slug: 'a', pattern: old })!.pattern).toBe('none')
    expect(sanitizePage({ id: 'a', slug: 'a', pattern: 'blueprint' })!.pattern).toBe('blueprint')
  })
})

describe('status', () => {
  it('defaults to none and keeps a valid status and note', () => {
    expect(newPage('A', [], '2026-12-10T00:00:00Z', 'cp_a')).toMatchObject({ status: 'none', statusNote: '', statusAt: '' })
    const p = sanitizePage({ id: 'a', slug: 'a', status: 'at-risk', statusNote: 'x'.repeat(400), statusAt: '2026-12-20T10:00:00Z' })!
    expect(p.status).toBe('at-risk')
    expect(p.statusNote).toHaveLength(280)
    expect(p.statusAt).toBe('2026-12-20T10:00:00Z')
    expect(sanitizePage({ id: 'a', slug: 'a', status: 'great' })!.status).toBe('none')
    expect(STATUS_IDS).toEqual(['on-track', 'at-risk', 'off-track', 'none'])
  })
  it('prefills the brand given to a new page', () => {
    expect(newPage('A', [], undefined, 'cp_a', '#0F4D2A').brand).toBe('#0f4d2a')
  })
})

describe('story order', () => {
  it('puts verdict, then what changed, then what we need, then the evidence', () => {
    expect(storyOrder(['models', 'asks', 'contact', 'changes', 'verdict'])).toEqual(['verdict', 'changes', 'asks', 'models', 'contact'])
    for (const blocks of Object.values(TEMPLATE_BLOCKS)) expect(storyOrder(blocks)).toEqual(blocks)
  })
  it('feeds the latest changes, newest first, at most 7', () => {
    const v = (label: string, date: string, score: number, fixedIssues: number) => ({ label, date, score, issues: 10, fixedIssues })
    const feed = changeFeed([{ name: 'Hotel', versions: [v('v1', '2026-11-01', 60, 0), v('v2', '2026-12-01', 72, 14)] }])
    expect(feed).toEqual([
      { kind: 'version', project: 'Hotel', version: 'v2', date: '2026-12-01', value: 0 },
      { kind: 'score', project: 'Hotel', version: 'v2', date: '2026-12-01', value: 12 },
      { kind: 'fixed', project: 'Hotel', version: 'v2', date: '2026-12-01', value: 14 },
    ])
    const many = Array.from({ length: 9 }, (_, i) => v(`v${i + 1}`, `2026-0${1 + (i % 9)}-01`, 50 + i, 3))
    expect(changeFeed([{ name: 'H', versions: many }], '2025-01-01')).toHaveLength(7)
    expect(changeFeed([{ name: 'H', versions: [] }])).toEqual([])
  })
})

describe('hero image and key figures', () => {
  it('keeps an uploaded image or a site path, drops anything else; old pages have none', () => {
    expect(sanitizePage({ id: 'a', slug: 'a' })).toMatchObject({ hero: '', heroCaption: '' })
    expect(sanitizePage({ id: 'a', slug: 'a', hero: '/images/mail/model-view-hotel-vela.jpg', heroCaption: 'Modelo federado · v4' })).toMatchObject({ hero: '/images/mail/model-view-hotel-vela.jpg', heroCaption: 'Modelo federado · v4' })
    expect(sanitizePage({ id: 'a', slug: 'a', hero: 'data:image/png;base64,iVBORw0KGgo=' })!.hero).toBe('data:image/png;base64,iVBORw0KGgo=')
    for (const bad of ['https://evil.example/x.jpg', 'javascript:alert(1)', 'data:image/svg+xml;base64,PHN2Zz4=', '//x.jpg']) expect(sanitizePage({ id: 'a', slug: 'a', hero: bad })!.hero).toBe('')
  })
  it('sums open points, takes the newest quality with its change and the next open date', () => {
    const v = (label: string, date: string, score: number, issues: number) => ({ label, date, score, issues, fixedIssues: 0 })
    const k = keyFigures([{ versions: [v('v3', '2026-10-01', 66, 140), v('v4', '2026-10-14', 81, 118)] }, { versions: [v('v1', '2026-10-11', 58, 233)] }],
      [{ name: 'A', date: '2026-09-15', done: true }, { name: 'C', date: '2026-12-18', done: false }, { name: 'B', date: '2026-11-23', done: false }])
    expect(k).toEqual({ open: 351, score: 81, delta: 15, next: { name: 'B', date: '2026-11-23', done: false } })
    expect(keyFigures([], [])).toEqual({ open: 0, score: null, delta: null, next: null })
  })
})
