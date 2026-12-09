import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PLANS } from '../../pricing/catalog'
import { PAID_FEATURE_DEFS } from '../features'
import { PLAN_DEFS } from '../plans'

// D-437: in January only what costs 0 € is sold. 1 GB files and 20 GB cloud
// are "coming"; any string that mentions them must say so.
const BIG = /(^|[^0-9.,])(1|20)\s?(GB|Go)\b/
const COMING = /coming|próximamente|bientôt|demnächst|prossimamente|em breve|aviat|近日|即将|เร็ว ๆ นี้/i

function offenders(strings: string[]): string[] {
  return strings.filter((s) => BIG.test(s) && !COMING.test(s))
}

function jsonStrings(v: unknown, out: string[] = []): string[] {
  if (typeof v === 'string') out.push(v)
  else if (v && typeof v === 'object') for (const x of Object.values(v)) jsonStrings(x, out)
  return out
}

const LOCALES = ['ca', 'de', 'en', 'es', 'fr', 'it', 'ja', 'pt', 'th', 'zh']
const root = resolve(__dirname, '../../../..')

describe('plan copy matches D-437', () => {
  it('catalog features do not promise 1 GB / 20 GB without "coming"', () => {
    expect(offenders(PLANS.flatMap((p) => p.features))).toEqual([])
  })
  it('paid feature pitches do not promise 1 GB / 20 GB without "coming"', () => {
    expect(offenders(PAID_FEATURE_DEFS.flatMap((f) => [f.title, f.pitch]))).toEqual([])
  })
  it('Pro quotas are 150 MB and 5 GB', () => {
    const pro = PLAN_DEFS.find((p) => p.key === 'pro')!
    expect(pro.quotas.maxFileMb).toBe(150)
    expect(pro.quotas.storageGb).toBe(5)
  })
  it('PlansSite source lines do not promise 1 GB / 20 GB without "coming"', () => {
    const src = readFileSync(resolve(root, 'src/components/plans/PlansSite.tsx'), 'utf8')
    expect(offenders(src.split('\n'))).toEqual([])
  })
  it.each(LOCALES)('pro.json (%s) does not promise 1 GB / 20 GB', (lng) => {
    const json = JSON.parse(readFileSync(resolve(root, `src/locales/${lng}/pro.json`), 'utf8'))
    expect(offenders(jsonStrings(json))).toEqual([])
  })
})
