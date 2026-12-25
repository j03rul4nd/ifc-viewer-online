import { describe, expect, it } from 'vitest'
import { applyFactor, siFactor, toSi } from './quantity-units'

describe('quantity-units', () => {
  it.each([
    ['length', 1000, 'mm', 1, 'm'], ['length', 100, 'cm', 1, 'm'], ['length', 1, 'm', 1, 'm'],
    ['length', 10, 'ft', 3.048, 'm'], ['length', 100, 'in', 2.54, 'm'], ['length', 10, 'FEET', 3.048, 'm'],
    ['area', 1e6, 'mm²', 1, 'm²'], ['area', 100, 'ft²', 9.290304, 'm²'], ['area', 100, 'SQUARE_FOOT', 9.290304, 'm²'], ['area', 5, 'm2', 5, 'm²'],
    ['volume', 1e9, 'mm³', 1, 'm³'], ['volume', 100, 'ft³', 2.8316846592, 'm³'], ['volume', 1000, 'l', 1, 'm³'],
    ['weight', 1000, 'g', 1, 'kg'], ['weight', 2, 'Mg', 2000, 'kg'], ['weight', 2e6, 'mg', 2, 'kg'], ['weight', 10, 'lb', 4.5359237, 'kg'],
    ['time', 2, 'h', 7200, 's'],
  ] as const)('%s: %d %s', (kind, value, unit, si, label) => {
    const r = toSi(kind, value, unit)
    expect(r.value).toBeCloseTo(si, 9)
    expect(r.unit).toBe(label)
    expect(r.issue).toBeUndefined()
  })
  it("the quantity's own unit wins over the project's", () => {
    expect(toSi('length', 5, 'm', 'mm')).toEqual({ value: 5, unit: 'm' })
    expect(toSi('length', 5000, undefined, 'mm').value).toBeCloseTo(5, 12)
  })
  it('no unit declared: the number as written, and it says so', () => {
    expect(toSi('area', 12, undefined)).toEqual({ value: 12, unit: null, issue: 'undeclared' })
    expect(toSi('area', 12, ' ', '')).toEqual({ value: 12, unit: null, issue: 'undeclared' })
  })
  it('a unit we cannot read keeps its own name, never becomes metres', () => {
    expect(toSi('length', 12, 'cubit')).toEqual({ value: 12, unit: 'cubit', issue: 'unknown' })
    expect(toSi('area', 12, 'mm')).toMatchObject({ value: 12, issue: 'unknown' })
    expect(siFactor('length', 'constructor')).toBeNull()
    expect(applyFactor('length', 12, 0, 'x').issue).toBe('unknown')
  })
  it('metres come out as the very same number', () => {
    for (const v of [0.1 + 0.2, 462.32, 1 / 3]) expect(toSi('area', v, 'm²').value).toBe(v)
  })
})
