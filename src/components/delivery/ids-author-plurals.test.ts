// @vitest-environment node
import { describe, expect, it } from 'vitest'
import i18next from 'i18next'

const files = import.meta.glob('../../locales/*/delivery.json', { eager: true, import: 'default' }) as Record<string, Record<string, unknown>>
const lang = (p: string) => p.split('/').slice(-2)[0]

async function tFor(l: string) {
  const i = i18next.createInstance()
  await i.init({ lng: l, resources: { [l]: { delivery: files[`../../locales/${l}/delivery.json`] } }, ns: ['delivery'], defaultNS: 'delivery', interpolation: { escapeValue: false } })
  return i.t.bind(i) as (k: string, o?: Record<string, unknown>) => string
}

describe('IDS editor counts are plural-aware and carry units', () => {
  it('English: singular vs plural, specifications vs elements', async () => {
    const t = await tFor('en')
    expect(t('author.passN', { count: 1 })).toBe('1 element passes')
    expect(t('author.passN', { count: 16 })).toBe('16 elements pass')
    expect(t('author.failN', { count: 1 })).toBe('1 fails')
    expect(t('author.previewSummary', { pass: 1, count: 1 })).toBe('1 of 1 specification passes')
    expect(t('author.previewSummary', { pass: 4, count: 5 })).toBe('4 of 5 specifications pass')
  })
  it('Spanish: "1 cumple", not "1 cumplen"', async () => {
    const t = await tFor('es')
    expect(t('author.passN', { count: 1 })).toBe('1 elemento cumple')
    expect(t('author.passN', { count: 3 })).toBe('3 elementos cumplen')
    expect(t('author.previewNa', { count: 1 })).toBe('1 no aplica')
  })
  for (const p of Object.keys(files)) {
    it(`${lang(p)}: every count key resolves without leaking the key`, async () => {
      const t = await tFor(lang(p))
      for (const n of [0, 1, 2, 5]) {
        for (const k of ['author.passN', 'author.failN', 'author.previewNa']) {
          const s = t(k, { count: n })
          expect(s).toContain(String(n)); expect(s).not.toContain('author.')
        }
        expect(t('author.previewSummary', { pass: 0, count: n })).toContain(String(n))
      }
    })
  }
})
