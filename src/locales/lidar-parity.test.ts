import { describe, expect, it } from 'vitest'
import en from './en/lidar.json'
import es from './es/lidar.json'
import de from './de/lidar.json'
import fr from './fr/lidar.json'
import pt from './pt/lidar.json'
import itLocale from './it/lidar.json'
import ca from './ca/lidar.json'
import zh from './zh/lidar.json'
import ja from './ja/lidar.json'
import th from './th/lidar.json'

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

describe('lidar locales', () => {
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
