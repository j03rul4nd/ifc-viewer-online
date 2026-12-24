import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PLANS } from '../../pricing/catalog'
import { PAID_FEATURE_DEFS } from '../features'
import { PLAN_DEFS } from '../plans'

// Storage stays Pro 20 GB / Project 50 GB (files up to 1 GB stored). What is
// limited is SERVER CONVERSION (conversion-limits.ts: 150 MB free, 600 MB Pro). No copy may sell a
// 5 GB storage cap, and no copy may promise 1 GB server conversion.
const FIVE_GB = /(^|[^0-9.,])5\s?(GB|Go)\b/
const BIG_CONVERSION = /(1\s?(GB|Go)|1024\s?MB)[^.,;]{0,30}(convert|conversion|processed|checked)|(convert|conversion|processed|checked)[^.,;]{0,30}(1\s?(GB|Go)|1024\s?MB)/i

function offenders(strings: string[]): string[] {
  return strings.filter((s) => FIVE_GB.test(s) || BIG_CONVERSION.test(s))
}

function jsonStrings(v: unknown, out: string[] = []): string[] {
  if (typeof v === 'string') out.push(v)
  else if (v && typeof v === 'object') for (const x of Object.values(v)) jsonStrings(x, out)
  return out
}

const LOCALES = ['ca', 'de', 'en', 'es', 'fr', 'it', 'ja', 'pt', 'th', 'zh']
const root = resolve(__dirname, '../../../..')

describe('plan copy: storage 20/50 GB, no 1 GB conversion', () => {
  it('catalog features do not sell 5 GB storage or 1 GB conversion', () => {
    expect(offenders(PLANS.flatMap((p) => p.features))).toEqual([])
  })
  it('paid feature pitches do not sell 5 GB storage or 1 GB conversion', () => {
    expect(offenders(PAID_FEATURE_DEFS.flatMap((f) => [f.title, f.pitch]))).toEqual([])
  })
  it('Pro stores 20 GB, files up to 1 GB; Project stores 50 GB', () => {
    const pro = PLAN_DEFS.find((p) => p.key === 'pro')!
    expect(pro.quotas.maxFileMb).toBe(1024)
    expect(pro.quotas.storageGb).toBe(20)
    expect(PLAN_DEFS.find((p) => p.key === 'reception')!.quotas.storageGb).toBe(50)
  })
  it('PlansSite source lines do not sell 5 GB storage or 1 GB conversion', () => {
    const src = readFileSync(resolve(root, 'src/components/plans/PlansSite.tsx'), 'utf8')
    expect(offenders(src.split('\n'))).toEqual([])
  })
  it('the public pricing pages state the same storage: Pro 20 GB, Project 50 GB', () => {
    for (const f of ['pricing-i18n.ts', 'plan-detail-i18n.ts', 'plan-detail-copy.ts']) {
      const src = readFileSync(resolve(root, 'scripts/seo/pricing', f), 'utf8')
      expect(src.match(/(^|[^0-9.,])(5|100)\s?(GB|Go)\b/g), f).toBeNull()
    }
    const table = readFileSync(resolve(root, 'scripts/seo/pricing/pricing-i18n.ts'), 'utf8')
    expect(table.match(/"project": "50 (GB|Go)/g)).toHaveLength(LOCALES.length)
  })
  it.each(LOCALES)('pro.json (%s) does not sell 5 GB storage or 1 GB conversion', (lng) => {
    const json = JSON.parse(readFileSync(resolve(root, `src/locales/${lng}/pro.json`), 'utf8'))
    expect(offenders(jsonStrings(json))).toEqual([])
  })
})
