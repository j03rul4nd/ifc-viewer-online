import { describe, expect, it } from 'vitest'
import type { EirRule } from '../../../../lib/eir/eir-types'
import { beside } from './beside'

const rule = (x: Partial<EirRule>): EirRule => ({ id: 'a', type: 'requiredProperty', entity: 'IfcDoor', property: 'FireRating', severity: 'error', ...x }) as EirRule
const r = (t: string): string => t

describe('two rules with the same sentence', () => {
  it('are told apart by what they carry next to it', () => {
    const mine = rule({ message: 'Fire doors' }), theirs = rule({ message: 'Doors', severity: 'warning', tags: ['homes'] })
    expect(beside(mine, theirs, r)).toEqual([{ label: 'Name in the reports', text: 'Fire doors' }, { label: 'If one does not meet it', text: 'It has to be corrected' }, { label: 'Tags', text: '—' }])
    expect(beside(theirs, mine, r).map((x) => x.text)).toEqual(['Doors', 'Only a warning', 'homes'])
  })
  it('say nothing when nothing is different, or when one is gone', () => {
    expect(beside(rule({ tags: [] }), rule({}), r)).toEqual([])
    expect(beside(rule({}), undefined, r)).toEqual([])
  })
})
