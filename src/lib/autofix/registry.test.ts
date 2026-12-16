import { describe, it, expect } from 'vitest'
import type { ValidationIssue } from '../../types'
import { diffTargetId } from '../edit-diff'
import { getFixer, isAutoFixable, planFixes, getEditField, isNameEditable, planFixCommands, planBatchFixCommands, selectAutoFixable } from './registry'

const issue = (p: Partial<ValidationIssue>): ValidationIssue => ({
  id: 'x', ruleId: 'RULE_DUPLICATE_GUID', severity: 'error', expressId: 1,
  globalId: '0abcdefghijklmnopqrstu', ifcClass: 'IfcWall', elementName: 'W',
  message: '', path: [], autoFixable: true, ...p,
})

describe('autofix registry', () => {
  it('GUID fixers plan FIX_GUID with a valid 22-char IFC GUID', () => {
    for (const ruleId of ['RULE_DUPLICATE_GUID', 'RULE_INVALID_GUID_FORMAT']) {
      const diffs = getFixer(ruleId)!.plan(issue({ ruleId, expressId: 7 }), {})
      expect(diffs).toHaveLength(1)
      const d = diffs[0]
      expect(d.type).toBe('FIX_GUID')
      if (d.type !== 'FIX_GUID') throw new Error()
      expect(d.expressId).toBe(7)
      expect(d.oldGuid).toBe('0abcdefghijklmnopqrstu')
      expect(d.newGuid).toMatch(/^[0-3][0-9A-Za-z_$]{21}$/)
    }
  })

  it('plan is pure with an injected generator', () => {
    const d = getFixer('RULE_DUPLICATE_GUID')!.plan(issue({}), { generateGuid: () => 'G' })
    expect(d).toEqual([{ type: 'FIX_GUID', expressId: 1, oldGuid: '0abcdefghijklmnopqrstu', newGuid: 'G' }])
  })

  it('batch dedups per element and skips non-fixable issues', () => {
    const diffs = planFixes([
      issue({ expressId: 1 }),
      issue({ expressId: 1, ruleId: 'RULE_INVALID_GUID_FORMAT' }),
      issue({ expressId: 1, modelId: 'b' }),
      issue({ expressId: 2, autoFixable: false }),
      issue({ expressId: 3, globalId: null }),
      issue({ expressId: 4, ruleId: 'RULE_EMPTY_NAME' }),
    ], { generateGuid: () => 'G' })
    expect(diffs.map(diffTargetId)).toEqual([1, 1])
  })

  it('unknown rule has no fixer', () => {
    expect(getFixer('RULE_NOPE')).toBeUndefined()
    expect(isAutoFixable(issue({ ruleId: 'RULE_NOPE' }))).toBe(false)
  })

  it('name rules are name-edit with the right field', () => {
    for (const r of ['RULE_EMPTY_NAME', 'RULE_DUPLICATE_NAME', 'RULE_NAMING_CONVENTION', 'RULE_EMPTY_LONGNAME']) {
      expect(getFixer(r)!.kind).toBe('name-edit')
      expect(isNameEditable(r)).toBe(true)
    }
    expect(getEditField('RULE_EMPTY_LONGNAME')).toBe('LongName')
    expect(getEditField('RULE_EMPTY_NAME')).toBe('Name')
    const d = getFixer('RULE_EMPTY_NAME')!.plan(issue({ ruleId: 'RULE_EMPTY_NAME', elementName: '(empty)' }), { newValue: ' Wall ' })
    expect(d).toEqual([{ type: 'RENAME', expressId: 1, field: 'Name', oldValue: '', newValue: 'Wall' }])
  })

  it('builds editor commands through the fixers', () => {
    const [c] = planFixCommands(issue({ modelId: 'm', expressId: 5 }), { generateGuid: () => 'G' })
    expect(c.description).toBe('Fix GUID of #5: regenerated')
    expect(c.modelId).toBe('m')
    const [r] = planFixCommands(issue({ ruleId: 'RULE_EMPTY_LONGNAME', elementName: 'a' }), { newValue: 'b' })
    expect(r.description).toBe('Rename LongName of #1: "a" → "b"')
    const batch = [issue({}), issue({ ruleId: 'RULE_INVALID_GUID_FORMAT' }), issue({ expressId: 2 })]
    expect(planBatchFixCommands(batch)).toHaveLength(selectAutoFixable(batch).length)
    expect(planFixCommands(issue({ ruleId: 'RULE_NOPE' }))).toEqual([])
  })
})

describe('orphan fixer', () => {
  const orphan = (p: Partial<ValidationIssue> = {}) =>
    issue({ ruleId: 'RULE_ORPHAN_ELEMENT', expressId: 10, suggestedContainerId: 9, ...p })

  it('plans a containment-only REPARENT into the suggested storey', () => {
    expect(getFixer('RULE_ORPHAN_ELEMENT')!.plan(orphan(), { generateGuid: () => 'G' })).toEqual([
      { type: 'REPARENT', expressId: 10, oldParentExpressId: 0, newParentExpressId: 9, relation: 'contain', newRelGuid: 'G' },
    ])
  })

  it('plans nothing without a suggestion', () => {
    expect(getFixer('RULE_ORPHAN_ELEMENT')!.plan(orphan({ suggestedContainerId: undefined }), {})).toEqual([])
  })

  it('is fixable one at a time but stays out of batch fixes (confirm, not safe)', () => {
    expect(isAutoFixable(orphan())).toBe(true)
    expect(planFixCommands(orphan(), { generateGuid: () => 'G' })).toHaveLength(1)
    expect(selectAutoFixable([orphan()])).toEqual([])
  })
})
