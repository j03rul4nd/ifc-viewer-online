import { describe, expect, it } from 'vitest'
import { parseDecimal, parseIfcValue, usesDecimalComma, valueKind, valueTypeFor } from './ifc-value'

describe('ifc-value', () => {
  it.each([false, true])('reads what can only mean one number (decimal comma: %s)', (comma) => {
    for (const [text, n] of [
      ['2.5', 2.5], ['2,5', 2.5], [' -0,5 ', -0.5], ['3', 3], ['.5', 0.5], ['1e-3', 0.001], ['0,234', 0.234], ['1234,567', 1234.567],
      ['1,234.5', 1234.5], ['1.234,5', 1234.5], ['-1,234.567', -1234.567], ['12,345,678', 12345678], ['12.345.678', 12345678], ['1.234', 1.234],
    ] as const) expect(parseDecimal(text, comma), text).toBe(n)
    for (const text of ['1,23,456', '1,234,56', '1.23.4', '1,234.567.8', '1 000', 'abc', '', '2m', 'Infinity', '1e999']) expect(parseDecimal(text, comma), text).toBeNull()
  })

  it('never guesses "1,234"', () => {
    expect(['1,234', '-12,345', '999,000'].map((x) => parseDecimal(x))).toEqual(Array(3).fill('ambiguous'))
    expect(parseDecimal('1,234', true)).toBe(1.234)
    expect(['en', 'en-GB', 'ja', 'zh', 'th'].some(usesDecimalComma)).toBe(false)
    expect(['es', 'de', 'fr', 'it', 'pt-BR', 'ca'].every(usesDecimalComma)).toBe(true)
    expect(parseIfcValue('1,234', 'IFCREAL')).toEqual({ ok: false, problem: 'ambiguous' })
  })

  it.each([false, true])('an integer with one separator is refused, never 1 (decimal comma: %s)', (comma) => {
    for (const text of ['1,234', '1.234']) expect(parseIfcValue(text, 'IFCINTEGER', comma), text).toEqual({ ok: false, problem: 'integer' })
    expect(parseIfcValue('12,345,678', 'IFCINTEGER', comma)).toMatchObject({ value: 12345678 })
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
