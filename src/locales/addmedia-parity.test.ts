import { describe, expect, it } from 'vitest'
import en from './en/addmedia.json'
import es from './es/addmedia.json'
import de from './de/addmedia.json'
import fr from './fr/addmedia.json'
import pt from './pt/addmedia.json'
import itLocale from './it/addmedia.json'
import ca from './ca/addmedia.json'
import zh from './zh/addmedia.json'
import ja from './ja/addmedia.json'
import th from './th/addmedia.json'

type Json = Record<string, unknown>
function keys(value: Json, prefix = ''): string[] {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return child && typeof child === 'object' && !Array.isArray(child)
      ? keys(child as Json, path)
      : [path]
  })
}

describe('addmedia locales', () => {
  it('keep exact key parity and no blank copy', () => {
    const expected = keys(en as Json).sort()
    for (const [locale, copy] of Object.entries({ es, de, fr, pt, it: itLocale, ca, zh, ja, th })) {
      expect(keys(copy as Json).sort(), `${locale} differs from en`).toEqual(expected)
      for (const value of Object.values(copy as Json)) expect(value).not.toBe('')
    }
  })
})
