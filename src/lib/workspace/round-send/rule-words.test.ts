import { expect, it } from 'vitest'
import { DEFAULT_RULES } from '../../../types'
import { RULE } from './rule-words'

// A rule added to the checks and forgotten here is read on the screens with the name that only a modeller knows.
it('every rule of the app has a name in plain words', () => {
  const ids = Object.keys(DEFAULT_RULES).filter((k) => /^RULE_/.test(k))
  expect(ids.length).toBeGreaterThan(30)
  expect(ids.filter((k) => !RULE[k])).toEqual([])
  expect(Object.values(RULE).filter((t) => /\b(Ifc|Pset|GUID|LOD|MEP|proxy|LongName|aggregate|host)/i.test(t))).toEqual([])
  expect(new Set(Object.values(RULE)).size).toBe(Object.keys(RULE).length)
})
