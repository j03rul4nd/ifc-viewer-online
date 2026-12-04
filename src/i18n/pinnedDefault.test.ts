import { describe, it, expect } from 'vitest'
import { isPinnedDefaultPath, suggestedLocale, SWITCH_TO } from './pinnedDefault'
import { SUPPORTED_LOCALES, DEFAULT_LOCALE } from './registry'

describe('pinned default-language paths', () => {
  it('pins / and /delivery/ only', () => {
    for (const p of ['/', '/index.html', '/delivery', '/delivery/']) expect(isPinnedDefaultPath(p)).toBe(true)
    for (const p of ['/de/', '/es/', '/blog/', '/delivery/x', '/fix/missing-name/', '/viewer']) expect(isPinnedDefaultPath(p)).toBe(false)
  })

  it('suggests the stored language, then the browser one, never the default', () => {
    expect(suggestedLocale('de')).toBe('de')
    expect(suggestedLocale('en', ['de-DE'])).toBeNull()
    expect(suggestedLocale(null, ['fr-FR', 'en'])).toBe('fr')
    expect(suggestedLocale(null, ['xx', 'en-GB'])).toBeNull()
    expect(suggestedLocale('zz', ['es'])).toBe('es')
  })

  it('has a switch label for every non-default locale', () => {
    for (const l of SUPPORTED_LOCALES) if (l !== DEFAULT_LOCALE) expect(SWITCH_TO[l]).toBeTruthy()
  })
})
