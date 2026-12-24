// The worker's messages go through Zod, which drops undeclared fields. A
// dropped field once left three one-click fixes with nothing to do.
import { describe, expect, it } from 'vitest'
import { parseValidatorMsg } from './worker-schemas'
import { planFixCommands } from './autofix/registry'
import type { ValidationIssue } from '../types'

const base = { id: 'i', severity: 'error', expressId: 7, globalId: '0YvctVUKr0kugbFTf53O9L', ifcClass: 'IfcWall', elementName: 'W', message: 'm', path: [], autoFixable: true }

describe('one-click fixes survive the worker boundary', () => {
  it.each([
    [{ ruleId: 'RULE_ORPHAN_ELEMENT', suggestedContainerId: 3 }, 'REPARENT'],
    [{ ruleId: 'RULE_PSET_BOOLEAN_AS_TEXT', propertyId: 9, psetName: 'P', propName: 'IsExternal', rawValue: 'Yes', parsedBoolean: true }, 'SET_PROPERTY'],
    [{ ruleId: 'RULE_EMPTY_PSET', psetId: 9, relIds: [10] }, 'DELETE'],
  ])('%o', (fields, type) => {
    const parsed = parseValidatorMsg({ type: 'partial', id: 'v', ruleId: fields.ruleId, issues: [{ ...base, ...fields }], progress: 1, status: 'ok' })
    if (!parsed.ok || parsed.data.type !== 'partial') throw new Error('not parsed')
    const issue = parsed.data.issues[0] as ValidationIssue
    expect(issue).toMatchObject(fields)
    expect(planFixCommands(issue).flatMap((c) => c.diffs.map((d) => d.type))).toEqual([type])
  })
})
