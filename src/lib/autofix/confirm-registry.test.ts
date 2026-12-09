import { describe, it, expect } from 'vitest'
import type { ValidationIssue } from '../../types'
import type { ConfirmFixer } from './types'
import {
  CONFIRM_FIXERS, confirmBatchesToCommands, getConfirmFixer, getConfirmFixerByKind, hasConfirmFixer,
  planFixes, selectAutoFixable,
} from './registry'

const fake: ConfirmFixer<{ n: number }, string[]> = {
  kind: 'proxy',
  ruleIds: ['RULE_PROXY_OVERUSE'],
  paidCandidate: true,
  freeLimit: 1,
  planConfirmed: (_probe, selection) => [{
    ruleId: 'RULE_PROXY_OVERUSE',
    diffs: selection.map((s, i) => ({ type: 'RECLASSIFY', expressId: i + 1, fromClass: 'IFCBUILDINGELEMENTPROXY', toClass: s as 'IFCWALL' })),
  }],
}
const list = [fake as ConfirmFixer]

const issue = (over: Partial<ValidationIssue> = {}): ValidationIssue => ({
  ruleId: 'RULE_PROXY_OVERUSE', severity: 'warning', expressId: 1, globalId: '1aaaaaaaaaaaaaaaaaaaaa',
  ifcClass: 'IfcBuildingElementProxy', elementName: 'x', message: 'm', path: [], autoFixable: true, modelId: 'A',
  ...over,
} as ValidationIssue)

describe('confirm fixers in the registry', () => {
  it('registers the geo (F4a), proxy (F4b) and qto (F4c) fixers', () => {
    expect(CONFIRM_FIXERS.map((f) => f.kind).sort()).toEqual(['geo', 'proxy', 'qto'])
    expect(hasConfirmFixer('RULE_COORDINATE_OFFSET')).toBe(true)
    expect(hasConfirmFixer('RULE_UNIT_CONSISTENCY')).toBe(true)
    expect(hasConfirmFixer('RULE_PROXY_OVERUSE')).toBe(true)
  })

  it('finds a fixer by rule and by kind', () => {
    expect(getConfirmFixer('RULE_PROXY_OVERUSE', list)).toBe(fake)
    expect(hasConfirmFixer('RULE_EMPTY_NAME', list)).toBe(false)
    expect(getConfirmFixerByKind('proxy', list)).toBe(fake)
    expect(getConfirmFixerByKind('geo', list)).toBeUndefined()
  })

  it('a confirm-only rule never enters the batch-safe path', () => {
    const issues = [issue(), issue({ expressId: 2 })]
    expect(selectAutoFixable(issues)).toEqual([])
    expect(planFixes(issues)).toEqual([])
  })

  it('kept batches become one undoable command per diff, skipped rules do not', () => {
    const batches = fake.planConfirmed({ n: 1 }, ['IFCWALL', 'IFCWALL'], { generateGuid: () => 'G', issues: [] })
    const cmds = confirmBatchesToCommands(batches, 'A')
    expect(cmds).toHaveLength(2)
    expect(cmds[0].modelId).toBe('A')
    expect(cmds[0].description).toBe('Reclassify #1 as IfcWall')
    expect(confirmBatchesToCommands(batches, 'A', new Set(['RULE_PROXY_OVERUSE']))).toEqual([])
  })
})
