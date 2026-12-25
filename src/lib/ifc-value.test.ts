import { describe, expect, it } from 'vitest'
import { parseDecimal, parseIfcValue, valueKind, valueTypeFor } from './ifc-value'

describe('ifc-value', () => {
  it('reads a decimal point and a decimal comma, and guesses nothing else', () => {
    expect(['2.5', '2,5', ' -0,5 ', '3', '.5', '1e-3'].map(parseDecimal)).toEqual([2.5, 2.5, -0.5, 3, 0.5, 0.001])
    expect(['1.234,5', '1,234,567', '1 000', 'abc', '', '2m', 'Infinity', '1e999'].map(parseDecimal)).toEqual(Array(8).fill(null))
  })

  it('knows what each type holds', () => {
    expect(['IfcBoolean', 'IFCLOGICAL', 'IFCINTEGER', 'IFCCOUNTMEASURE', 'IFCAREAMEASURE', 'IFCREAL', 'IFCLABEL', 'IFCDESCRIPTIVEMEASURE', 'IFCCOMPLEXNUMBER'].map(valueKind))
      .toEqual(['boolean', 'logical', 'integer', 'integer', 'real', 'real', 'text', 'text', 'unsupported'])
  })

  it('names the problem', () => {
    const problem = (text: string, type: string) => { const p = parseIfcValue(text, type); return p.ok ? null : p.problem }
    expect(problem('abc', 'IFCREAL')).toBe('number')
    expect(problem('1,5', 'IFCINTEGER')).toBe('integer')
    expect(problem('maybe', 'IFCBOOLEAN')).toBe('boolean')
    expect(problem('unknown', 'IFCBOOLEAN')).toBe('boolean')
    expect(problem('0', 'IFCPOSITIVELENGTHMEASURE')).toBe('positive')
    expect(problem('-1', 'IFCNONNEGATIVELENGTHMEASURE')).toBe('notNegative')
    expect(problem('1.2', 'IFCNORMALISEDRATIOMEASURE')).toBe('ratio')
    expect(problem('x'.repeat(256), 'IFCLABEL')).toBe('tooLong')
    expect(problem('x'.repeat(256), 'IFCTEXT')).toBeNull()
  })

  it('falls back to the standard set, then to text', () => {
    expect(valueTypeFor('IfcReal', 'Pset_WallCommon', 'IsExternal')).toBe('IFCREAL')
    expect(valueTypeFor(undefined, 'Pset_WallCommon', 'IsExternal')).toBe('IFCBOOLEAN')
    expect(valueTypeFor(undefined, 'Mine', 'IsExternal')).toBe('IFCLABEL')
  })
})
