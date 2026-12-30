// @vitest-environment jsdom
import { expect, it } from 'vitest'
import type { RuleSet } from '../../../components/workspace/sections/rules/rules-lib'
import type { Delivery, Project } from '../projects/model'
import { changeRuleSets, ruleSetCheck } from '../rules/store'
import { aboutCheck } from './about'
import { readRule } from './rule'

it('a rule of the project says what it asks for, its data, and the page of the document it was taken from', async () => {
  const rule = { id: 'r', type: 'requiredProperty', entity: 'IfcDoor', property: 'FireRating', pset: 'Pset_DoorCommon', severity: 'error', message: 'Doors: fire', quote: { file: 'tender.pdf', page: 12, text: 'Doors shall state it.' } }
  const set = { id: 's1', name: 'Hospital', discipline: 'A', comments: [], versions: [{ version: 1, author: 'Ana', date: '2026-01-01', status: 'approved', note: '', rules: [rule] }] } as unknown as RuleSet
  changeRuleSets(() => [set])
  const check = await ruleSetCheck(set), d = ({ id: 'd', byRule: {}, ids: { failed: 1, passed: 0, total: 1, failing: [{ name: 'Doors: fire', failed: 7 }] } }) as unknown as Delivery, p = { id: 'p', name: 'House', check, deliveries: [d] } as unknown as Project
  expect(aboutCheck('ids:Doors: fire', p)).toMatchObject({ kind: 'rule' }); expect(aboutCheck('RULE_EMPTY_NAME', p)).toBeNull()
  const got = readRule(p, d, 'ids:Doors: fire', 'en')!
  expect(got.said!.must.join()).toMatch(/fire/i); expect(got).toMatchObject({ data: [{ name: 'FireRating', set: 'Pset_DoorCommon' }], fails: 7, quote: { page: 12 }, set: { id: 's1' } })
  // Nothing is said of one that is not among them, and without the set the document is not made up.
  expect(readRule(p, d, 'ids:Another', 'en')).toMatchObject({ said: null }); changeRuleSets(() => []); expect(readRule(p, d, 'ids:Doors: fire', 'en')!.quote).toBeUndefined()
})
