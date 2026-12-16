// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { csvCell } from '../src/ifc-tools'

describe('csvCell', () => {
  it.each(['=1+1', '+1', '-1', '@SUM(A1)', '  =HYPERLINK("x")', '\t=1', '\n=1', '\uFF1D1+1', ' \uFF0B1', '\uFF0D1', '\uFF20x'])('defuses %j', (v) => {
    expect(csvCell(v).replace(/^"/, '')).toMatch(/^'/)
  })
  it('leaves plain text and numbers alone', () => {
    expect(csvCell('HEA300')).toBe('HEA300')
    expect(csvCell(-3)).toBe('-3')
    expect(csvCell('a,b')).toBe('"a,b"')
  })
})
