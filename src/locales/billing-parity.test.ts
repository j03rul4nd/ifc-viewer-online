// ─── billing locale key-parity test ────────────────────────────────────────────
// The billing namespace (/billing/return page, T-490, never bundled) ships in all 10 locales
// (loaded with its route, EN included). This guards against drift: every locale must
// carry the exact same key set and the same {{params}} per key (dates, amounts
// and the contact email interpolate everywhere).

import { describe, it, expect } from 'vitest'
import enBilling from './en/billing.json'
import esBilling from './es/billing.json'
import deBilling from './de/billing.json'
import frBilling from './fr/billing.json'
import ptBilling from './pt/billing.json'
import itBilling from './it/billing.json'
import caBilling from './ca/billing.json'
import zhBilling from './zh/billing.json'
import jaBilling from './ja/billing.json'
import thBilling from './th/billing.json'

type Json = Record<string, unknown>

function flatten(obj: Json, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k
    if (v && typeof v === 'object' && !Array.isArray(v)) Object.assign(out, flatten(v as Json, key))
    else out[key] = String(v)
  }
  return out
}

function paramsOf(value: string): string[] {
  return [...value.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort()
}

const EN = flatten(enBilling as Json)
const LOCALES: Record<string, Record<string, string>> = {
  es: flatten(esBilling as Json), de: flatten(deBilling as Json), fr: flatten(frBilling as Json),
  pt: flatten(ptBilling as Json), it: flatten(itBilling as Json), ca: flatten(caBilling as Json),
  zh: flatten(zhBilling as Json), ja: flatten(jaBilling as Json), th: flatten(thBilling as Json),
}

describe('billing locale parity', () => {
  const enKeys = Object.keys(EN).sort()

  it('every locale has the same key set as EN', () => {
    for (const [lng, dict] of Object.entries(LOCALES)) {
      expect(Object.keys(dict).sort(), `key drift in ${lng}`).toEqual(enKeys)
    }
  })

  it('every locale uses the same interpolation params per key', () => {
    for (const [lng, dict] of Object.entries(LOCALES)) {
      for (const key of enKeys) {
        expect(paramsOf(dict[key] ?? ''), `params drift on ${lng}:${key}`).toEqual(paramsOf(EN[key]))
      }
    }
  })
})

describe('billing copy names the plan bought, not always Pro', () => {
  for (const [lng, data] of Object.entries({ en: EN, ...LOCALES })) {
    it(`${lng}: confirming and "opens soon" take {{plan}}`, () => {
      for (const k of ['success.checkingBody', 'disabled.body']) {
        expect(data[k], k).toContain('{{plan}}')
        expect(data[k], k).not.toMatch(/\bPro\b/)
      }
      expect(data['buy.orgsUnavailable']).toBeTruthy()
    })
  }
})
