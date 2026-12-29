import { beforeEach, describe, expect, it } from 'vitest'
import { notBack, saySentTogether } from './last-sent'

beforeEach(() => localStorage.clear())
describe('what went together and did not come back', () => {
  it('is told only when some of them came', () => {
    expect(notBack(['a'])).toEqual([]); saySentTogether(['a', 'B', 'c'])
    expect(notBack(['A', 'b'])).toEqual(['c']); expect(notBack(['a', 'b', 'c', 'x'])).toEqual([]); expect(notBack(['x'])).toEqual([])
  })
})
