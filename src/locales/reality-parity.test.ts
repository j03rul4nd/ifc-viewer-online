import { describe, expect, it } from 'vitest'
import en from './en/reality.json'
import es from './es/reality.json'
import de from './de/reality.json'
import fr from './fr/reality.json'
import pt from './pt/reality.json'
import itLocale from './it/reality.json'
import ca from './ca/reality.json'
import zh from './zh/reality.json'
import ja from './ja/reality.json'
import th from './th/reality.json'

type Json = Record<string, unknown>
function entries(value: Json, prefix = ''): Array<[string, string]> {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return child && typeof child === 'object' && !Array.isArray(child)
      ? entries(child as Json, path)
      : [[path, String(child)] as [string, string]]
  })
}
const params = (s: string) => [...s.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort()

describe('reality locales', () => {
  const ref = new Map(entries(en as Json))
  it('keep exact key parity, the same placeholders and no blank copy', () => {
    for (const [locale, copy] of Object.entries({ es, de, fr, pt, it: itLocale, ca, zh, ja, th })) {
      const got = entries(copy as Json)
      expect(got.map(([k]) => k).sort(), `${locale} differs from en`).toEqual([...ref.keys()].sort())
      for (const [k, v] of got) {
        expect(v.trim(), `${locale}:${k} blank`).not.toBe('')
        expect(params(v), `${locale}:${k} placeholders`).toEqual(params(ref.get(k)!))
      }
    }
  })
})
